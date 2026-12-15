"""Optional vision backend for study.py. Coordinates refer to the displayed frame."""
from math import atan2, degrees, hypot, pi, sqrt
import statistics

import cv2 as cv
import numpy as np


def colors(image):
    """Five dominant quantized RGB bins, using their actual within-bin means."""
    sample = image[::3,::3].reshape(-1,3).astype(np.int32)
    bins = (sample//32) @ np.array([64,8,1],np.int32)
    hist = np.bincount(bins,minlength=512)
    palette = []
    for group in np.argsort(-hist,kind="stable")[:5]:
        if not hist[group]:
            break
        mean = sample[bins==group].mean(axis=0).round().astype(np.uint8)
        palette.append({"color":"#%02x%02x%02x" % tuple(mean),
                        "fraction":round(float(hist[group])/len(sample),4)})
    return np.sqrt(hist/len(sample)), palette


def marker(image, color, tolerance, roi):
    """Report an unambiguous connected component or an explicit reason for uncertainty."""
    h,w = image.shape[:2]
    x,y,rw,rh = roi
    x0,y0,x1,y1 = round(w*x),round(h*y),round(w*(x+rw)),round(h*(y+rh))
    if x1-x0<2 or y1-y0<2:
        raise ValueError("The search window must span at least two proxy pixels per axis")
    mask = np.zeros((h,w),np.uint8)
    lo,hi = (tuple(max(0,c-tolerance) for c in color),tuple(min(255,c+tolerance) for c in color))
    window = image[y0:y1,x0:x1]
    hits = cv.inRange(window,lo,hi)
    # Keep the colour's channel separation. A broad RGB cube alone admits grey shadows
    # for a bright red target. Cast before subtraction to preserve negative differences.
    if max(color)-min(color)>=50:
        values = window.astype(np.int16)
        for a in range(3):
            for b in range(3):
                gap = color[a]-color[b]
                if gap>=50:
                    hits[values[:,:,a]-values[:,:,b]<max(gap-tolerance,gap*.32)] = 0
    mask[y0:y1,x0:x1] = hits
    _,_,stats,centers = cv.connectedComponentsWithStats(mask,connectivity=8)
    groups = sorted((int(stats[i,cv.CC_STAT_AREA]),i) for i in range(1,len(stats))
                    if stats[i,cv.CC_STAT_AREA]>=4)
    if not groups:
        return {"status":"missing"},mask
    area,idx = groups[-1]
    left,top,width,height,_ = map(int,stats[idx])
    cx,cy = centers[idx]
    ratio = groups[-2][0]/area if len(groups)>1 else 0
    status = "visible"
    if ratio >= .6:
        status = "ambiguous"
    elif min(left-x0,top-y0,x1-left-width,y1-top-height)<=0:
        status = "edge"
    return dict(status=status,x=round((float(cx)+.5)/w,6),y=round((float(cy)+.5)/h,6),
                d=round(2*sqrt(area/pi)/min(w,h),6),area=area,runnerUp=round(ratio,3),
                box=[left,top,width,height]), mask


def pattern(before, after, excluded):
    """Robust similarity of *image features*. A moving wall can look like a moving camera."""
    h,w = before.shape
    mask = None if excluded is None else cv.bitwise_not(cv.dilate(excluded,np.ones((7,7),np.uint8)))
    points = cv.goodFeaturesToTrack(before,160,.012,6,mask=mask,blockSize=5)
    if points is None or len(points)<10:
        return None
    opts = dict(winSize=(15,15),maxLevel=2,
                criteria=(cv.TERM_CRITERIA_EPS|cv.TERM_CRITERIA_COUNT,20,.025))
    moved,ok,_ = cv.calcOpticalFlowPyrLK(before,after,points,None,**opts)
    back,valid,_ = cv.calcOpticalFlowPyrLK(after,before,moved,None,**opts)
    good = (ok[:,0]>0) & (valid[:,0]>0) & (np.max(np.abs(points-back),axis=(1,2))<.9)
    a,b = points[good,0,:], moved[good,0,:]
    if len(a)<8:
        return None
    matrix,inliers = cv.estimateAffinePartial2D(a,b,method=cv.RANSAC,ransacReprojThreshold=1.25,
                                                maxIters=300,confidence=.99,refineIters=8)
    if matrix is None:
        return None
    keep = inliers.ravel()!=0
    n = int(keep.sum())
    span = np.ptp(a[keep],axis=0) if n>0 else (0,0)
    if n<8 or n<.55*len(a) or span[0]<.32*w or span[1]<.28*h:
        return None
    center = np.array([(w-1)/2,(h-1)/2])
    vector = matrix[:,:2] @ center + matrix[:,2] - center
    residual = a[keep] @ matrix[:,:2].T + matrix[:,2] - b[keep]
    return dict(dx=round(float(vector[0])/w,7),dy=round(float(vector[1])/h,7),
                scale=round(hypot(matrix[0,0],matrix[1,0]),7),
                degrees=round(degrees(atan2(matrix[1,0],matrix[0,0])),5),
                n=n,matches=len(a),span=[round(float(span[0])/w,3),round(float(span[1])/h,3)],
                residual=round(float(np.sqrt((residual**2).sum(axis=1)).mean()),4))


def compare(image, other):
    delta = cv.absdiff(image,other)
    luminance = cv.cvtColor(delta, cv.COLOR_RGB2GRAY)
    total = cv.moments(luminance)
    h,w = luminance.shape
    center = None if total["m00"] < w*h else [
        round((total["m10"]/total["m00"]+.5)/w,5),round((total["m01"]/total["m00"]+.5)/h,5)]
    return (round(float(delta.mean())/255,6),center)


def measure(stream, width, height, *, color=None, tolerance=65, roi=(0,0,1,1), flow=True):
    cv.setNumThreads(1)
    cv.setRNGSeed(801)
    previous = older = prior_gray = support = distribution = None
    rows = []
    stride = width*height*3
    while True:
        raw = stream.read(stride)
        if not raw:
            break
        if len(raw)!=stride:
            raise ValueError("Partial frame in the decoded reference")
        image = np.frombuffer(raw,dtype=np.uint8).reshape(height,width,3)
        gray = cv.cvtColor(image,cv.COLOR_RGB2GRAY)
        hist,palette = colors(image)
        diff,center = compare(image,previous) if previous is not None else (0,None)
        chroma = round(sqrt(max(0,1-float(hist @ distribution))),6) if distribution is not None else 0
        row = dict(frame=len(rows),change=diff,histDistance=chroma,changeCenter=center,
                   palette=palette,luma=round(float(gray.mean())/255,5))
        if older is not None and min(diff,rows[-1]["change"])>.05:
            rows[-1]["bridgeChange"] = compare(image,older)[0]
        if flow:
            row["field"] = pattern(prior_gray,gray,support) if prior_gray is not None else None
        if color is not None:
            row["target"],support = marker(image,color,tolerance,roi)
        rows.append(row)
        previous,older,prior_gray,distribution = image,previous,gray,hist
    return rows


def rhythm(rows):
    """Use local baselines to separate a one-frame excursion from an edit candidate."""
    changes = [row["change"] for row in rows]
    flashes = [i for i,row in enumerate(rows) if row.get("bridgeChange",1)<.35*row["change"]
               and row.get("bridgeChange",1)<.35*changes[min(i+1,len(rows)-1)]]
    ignore = set(flashes)|{n+1 for n in flashes}
    cuts = []
    for i,row in enumerate(rows):
        if i==0 or i in ignore:
            continue
        nearby = changes[max(1,i-7):i] + changes[i+1:i+8]
        floor = statistics.median(nearby) if nearby else 0
        change = row["change"]
        if (change > max(.072, 2.3*floor+.024)
                and (row["histDistance"]>.19 or change>max(.12,4*floor+.02))):
            cuts.append(i)
    # Runs of high frame difference can be fast changes of subject, camera, light or matte.
    floor = max(.028,statistics.median(changes)*1.7)
    runs = []
    for i,value in enumerate(changes):
        if value<floor or i in ignore or i in cuts:
            continue
        if not runs or i>runs[-1][1]:
            runs.append([i,i+1])
        else:
            runs[-1][1] = i+1
    return cuts,flashes,[span for span in runs if span[1]-span[0]>=3]

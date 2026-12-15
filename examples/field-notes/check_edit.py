"""Independent checks for this edit, using ffmpeg and Python's standard library.

Example: python3 check_edit.py movie.mp4 layout.json --out checks.json
The original files must already be in media/ (run prepare.py first).
All frame numbers are zero-based. Intervals exclude their end.
"""
import argparse
import json
import math
import statistics
import subprocess
from pathlib import Path
from prepare import digest

ROOT = Path(__file__).resolve().parent

def pictures(path, start, end, filters, width, height, fmt):
    args = ['ffmpeg','-nostdin','-v','error','-protocol_whitelist','file','-f','mov','-i',str(path),
            '-an','-map','0:v:0','-vf',f'trim=start_frame={start}:end_frame={end},{filters}',
            '-pix_fmt',fmt,'-fps_mode','passthrough','-f','rawvideo','pipe:1']
    raw = subprocess.check_output(args)
    stride = width*height*(3 if fmt=='rgb24' else 1)
    if len(raw)!=stride*(end-start):
        raise ValueError('Frame count or geometry changed')
    return [raw[i:i+stride] for i in range(0,len(raw),stride)]

def center(points):
    # Least-squares circle fit. Centering the system avoids ill-conditioned coordinates.
    x = statistics.mean(a for a,b in points)
    y = statistics.mean(b for a,b in points)
    xx = yy = xy = sx = sy = 0
    for a,b in points:
        u,v = a-x,b-y
        rr = u*u+v*v
        xx += u*u
        yy += v*v
        xy += u*v
        sx += u*rr
        sy += v*rr
    det = 2*(xx*yy-xy*xy)
    return x+(yy*sx-xy*sy)/det, y+(xx*sy-xy*sx)/det

def inspect_marker(frame, pixels, origin, box):
    ox,oy,width,height = origin
    radius = box['w']/2
    x,y = box['x']+radius,box['y']+radius
    white = []
    # Locate the orange area across the full fixed search strip, independent of layout.
    candidates = set()
    for offset in range(0,len(pixels),3):
        r,g,b = pixels[offset:offset+3]
        if r>114 and r>g+30 and g>b+8 and r-g>.80*(g-b):
            candidates.add(offset//3)
    orange = []
    while candidates:
        part = [candidates.pop()]
        for k in part:
            for j in (k-1,k+1,k-width,k+width):
                if j in candidates and abs(k%width-j%width)<=1:
                    candidates.remove(j)
                    part.append(j)
        if len(part)>len(orange):
            orange=part
    for j in range(max(oy,int(y-radius-6)),min(oy+height,int(y+radius+7))):
        for i in range(max(ox,int(x-radius-6)),min(ox+width,int(x+radius+7))):
            d2 = (i+.5-x)**2+(j+.5-y)**2
            offset = ((j-oy)*width+(i-ox))*3
            r,g,b = pixels[offset:offset+3]
            if (radius-4)**2 < d2 < (radius+4)**2 and min(r,g,b)>177 and max(r,g,b)-min(r,g,b)<38:
                white.append((i+.5,j+.5))
    if len(orange)<2500:
        raise ValueError(f'Insufficient orange area on frame {frame}')
    ax,ay = sorted(j%width for j in orange),sorted(j//width for j in orange)
    k = len(orange)//200
    cx = ox+(ax[k]+ax[-1-k]+1)/2
    cy = oy+(ay[k]+ay[-1-k]+1)/2
    result = dict(frame=frame,ball=[cx,cy],layout=[round(x,2),round(y,2)],
                  offset_px=round(math.hypot(cx-x,cy-y),3))
    if 93<=frame<160:  # Full-opacity arc, excluding the entry and exit animation.
        if len(white)<480:
            raise ValueError(f'Guide was not detected on frame {frame}')
        u,v = center(white)
        result.update(arc=[round(u,2),round(v,2)],arc_offset_px=round(math.hypot(u-cx,v-cy),3),
                      drawn_offset_px=round(math.hypot(u-x,v-y),3))
    return result

def marker_data(movie, layout, key, rect):
    ox,oy,w,h = rect
    frames = pictures(movie,80,173,f'crop={w}:{h}:{ox}:{oy}',w,h,'rgb24')
    rows = []
    for n,pixels in enumerate(frames,80):
        box = next(b for b in layout[n]['boxes'] if b['id']=='ball-'+key)
        rows.append(inspect_marker(n,pixels,rect,box))
    info = {}
    for k in ['offset_px','arc_offset_px','drawn_offset_px']:
        values = [r[k] for r in rows if k in r]
        info[k]=dict(count=len(values),mean=round(statistics.mean(values),3),maximum=max(values))
    return dict(summary=info,frames=rows)

def shadows(movie):
    # The right pane must reproduce THIS frame's crop, not its neighbor.
    original = pictures(ROOT/'media'/'solar-loom.mp4',171,222,
                        'format=gray,crop=312:441:820:605,scale=156:221:flags=area',156,221,'gray')
    enlarged = pictures(movie,238,287,
                        'format=gray,crop=624:882:1296:0,scale=156:221:flags=area',156,221,'gray')
    rows = []
    for k,detail in enumerate(enlarged):
        errors = [round(sum(abs(a-b) for a,b in zip(detail,ref))/len(detail),4) for ref in original[k:k+3]]
        rows.append(dict(frame=k+238,source=k+172,best_offset=errors.index(min(errors))-1,
                         mean_abs_error_prev_this_next=errors))
    return dict(frames=rows,matched=sum(r['best_offset']==0 for r in rows),
                worst_mean_abs_error=max(r['mean_abs_error_prev_this_next'][1] for r in rows))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('movie',type=Path)
    parser.add_argument('layout',type=Path)
    parser.add_argument('--out',type=Path,required=True)
    args = parser.parse_args()
    layout = json.loads(args.layout.read_text())
    if (layout['width'],layout['height'],len(layout['frames']))!=(1920,1080,480):
        raise ValueError('Expected the full-resolution 480-frame layout')
    result = dict(master_sha256=digest(args.movie),layout_sha256=digest(args.layout),markers={})
    for key,rect in [('landscape',(104,318,530,336)),('portrait',(1360,362,256,490))]:
        data = marker_data(args.movie,layout['frames'],key,rect)
        result['markers'][key]=data
        print(key,data['summary'])
    detail = result['detail']=shadows(args.movie)
    print('Matched source indices',detail['matched'],'of',len(detail['frames']))
    print('Worst mean absolute luma error',detail['worst_mean_abs_error'])
    with args.out.open('x',encoding='utf-8') as f:
        json.dump(result,f,indent=2)
        f.write('\n')
    if detail['matched']!=49 or detail['worst_mean_abs_error']>5:
        raise SystemExit('Review projection crop')
    for data in result['markers'].values():
        if any(data['summary'][k]['maximum']>5 for k in ['offset_px','arc_offset_px']):
            raise SystemExit('Review tracking')
        if data['summary']['drawn_offset_px']['maximum']>1.5:
            raise SystemExit('Review ring placement')

if __name__=='__main__':
    main()

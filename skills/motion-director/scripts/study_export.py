"""Reduce measured centroids and sizes to editable time-keyed positions."""
import json
import math
from pathlib import Path
from statistics import median

from md_notice import include_notice
from review import require, timeline

CURVES = {
    "linear":lambda t:t,
    "smooth":lambda t:t*t*(3-2*t),
    "glide":lambda t:t**3*(t*(6*t-15)+10),
    "release":lambda t:1-(1-t)**4,
    "gather":lambda t:t**3,
    "sine":lambda t:.5-.5*math.cos(math.pi*t),
    "settle":lambda t:1-math.exp(-7*t)*math.cos(8*t)*(1-t),
}


def runs(rows, offset):
    visible = []
    for i,row in enumerate(rows,offset):
        if row.get("target",{}).get("status")!="visible":
            continue
        if not visible or i!=visible[-1][1]:
            visible.append([i,i+1])
        else:
            visible[-1][1] = i+1
    return visible


def summarize(rows,fps,cuts,audio):
    """Structural hypotheses are only candidates. For each span record both sides of a cut."""
    shots = []
    for start,end in zip([0,*cuts],[*cuts,len(rows)]):
        group = rows[start:end]
        field = [r["field"] for r in group[1:] if r.get("field")]
        summary = dict(start=start,end=end,seconds=round((end-start)/fps,5),
                       peakChange=max(range(min(start+1,end-1),end),key=lambda i:rows[i]["change"]),
                       palette=group[len(group)//2]["palette"],
                       matches=runs(group,start),fieldPairs=len(field))
        if field:
            summary["medianField"] = {k:round(median(f[k] for f in field),7)
                                      for k in ("dx","dy","scale","degrees","residual")}
        if audio.get("onsets"):
            hit = min(audio["onsets"],key=lambda a:abs(a["frame"]-start))
            summary["nearestAttack"] = dict(frame=hit["frame"],offset=hit["frame"]-start)
        shots.append(summary)
    return shots


def lerp(a,b,t):
    return [x+t*(y-x) for x,y in zip(a,b)]


def metric(a,b,proxy):
    """One tolerance covers the centre and apparent diameter in proxy pixels."""
    w,h = proxy
    return math.dist([0,0,0],[(a[0]-b[0])*w,(a[1]-b[1])*h,(a[2]-b[2])*min(w,h)])


def fit(poses,proxy):
    """Fit a straight 2D move. High residuals flag curves, reversals or bad observations."""
    w,h = proxy
    points = [(x*w,y*h) for x,y,_ in poses]
    chord = math.dist(points[0],points[-1])
    speed = [math.dist(a,b) for a,b in zip(points,points[1:])]
    data = dict(travelPx=round(sum(speed),3),chordPx=round(chord,3),
                peakStep=1+speed.index(max(speed)),maxStepPx=round(max(speed),3))
    if chord<4 or len(points)<4:
        return dict(data,status="insufficient_displacement_or_duration")
    candidates = []
    for name,curve in CURVES.items():
        error = 0
        for i,p in enumerate(points):
            predicted = lerp(points[0],points[-1],curve(i/(len(points)-1)))
            error += math.dist(p,predicted)**2
        rms = math.sqrt(error/len(points))
        candidates.append((rms,name))
    a,b = sorted(candidates)[:2]
    status = "candidate" if a[0]<=max(.8,.04*chord) else "poor_fit"
    if status=="candidate" and b[0]-a[0]<.25:
        status = "ambiguous"
    return dict(data,status=status,closest=a[1],rmsPx=round(a[0],4),
                alternative=b[1],alternativePx=round(b[0],4))


def reduce_keys(poses,proxy,tolerance):
    """Keep absolute sample times. Recursion by spatial distance alone destroys ease."""
    require(len(poses)>=2 and math.isfinite(tolerance) and tolerance>0,"Set a positive --error")
    last = len(poses)-1
    keep = {0,last}
    pending = [(0,last)]
    worst = 0.
    while pending:
        a,b = pending.pop()
        if b-a<2:
            continue
        error,i = max((metric(poses[i],lerp(poses[a],poses[b],(i-a)/(b-a)),proxy),i)
                      for i in range(a+1,b))
        if error>tolerance:
            keep.add(i)
            pending.extend([(a,i),(i,b)])
        else:
            worst = max(worst,error)
    return [[i,*poses[i]] for i in sorted(keep)],worst


def rebuild(args,dest):
    study = json.loads(args.study.read_text(encoding="utf-8"))
    require(isinstance(study,dict) and study.get("version")==1,"Use a version 1 study.json")
    rows = study["measured"]
    start,end = args.start,args.end
    require(isinstance(rows,list) and 0<=start<end<=len(rows) and end-start>=2,
            "Select at least two frames inside the study")
    require(study["tracking"].get("color"),"Scan again with --color '#rrggbb' on one clear target")
    require(not any(start<i<end for i in study["estimates"]["cuts"]),
            "This span crosses a candidate cut. Select one continuous action")
    poses = []
    for i in range(start,end):
        row = rows[i]
        target = row["target"]
        require(row["frame"]==i,"Study frames must be in order")
        require(target["status"]=="visible",
                f"Uncertain match at frame {i}. Select a visible range or narrow the color window")
        xyz = [target[key] for key in ("x","y","d")]
        require(all(type(v) in (int,float) and math.isfinite(v) for v in xyz)
                and all(0<=v<=1 for v in xyz[:2]) and xyz[2]>0, "Invalid measured position")
        poses.append(xyz)
    proxy = study["source"]["proxy"]
    require(len(proxy)==2 and all(type(v) is int and v>0 for v in proxy),"Invalid proxy size")
    keys,error = reduce_keys(poses,proxy,args.error)
    result = dict(version=1,units="[local frame, x/width, y/height, equivalent diameter/short side]",
                  frames=end-start,fps=study["fps"],keys=keys)
    diagnostics = dict(sourceFrames=[start,end],proxy=proxy,tolerance=args.error,maxError=round(error,6),
                       fitted=fit(poses,proxy),sourceHash=study["source"]["sha256"])
    # Only numbers and an original drawing template enter the new scene.
    plan = dict(title="Orbit study",width=1080 if args.portrait else 1920,
                height=1920 if args.portrait else 1080,style="press",fps=study["fps"],
                audio="none",modules=["motion.js"],
                shots=[dict(id="flight",frames=end-start,
                            expect="The blue vane follows a measured path. Check for track switches and edge loss.")])
    require(type(plan["fps"]) is int,"Use an integer study clock")
    timeline(plan)
    for name,data in (("plan.json",plan),("fit.json",diagnostics)):
        (dest/name).write_text(json.dumps(data,indent=2,allow_nan=False)+"\n",encoding="utf-8")
    encoded = json.dumps(result,indent=2,allow_nan=False)
    (dest/"motion.js").write_text("globalThis.MD_TAKE = "+encoded+";\n",encoding="utf-8")
    include_notice(dest)
    template = Path(__file__).resolve().parents[1]/"assets"/"study"/"vane.js"
    (dest/"scene.js").write_text(template.read_text(encoding="utf-8"),encoding="utf-8")
    return f"{end-start} samples -> {len(keys)} keys, maximum reduction error {error:.3f} proxy px."


def compare(reference, remake, start, out, limit):
    """Compare target centroids at equal sample times, expressed in reference proxy pixels."""
    require(reference.get("version")==remake.get("version")==1,"Use two version 1 studies")
    require(reference["fps"]==remake["fps"],"Rescan on the same normalized frame clock")
    require(math.isfinite(limit) and limit>0,"Set a positive --max-px")
    a,b = reference["measured"],remake["measured"]
    require(0<=start<start+len(b)<=len(a),"Remake must fit inside the selected reference span")
    require(reference["tracking"]["color"] and remake["tracking"]["color"],"Track a color in each scan")
    w,h = reference["source"]["proxy"]
    errors = []
    gaps = []
    for i,row in enumerate(b):
        r,s = a[start+i]["target"],row["target"]
        if r["status"]!="visible" or s["status"]!="visible":
            gaps.append(dict(frame=i,reference=r["status"],remake=s["status"]))
            continue
        dx,dy = w*(s["x"]-r["x"]),h*(s["y"]-r["y"])
        errors.append(dict(frame=i,px=math.hypot(dx,dy),dx=dx,dy=dy))
    worst = max(errors,key=lambda item:item["px"],default=None)
    result = dict(units="reference proxy pixels",proxy=[w,h],frames=len(b),
                  fps=reference["fps"],start=start,matched=len(errors),gaps=gaps,
                  peak=worst,mean=sum(i["px"] for i in errors)/len(errors) if errors else None,
                  limit=limit,withinTolerance=bool(worst and not gaps and worst["px"]<=limit),
                  positions=errors)
    with out.open("x",encoding="utf-8") as target:
        json.dump(result,target,allow_nan=False,indent=2)
        target.write("\n")
    return result

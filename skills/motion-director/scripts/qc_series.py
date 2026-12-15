"""Check the built-in plotter's decoded ink against a separate two-column selection."""
from math import cos, hypot, pi, sin
import subprocess

import media
from qc_input import movie_input
import studio


def require(ok,message):
    if not ok:
        raise ValueError(message)


def review_inputs(folder):
    receipt = studio.read(folder/"receipt.json")
    paths = (("layout.json",receipt["layout"]),("master.mp4",receipt["master"]),
             ("review/report.json",receipt["report"]),("composition/plan.json",receipt["composition"]["plan.json"]))
    require(receipt.get("format")=="motion-director-render/1","Supply a Studio render with a receipt")
    for name,digest in paths:
        require(media.digest(folder/name)==digest,f"Render inputs changed: {name}")
    plan = studio.read(folder/"composition/plan.json")
    report = studio.read(folder/"review/report.json")
    layout = studio.read(folder/"layout.json")
    require(report["technical_pass"] and report["evidence"]["sha256"]==receipt["master"],
            "Review the matching master first")
    for key in ("width","height"):
        require(plan[key]==layout[key]==report[key],"Layout size does not match the render")
    require(plan["fps"]==30 and len(layout["frames"])==report["frames"],
            "Use the plotter's original 30 fps frame clock")
    return receipt,plan,layout,report


def marks(width,height):
    """Independent design-space limits for the two factory plotter beds."""
    require(min(width,height)>=540,"Check an export with a short side of at least 540")
    if width*9==height*16:
        return (1920,1080),(976,311,1747,832)
    if width*16==height*9:
        return (1080,1920),(254,1047,926,1627)
    raise ValueError("Expected a wide or tall plotter sheet")


def coordinates(box,records):
    x,y,x1,y1 = box
    times = records["times"]
    lo,hi = records["domain"]
    return [(50+(x1-x)*t/times[-1],None if v is None else 50+(y1-y)*(hi-v)/(hi-lo))
            for t,v in zip(times,records["values"])]


def pixels(movie,size,box,frames,visit):
    """Normalize only the plot bed to design units. Read one RGB frame at a time."""
    x,y,x1,y1 = box
    w,h = x1-x+100,y1-y+100
    filters = f"scale={size[0]}:{size[1]}:flags=bilinear,format=rgb24,crop={w}:{h}:{x-50}:{y-50}"
    cmd = ["ffmpeg","-nostdin","-v","error",*movie_input(movie,mp4=True),"-an","-map","0:v:0",
           "-vf",filters,"-fps_mode","passthrough","-f","rawvideo","-pix_fmt","rgb24","-"]
    with subprocess.Popen(cmd,stdout=subprocess.PIPE) as decode:
        try:
            for f in range(frames):
                data = decode.stdout.read(w*h*3)
                require(len(data)==w*h*3,f"Incomplete decoded frame {f}")
                visit(f, data, w, h)
            require(not decode.stdout.read(1),"Movie longer than its layout")
            require(not decode.wait(),"Could not decode the plotter bed")
        except BaseException:
            decode.kill()
            raise


def sample(data,width,x,y):
    start = 3*(round(y)*width+round(x))
    return data[start:start+3]


def blue(rgb):
    r,g,b = rgb
    return b-r>49 and g-r>23 and b-g>13


def red(rgb):
    r,g,b = rgb
    return r-g>85 and r-b>92


def ring(data,width,x,y,radius,color):
    return sum(color(sample(data,width,x+radius*cos(i*pi/6),y+radius*sin(i*pi/6)))
               for i in range(12))


def on_segment(start,end,peak):
    """Find distributed ink samples clear of hollow marks and the peak's red stamp."""
    u,v = start
    x,y = end
    sx,sy = peak
    length = hypot(x-u,y-v)
    samples = []
    for i in range(1,20):
        t = i/20
        if min(t,1-t)*length<11:
            continue
        a,b = u+(x-u)*t,v+(y-v)*t
        if 24<=hypot(a-sx,b-sy)<=36:
            continue
        samples.append((a,b))
    require(samples,"The stamp covers the available segment samples")
    return samples


def inspect(folder, records, start, step, turn, stamp, total):
    receipt,plan,layout,review = review_inputs(folder)
    series = plan["series"]
    require(layout["width"]==plan["width"] and len(layout["frames"])==total,
            "The size or frame count differs from the selected observations")
    require((series["start"],series["step"],series["turn"],series["stamp"])==(start,step,turn,stamp),
            "The plotter clock changed")
    require(all(series[k]==v for k,v in records.items()),
            "The supplied selection differs from the rendered series")
    counters,failures = inspect_picture(folder/"master.mp4",layout,series,records,start,step,turn,stamp,total)
    return dict(selection=records["selectionSha256"],master=receipt["master"],frames=total,counts=counters,
                failures=failures,review_candidates=len(review["warnings"]),
                scope="Registered label strings and selected decoded chart colors at specified times. No OCR.",
                editorial_review="pending")


def inspect_picture(movie,layout,series,records,start,step,turn,stamp,total):
    size,box = marks(layout["width"],layout["height"])
    points = coordinates(box,records)
    peak = records["high"]
    dense = [i for i,(p,q) in enumerate(zip(points,points[1:])) if q[0]-p[0]<26]
    if dense:
        raise ValueError("Adjacent marks are too close to assess independently at rows "+
                         ", ".join(str(i+1) for i in dense))
    counters = dict(labels=0,visible=0,unrevealed=0,segments=0,breaks=0,peak=0)
    events = {}

    def check(f,kind,row,ok):
        counters[kind] += 1
        if not ok:
            events.setdefault((kind,row),[]).append(f)

    def visit(f,frame,w,h):
        info = layout["frames"][f]
        require(info["frame"]==f,f"Missing layout frame {f}")
        i = peak if f>=stamp else max(0,min(len(points)-1,(f-start)//step))
        if f>=start:
            label,raw = records["rows"][i]
            labels = {b["id"]:b["text"] for b in info["boxes"]}
            expected = raw or ("缺测" if series["language"]=="zh" else "GAP")
            check(f,"labels",i, labels.get("time")==label and labels.get("number")==expected and
                  labels.get("unit")== (series["unit"] if raw else None))
        # During a travel or return the nib can obscure earlier points. Check the dwell, then the parked sheet.
        settled = start<=f<turn and (f-start)%step<17
        parked = stamp+50<=f
        if f<start or settled or parked:
            for j,(x,y) in enumerate(points):
                if y is None:
                    continue
                if f<start+j*step:
                    check(f,"unrevealed",j,ring(frame,w,x,y,7,blue)<5)
                elif i==j or parked:
                    check(f,"visible",j,ring(frame,w,x,y,7,blue)>=5)
        if parked:
            x,y = points[peak]
            check(f,"peak",peak,ring(frame,w,x,y,30,red)>=10)
            for j,(x,y) in enumerate(points):
                if y is None:
                    check(f,"breaks",j,not any(blue(sample(frame,w,x+dx,yy))
                        for dx in (-10,0,10) for yy in range(42,h-41)))
                elif j>0 and points[j-1][1] is not None:
                    probes = on_segment(points[j-1],points[j],points[peak])
                    check(f,"segments",j,all(blue(sample(frame,w,a,b)) for a,b in probes))

    pixels(movie,size,box,total,visit)
    failures = []
    for (kind,index),frames in events.items():
        for frame in frames:
            if failures and failures[-1]["kind"]==kind and failures[-1]["row"]==index+1 and failures[-1]["end"]==frame:
                failures[-1]["end"] += 1
            else:
                failures.append(dict(kind=kind,row=index+1,start=frame,end=frame+1,seconds=round(frame/30,5)))
    return counters, sorted(failures,key=lambda item:item["start"])

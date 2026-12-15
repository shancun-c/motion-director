"""Align decoded frames from two local edits and make an offline picture comparison."""
import argparse
from fractions import Fraction
import json
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory

import media
from qc_layout import require
import review


TEMPLATE = Path(__file__).resolve().parents[1]/"assets"/"comparison"
LIMIT = 2000


def read(path):
    value = json.loads(path.read_text(encoding="utf-8"))
    require(isinstance(value,dict), f"Expected a JSON object in {path.name}")
    return value


def clock(data):
    """Use decoded PTS, never the ratio of an advertised frame count to duration."""
    streams = data.get("streams",[])
    frames = data.get("frames",[])
    require(len(streams) == 1 and frames, "Use one video stream without cover art")
    video = streams[0]
    require(not video.get("disposition",{}).get("attached_pic"), "Cover art is not a movie")
    w, h = (review.positive(video[k],k) for k in ("width","height"))
    require(video.get("sample_aspect_ratio","1:1") in ("1:1","N/A"), "Use square pixels")
    require(not any(item.get("rotation",0) % 360 for item in video.get("side_data_list",[])),
            "Use native orientation without rotation metadata")
    tick = Fraction(video["time_base"])
    rate = Fraction(video["avg_frame_rate"])
    require(tick>0 and 1<=rate<=240, "Use a constant frame rate between 1 and 240 fps")
    ticks=[]
    for n,frame in enumerate(frames):
        require((frame.get("width"),frame.get("height"))==(w,h), f"Dimensions changed at frame {n}")
        pts=frame.get("best_effort_timestamp")
        require(type(pts) is int and (not ticks or pts>ticks[-1]), f"Missing or unordered timestamp at frame {n}")
        ticks.append(pts)
        require(abs((pts-ticks[0])*tick*rate-n)<=Fraction(1,10),
                f"Frame {n} is off the CFR clock. Conform the clip first.")
    return dict(width=w,height=h,fps=str(rate),frames=len(ticks),
                time_base=str(tick),first_pts=ticks[0]), ticks


def demux(path):
    require(path.suffix.lower() in media.KINDS["video"],"Choose MOV, MP4, M4V, MKV or WebM")
    return media.KINDS["video"][path.suffix.lower()]


def probe(path, label, edge):
    require(path.is_file(), "Supply two local movie files")
    args=("ffprobe", "-v","error", "-protocol_whitelist","file", "-f",demux(path), "-select_streams","v",
          "-show_entries", "stream=width,height,time_base,avg_frame_rate,sample_aspect_ratio:"
          "stream_disposition=attached_pic:stream_side_data=rotation:frame=best_effort_timestamp,width,height",
          "-of","json",str(path.resolve()))
    result=review.run(*args)
    require(not result.stderr.strip(), f"Decode error in {path.name}. {result.stderr[-240:]}")
    info,ticks=clock(json.loads(result.stdout))
    w,h=info["width"],info["height"]
    factor=Fraction(edge, max(w,h)) if edge and edge<max(w,h) else 1
    info.update(label=label, file=path.name, sha256=media.digest(path),
                preview=[max(1,round(n*factor)) for n in (w,h)])
    return info,ticks


def matches(meta, spec):
    return (all(meta[k]==spec[k] for k in ("width","height","frames"))
            and Fraction(meta["fps"])==Fraction(spec["fps"]))


def frame_notes(left, data, report=None):
    """Accept only review-desk notes bound to A. Never treat a comment as markup."""
    require(data.get("format")=="motion-director/frame-notes-1" and
            data.get("sha256")==left["sha256"] and isinstance(data.get("fps"),str) and
            all(type(data.get(k)) is int for k in ("width","height","frames")) and matches(left,data),
            "Use frame notes exported from the matching review of A")
    samples=data.get("samples")
    require(isinstance(samples,list) and 0<len(samples)<=LIMIT and
            all(type(i) is int and 0<=i<left["frames"] for i in samples) and samples==sorted(set(samples)),
            "Invalid frame note sample list")
    if report is not None:
        shots={entry["frame"]:entry["shot"] for entry in report["samples"]}
        require(samples==list(shots),"Notes and report use different samples")
    rows=data.get("notes")
    require(isinstance(rows,list) and 0<len(rows)<=len(samples),"Expected one or more frame notes")
    sample_ids=set(samples)
    selected={}
    for row in rows:
        require(isinstance(row,dict),"Invalid frame note")
        frame,shot,kind,point,line=(row.get(k) for k in ("frame","shot","kind","point","text"))
        require(type(frame) is int and frame in sample_ids and frame not in selected,
                "Invalid, unsampled or duplicate note frame")
        require(isinstance(shot,str) and shot.strip() and (report is None or shots[frame]==shot),
                "Review shot differs from note")
        require(kind in ("picture","copy","timing","sound") and "point" in row and
                isinstance(line,str) and len(line.encode("utf-16-le"))<=3200 and (line.strip() or point),
                "Expected a category and a note or pin")
        require(point is None or (isinstance(point,list) and len(point)==2 and
                all(type(n) is int and 0<=n<left[k] for n,k in zip(point,("width","height")))),
                "Note pin outside A")
        selected[frame]=dict(shot=shot,kind=kind,point=point,text=line)
    return selected


def picks(left, *, span=None, frames=None, step=None, plan=None, report=None, handles=0,
          notes=None, around=0):
    """Return sampled frame IDs on A, with the previous edit's review context."""
    start,stop=span or (0,left["frames"])
    require(type(start) is type(stop) is int and 0<=start<stop<=left["frames"],
            "Use a nonempty --span FIRST STOP inside A. STOP is exclusive.")
    require(handles==0 or plan is not None,"Use --handles together with --plan")
    require(type(around) is int and around>=0 and (around==0 or notes is not None),
            "Use a nonnegative --around with --notes")
    points={}
    if plan is not None:
        rate,total,selected=review.timeline(plan,handles=handles)
        require(matches(left,{**plan,"frames":total}),"Plan dimensions, duration or rate differ from A")
        points.update((i,dict(item)) for i,item in selected.items() if start<=i<stop)
    if report is not None:
        evidence=report.get("evidence")
        require(isinstance(evidence,dict) and matches(left,report) and evidence.get("sha256")==left["sha256"],
                "Provide a matching --evidence report.json for A")
        for entry in report["samples"]:
            i=entry["frame"]
            require(type(i) is int and 0<=i<left["frames"],"Report contains an invalid frame")
            if start<=i<stop:
                points.setdefault(i,dict(shot=entry["shot"],expect=entry["expect"]))
        for warning in report["warnings"]:
            lo,hi=warning["frame"],warning["end_frame"]
            require(type(lo) is type(hi) is int and 0<=lo<hi<=left["frames"],"Bad review interval")
            n=max(lo,start)
            if n<min(stop,hi):
                points.setdefault(n,{}).setdefault("flags",[]).append(str(warning["code"]))
    if notes is not None:
        for i,note in frame_notes(left,notes,report).items():
            if start<=i<stop:
                lo,hi=max(start,i-around),min(stop,i+around+1)
                require(hi-lo<=LIMIT,"Reduce --around or shorten --span")
                for j in range(lo,hi):
                    points.setdefault(j,{})
                points[i].update(shot=note["shot"],note=note)
                require(len(points)<=LIMIT,"Reduce --around or shorten --span")
    if frames is not None:
        for i in frames:
            require(type(i) is int and start<=i<stop,"Requested frame outside span on A")
            points.setdefault(i,{})
    if step is not None or (plan is None and report is None and frames is None and notes is None):
        stride=review.positive(step,"--step") if step is not None else max(1,(stop-start+14)//15)
        require((stop-start-1)//stride+1<=LIMIT,"Increase --step or shorten --span")
        for i in range(start,stop,stride):
            points.setdefault(i,{})
        points.setdefault(stop-1,{})
    require(points,"No samples within the selected interval")
    require(len(points)<=LIMIT,f"Use at most {LIMIT} pairs. Shorten --span or increase --step.")
    if plan is not None:
        first=0
        for shot in plan["shots"]:
            end=first+shot["frames"]
            for i,value in points.items():
                if first<=i<end:
                    require("note" not in value or value["note"]["shot"]==shot["id"],
                            f"Plan and frame note disagree about the shot at {i}")
                    value.update(shot=shot["id"],expect=shot["expect"])
            first=end
    return dict(sorted(points.items()))


def pairs(a,b,points,align=(0,0)):
    """Map by elapsed time using exact fractions. Half-frame ties choose the later B sample."""
    origin_a,origin_b=align
    for origin,side in zip(align,(a,b)):
        require(type(origin) is int and 0<=origin<side["frames"], "Alignment outside a clip")
    rate_a,rate_b=Fraction(a["fps"]),Fraction(b["fps"])
    results=[]
    for f,context in points.items():
        elapsed=Fraction(f-origin_a,1)/rate_a
        ideal=origin_b+elapsed*rate_b
        g=(2*ideal.numerator+ideal.denominator)//(2*ideal.denominator)
        require(ideal>=0 and 0<=g<b["frames"],
                f"A frame {f} maps outside B. Narrow --span or adjust --align A B.")
        delta=(g-ideal)/rate_b
        results.append(dict(a=f,b=g,delta_ms=round(float(delta*1000),6),**context))
    return results


def pattern(root):
    return str(root.resolve()).replace("%","%%")+"/frame-%04d.png"


def pictures(path, folder, frames, info):
    """Send a single sorted selection through the decoder in presentation order."""
    folder.mkdir()
    filters=review.selection(frames)
    if info["preview"]!=[info["width"],info["height"]]:
        w,h=info["preview"]
        filters+=f",scale={w}:{h}:flags=lanczos"
    review.run("ffmpeg","-nostdin","-v","error","-xerror","-protocol_whitelist","file",
               "-f",demux(path),"-i",str(path.resolve()),"-map","0:v:0","-an",
               "-vf",filters+",format=rgb24","-fps_mode","passthrough","-start_number","1",
               pattern(folder))
    return collected(folder,frames)


def collected(folder,ids):
    names={}
    for n,frame in enumerate(ids,1):
        file=folder/f"frame-{n:04d}.png"
        require(file.is_file() and file.stat().st_size, f"Missing {folder.name} sample at {frame}")
        names[frame]=f"{folder.name}/{file.name}"
    require(len(list(folder.glob("*.png")))==len(names),"Unexpected sample count")
    return names


def difference(folder,frames):
    """Show four times the absolute difference in decoded 8-bit RGB, clipped per channel."""
    target=folder/"delta"
    target.mkdir()
    review.run("ffmpeg","-nostdin","-v","error","-xerror",
               "-start_number","1","-i",pattern(folder/"a"),
               "-start_number","1","-i",pattern(folder/"b"),
               "-filter_complex","[0:v]format=gbrp[a];[1:v]format=gbrp[b];"
               "[a][b]blend=all_mode=difference:shortest=1,"
               "lutrgb=r=4*val:g=4*val:b=4*val,format=rgb24",
               "-fps_mode","passthrough","-start_number","1",pattern(target))
    return collected(target,frames)


def build(left, right, output, *, edge=1024, labels=("A","B"), align=(0,0),
          delta=False, **choices):
    review.fresh(output)
    require(type(edge) is int and edge>=0, "Use --edge 0 for native frames or a positive pixel count")
    require(len(labels)==2 and all(isinstance(s,str) and s.strip() for s in labels),
            "Give each movie a label")
    files=left,right
    for path in files:
        require(path.is_file(),f"Missing movie {path.name}")
    before=[review.movie_state(p) for p in files]
    a,ta=probe(left,labels[0],edge)
    b,tb=probe(right,labels[1],edge)
    points=picks(a,**choices)
    rows=pairs(a,b,points,align)
    if delta:
        require(all(a[k]==b[k] for k in ("width","height","fps")),
                "--difference requires the same native dimensions and frame rate")
    output.parent.mkdir(exist_ok=True,parents=True)
    with TemporaryDirectory(dir=output.parent,prefix=".motion-pair-") as tmp:
        folder=Path(tmp)/"proof"
        folder.mkdir()
        mapping={}
        for key,path,info in (("a",left,a),("b",right,b)):
            ids=sorted(set(row[key] for row in rows))
            mapping[key]=pictures(path,folder/key,ids,info)
        if delta:
            mapping["delta"]=difference(folder,points)
        for row in rows:
            for key,pts in (("a",ta),("b",tb)):
                row[key+"_image"]=mapping[key][row[key]]
                row[key+"_pts"]=pts[row[key]]
            if delta:
                row["difference"]=mapping["delta"][row["a"]]
        require(before==[review.movie_state(p) for p in files],
                "A source movie changed during comparison. Make a fresh proof.")
        book=dict(format="motion-director/comparison-1",a=a,b=b,align=list(align),pairs=rows,
                  difference_factor=4 if delta else None,editorial_review="pending")
        source=json.dumps(book,ensure_ascii=False,allow_nan=False,indent=2)
        (folder/"pairs.json").write_text(source+"\n",encoding="utf-8")
        # JSON.parse avoids assigning special properties from object literals.
        encoded=json.dumps(source,ensure_ascii=True).replace("<","\\u003c")
        (folder/"pairs.js").write_text(f"globalThis.MD_PAIRS=JSON.parse({encoded});\n",encoding="utf-8")
        for name in ("index.html","compare.css","compare.js"):
            shutil.copyfile(TEMPLATE/name,folder/name)
        shutil.copyfile(TEMPLATE.parents[1]/"LICENSE",folder/"LICENSE.txt")
        review.fresh(output)
        folder.rename(output)
    return book


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("left",type=Path,metavar="A")
    parser.add_argument("right",type=Path,metavar="B")
    parser.add_argument("--out",type=Path,required=True,help="Fresh output directory")
    parser.add_argument("--labels",nargs=2,default=("A","B"),metavar=("A_LABEL","B_LABEL"))
    parser.add_argument("--span",nargs=2,type=int,metavar=("FIRST","STOP"),
                        help="Restrict A to [FIRST, STOP) before sampling")
    parser.add_argument("--align",nargs=2,type=int,default=(0,0),metavar=("A_FRAME","B_FRAME"),
                        help="Time anchors on the two decoded frame clocks")
    parser.add_argument("--frames",nargs="+",type=int,help="Specific frame numbers on A")
    parser.add_argument("--step",type=int,help="Sample A by this many frames and include its last frame")
    parser.add_argument("--plan",type=Path,help="Include A's shot starts, middles and ends")
    parser.add_argument("--handles",type=int,default=0,help="Use extra frames around A's cuts with --plan")
    parser.add_argument("--report",type=Path,help="Include A's matching review.py evidence report.json samples")
    parser.add_argument("--notes",type=Path,help="Include A's marked frames, pins and comments in the comparison")
    parser.add_argument("--around",type=int,default=0,help="Also sample this many frames on each side of a note")
    parser.add_argument("--edge",type=int,default=1024,help="Longest edge for PNGs. Use 0 for native pixels")
    parser.add_argument("--difference",action="store_true",help="Write a 4x RGB difference for equal formats")
    args=parser.parse_args()
    try:
        if args.notes:
            require(args.notes.is_file() and args.notes.stat().st_size<=32*1024*1024,
                    "Use a frame notes JSON file up to 32 MiB")
        data=build(args.left,args.right,args.out,edge=args.edge,labels=args.labels,align=args.align,
                   delta=args.difference,span=args.span,frames=args.frames,step=args.step,
                   plan=read(args.plan) if args.plan else None,handles=args.handles,
                   notes=read(args.notes) if args.notes else None,around=args.around,
                   report=read(args.report) if args.report else None)
        count=len(data["pairs"])
        peak=max(abs(row["delta_ms"]) for row in data["pairs"])
        print(f"{count} picture pairs. Maximum rounding on the B clock {peak:g} ms.")
        print(args.out/"index.html")
        print("Picture comparison only. Editorial review pending.")
    except (OSError,ValueError,TypeError,KeyError,AttributeError,ZeroDivisionError,OverflowError) as exc:
        print("Comparison failed:",exc,file=sys.stderr)
        return 2
    return 0


if __name__=="__main__":
    sys.exit(main())

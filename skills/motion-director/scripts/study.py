"""Measure a local reference, then rebuild one motion with original artwork."""
import argparse
from fractions import Fraction
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory, TemporaryFile

import media
from md_notice import include_notice
from review import require
from sound_tempo import RATE, analyze_audio
from study_export import compare, rebuild, summarize

DESK = Path(__file__).resolve().parents[1]/"assets"/"study"


def probe(file, edge):
    require(file.is_file(), "Use a local video file")
    cmd = ["ffprobe","-v","error","-protocol_whitelist","file","-show_streams",
           "-of","json",str(file.resolve())]
    process = subprocess.run(cmd,capture_output=True)
    require(not process.returncode, "Cannot probe the input with ffprobe")
    streams = json.loads(process.stdout)["streams"]
    video = next((s for s in streams if s["codec_type"]=="video"
                  and not s.get("disposition",{}).get("attached_pic")),None)
    require(video,"Missing video track")
    audio = next((s for s in streams if s["codec_type"]=="audio"),None)
    rotation = next((s["rotation"] for s in video.get("side_data_list",[]) if "rotation" in s),0)
    sar = video.get("sample_aspect_ratio","1:1")
    if sar in ("N/A","0:1"):
        sar = "1:1"
    aspect = video["width"]/video["height"]*float(Fraction(sar.replace(":","/")))
    require(rotation%90==0 and aspect>0, "Normalize unusual orientation metadata before analysis")
    if rotation%180:
        aspect = 1/aspect
    w,h = (edge,round(edge/aspect)) if aspect>1 else (round(edge*aspect),edge)
    require(min(w,h)>=16, "Increase --edge for this aspect ratio")
    info = dict(width=video["width"],height=video["height"],rotation=rotation,sar=sar,
                averageFps=video.get("avg_frame_rate"),nominalFps=video.get("r_frame_rate"),
                proxy=[w,h],sha256=media.digest(file),stream=video["index"],audio=bool(audio))
    # Stream offsets are independent from first detected audio activity.
    if audio and all("start_time" in s and s["start_time"]!="N/A" for s in (audio,video)):
        info["audioOffsetSeconds"] = round(float(audio["start_time"])-float(video["start_time"]),7)
    return info


def analyze_sound(file, info, fps, total):
    from sound import decode
    if not info["audio"]:
        return dict(status="no_audio",onsets=[])
    # Decode from the audio stream origin and put cue estimates on the normalized video clock.
    offset = info.get("audioOffsetSeconds",0)
    seconds = total/fps-offset
    if seconds<=0:
        return dict(status="outside_window",onsets=[])
    source = decode(file,RATE,1,min(total/fps,seconds),max(0,-offset))
    result = analyze_audio(source,Fraction(fps))
    for group in ("onsets","beats"):
        for cue in result[group]:
            t = max(0,offset)+cue["seconds"]
            cue.update(seconds=round(t,6),frame=min(total-1,round(t*fps)))
    result["alignment"] = "stream_start_times" if "audioOffsetSeconds" in info else "assumed_zero"
    return result


def scan(args, dest):
    try:
        import study_vision as vision
    except ImportError as exc:
        raise ValueError("Install optional study-requirements.txt in a dedicated environment") from exc
    require(1<=args.fps<=120 and 96<=args.edge<=1280, "Use 1–120 analysis fps and --edge 96–1280")
    require(0<=args.tolerance<=255, "Use color tolerance from 0 to 255")
    x,y,w,h = args.roi
    require(x>=0 and y>=0 and w>0 and h>0 and x+w<=1 and y+h<=1, "Use normalized --roi X Y W H")
    color = None
    if args.color is not None:
        require(re.fullmatch(r"#[0-9a-fA-F]{6}",args.color),"Give --color '#rrggbb'")
        color = tuple(bytes.fromhex(args.color[1:]))
    info = probe(args.movie,args.edge)
    width,height = info["proxy"]
    filters = f"setpts=PTS-STARTPTS,fps={args.fps}:round=near,scale={width}:{height}:flags=area,setsar=1"
    cmd = ["ffmpeg","-nostdin","-v","error","-xerror","-protocol_whitelist","file",
           "-i",str(args.movie.resolve()),"-map",f"0:{info['stream']}","-an","-sn","-dn",
           "-vf",filters,"-frames:v",str(args.fps*300+1),"-pix_fmt","rgb24","-f","rawvideo","pipe:1"]
    with TemporaryFile() as errors, subprocess.Popen(cmd,stdout=subprocess.PIPE,stderr=errors) as process:
        try:
            rows = vision.measure(process.stdout,width,height,color=color,tolerance=args.tolerance,
                                  roi=args.roi,flow=not args.no_flow)
        finally:
            process.stdout.close()
        if process.wait():
            errors.seek(0)
            raise ValueError("Video decode failed: "+errors.read(400).decode("utf-8","replace"))
    require(rows,"No decoded video frames on this clock")
    require(len(rows)<=args.fps*300,"Split references longer than five minutes into shorter studies")
    cuts,flashes,runs = vision.rhythm(rows)
    for i in {*cuts,*flashes,*(f+1 for f in flashes)}:
        rows[i]["field"] = None
    audio = analyze_sound(args.movie,info,args.fps,len(rows))
    shots = summarize(rows,args.fps,cuts,audio)
    report = dict(version=1,source=info,fps=args.fps,frames=len(rows),
                  units="Normalized CFR from video start, x right, y down, d relative to short edge",
                  tracking=dict(color=args.color,tolerance=args.tolerance,roi=args.roi,flow=not args.no_flow),
                  measured=rows,
                  estimates=dict(cuts=cuts,flashes=flashes,highChange=runs,shots=shots,audio=audio),
                  unknown=["Layer identities and z-order","Camera rig and lens","Original easing and keyframes",
                           "Off-screen motion","Beat intent and sound sources","Redistribution rights"])
    text = json.dumps(report,ensure_ascii=False,allow_nan=False,separators=(",",":"))
    (dest/"study.json").write_text(text+"\n",encoding="utf-8")
    (dest/"measurements.js").write_text("globalThis.MD_STUDY="+text+";\n",encoding="utf-8")
    include_notice(dest)
    for file in ("index.html","study.css","study.js"):
        shutil.copyfile(DESK/file,dest/file)
    summary = f"{len(rows)} frames at {args.fps} fps. Candidate cuts {cuts}. {len(audio['onsets'])} onsets."
    if color is not None:
        summary += f' {sum(row["target"]["status"]=="visible" for row in rows)} unambiguous color matches.'
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command",required=True)
    analyze = commands.add_parser("scan",help="Measure a cleared local clip on a normalized clock")
    analyze.add_argument("movie",type=Path)
    analyze.add_argument("--fps",type=int,default=30,help="Analysis clock with frame zero at first picture")
    analyze.add_argument("--edge",type=int,default=384,help="Long side of the proxy")
    analyze.add_argument("--color",help="Look for one colored subject, e.g. '#c02721'")
    analyze.add_argument("--tolerance",type=int,default=72,help="Per-channel RGB distance with a chroma guard")
    analyze.add_argument("--roi",type=float,nargs=4,default=[0,0,1,1],metavar=("X","Y","W","H"))
    analyze.add_argument("--no-flow",action="store_true",help="Disable estimation of coherent image motion")
    export = commands.add_parser("rebuild",help="Extract one visible range and make an editable studio study")
    export.add_argument("study",type=Path, help="study.json from scan")
    export.add_argument("--start",type=int,required=True,help="First frame, inclusive")
    export.add_argument("--end",type=int,required=True,help="Last boundary, exclusive")
    export.add_argument("--error",type=float,default=.85,help="Allowed key reduction error in proxy pixels")
    export.add_argument("--portrait",action="store_true")
    match = commands.add_parser("compare",help="Compare one motion against a scan of its remake")
    match.add_argument("reference",type=Path)
    match.add_argument("remake",type=Path)
    match.add_argument("--start",type=int,default=0,help="Frame matching the first frame of the remake")
    match.add_argument("--max-px",type=float,default=1.5,help="Maximum error in reference proxy pixels")
    match.add_argument("--out",type=Path,required=True,help="Fresh comparison JSON")
    for sub in (analyze,export):
        sub.add_argument("--out",type=Path,required=True,help="Fresh output directory")
    args = parser.parse_args()
    try:
        out = args.out
        require(not out.exists() and not out.is_symlink(), "Use a fresh output directory")
        out.parent.mkdir(parents=True,exist_ok=True)
        if args.command=="compare":
            a,b = (json.loads(p.read_text(encoding="utf-8")) for p in (args.reference,args.remake))
            require(isinstance(a,dict) and isinstance(b,dict),"Use two study.json files")
            result = compare(a,b,args.start,out,args.max_px)
            print(f'{result["matched"]}/{result["frames"]} centroids matched')
            if result["peak"]:
                print(f'Mean {result["mean"]:.3f}, peak {result["peak"]["px"]:.3f} reference proxy px')
            print(out)
            return 0 if result["withinTolerance"] else 1
        with TemporaryDirectory(prefix=".motion-study-",dir=out.parent) as temp:
            dest = Path(temp)/"result"
            dest.mkdir()
            message = scan(args,dest) if args.command=="scan" else rebuild(args,dest)
            require(not out.exists() and not out.is_symlink(), "The requested destination is busy")
            dest.rename(out)
        print(message)
        print(out/("index.html" if args.command=="scan" else "plan.json"))
    except (OSError, ValueError, TypeError, ZeroDivisionError, KeyError, IndexError, OverflowError) as exc:
        print(f"Study failed: {exc}",file=sys.stderr)
        return 2
    return 0


if __name__=="__main__":
    sys.exit(main())

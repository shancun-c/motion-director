"""Proof several directions against one brief or sample the frames of a trusted studio project."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

from md_notice import include_notice
import review
import studio

TEMPLATE = studio.STUDIO.parent/"boards"


def selection(plan, frames, step=None, handles=0):
    rate,count,points = review.timeline(plan,step,handles)
    if frames is not None:
        if step or handles:
            raise ValueError("Choose exact frames or regular sampling")
        if not frames or not all(type(f) is int and 0<=f<count for f in frames):
            raise ValueError(f"Choose frame numbers in 0–{count-1}")
        return sorted(set(frames))
    return list(points)


def headings(plan):
    first = 0
    notes = []
    for shot in plan["shots"]:
        notes.append(dict(frame=first,id=shot["id"],expect=shot["expect"]))
        first += shot["frames"]
    return notes


def evaluate(plan, path):
    rate,_,_ = review.timeline(plan)
    audit = review.Audit(plan,rate)
    layout = studio.read(path)
    coverage = review.check_layout(layout,audit)
    return dict(coverage=coverage,warnings=audit.warnings,layout=layout)


def prepare(args,dest):
    chrome = studio.browser()
    if not chrome or not chrome.is_file() or not os.access(chrome,os.X_OK):
        raise ValueError(f"Set {studio.BROWSER_ENV} to Chrome or Chromium")
    if not (args.tools/"node_modules/puppeteer-core/package.json").is_file():
        raise ValueError("Run studio.py doctor and install puppeteer-core for the proof browser")
    alternatives = []
    if args.styles:
        if not args.title:
            raise ValueError("Use --title to compare the same copy across styles")
        if len(args.styles)!=len(set(args.styles)):
            raise ValueError("Choose distinct directions")
        for style in args.styles:
            source = dest/"source"/style
            studio.new_project(argparse.Namespace(source=source,style=style,title=args.title,
                                                   subtitle=args.subtitle,portrait=args.portrait),announce=False)
            alternatives.append((style,source))
    else:
        if args.title or args.subtitle:
            raise ValueError("For --projects, edit titles in the actual plan before capture")
        for i,source in enumerate(args.projects,1):
            alternatives.append((f"cut-{i:02d}",source))

    items = []
    for key,source in alternatives:
        print(f"Preparing {key}",flush=True)
        folder = dest/key
        plan = studio.build(source,folder,args.tools,short_side=args.short_side,
                            silent=args.silent,portrait=args.portrait,announce=False)
        chosen = selection(plan,args.frames,args.step,args.handles)
        studio.write(folder/"requested.json",studio.dump(chosen))
        subprocess.run(["node",studio.HERE/"layout.cjs",folder/"preview.html",folder/"layout.json",
                        args.tools.resolve(),chrome,folder/"requested.json"],check=True)
        result = evaluate(plan,folder/"layout.json")
        if [row["frame"] for row in result["layout"]["frames"]]!=chosen:
            raise ValueError("The layout probe returned a different frame set")
        studio.write(folder/"audit.json",studio.dump(dict(coverage=result["coverage"],warnings=result["warnings"])))
        items.append(dict(key=key,style=plan["style"],title=plan.get("title",key),
                          fps=plan["fps"],shots=headings(plan),**result))
    data = dict(items=items,round=bool(args.styles),lang=args.lang)
    studio.write(dest/"proofs.js","globalThis.MD_PROOFS = "+json.dumps(data,ensure_ascii=False,allow_nan=False)+";")
    include_notice(dest)
    for file in ("index.html","boards.js","boards.css"):
        shutil.copyfile(TEMPLATE/file,dest/file)
    return sum(len(item["warnings"]) for item in items)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sources = parser.add_mutually_exclusive_group(required=True)
    sources.add_argument("--styles",nargs="+",choices=list(studio.read(studio.LOOKS/"index.json")),
                         help="Create editable versions of the same title")
    sources.add_argument("--projects",type=Path,nargs="+",help="Sample existing studio project folders")
    parser.add_argument("--title",help="Heading for the new title projects")
    parser.add_argument("--subtitle",help="Optional second line of copy")
    parser.add_argument("--portrait",action="store_true")
    parser.add_argument("--short-side",type=int,default=540,help="Even pixel count for a proof, default 540")
    parser.add_argument("--frames",type=int,nargs="+",help="Exact indices instead of shot samples")
    parser.add_argument("--step",type=int,help="Extra interval samples within every shot")
    parser.add_argument("--handles",type=int,default=0,help="Number of consecutive frames per side of a cut")
    parser.add_argument("--silent",action="store_true",help="Omit score and its envelope in these proofs")
    parser.add_argument("--lang",default="zh",choices=("zh","en"))
    parser.add_argument("--tools",type=Path,default=Path.cwd())
    parser.add_argument("--out",type=Path,required=True,help="Fresh review folder")
    args = parser.parse_args()
    try:
        dest = args.out
        if dest.is_symlink() or dest.exists():
            raise ValueError("Use a fresh proof folder")
        dest.parent.mkdir(parents=True,exist_ok=True)
        with TemporaryDirectory(prefix=".motion-boards-",dir=dest.parent) as temp:
            result = Path(temp)/"proofs"
            result.mkdir()
            warnings = prepare(args,result)
            if dest.is_symlink() or dest.exists():
                raise ValueError("The requested destination is busy")
            result.rename(dest)
        print(f"{warnings} source layout candidate(s). Check the stills before approving a direction.")
        print(dest/"index.html")
    except (OSError, ValueError, KeyError, TypeError, ZeroDivisionError, OverflowError,
            subprocess.CalledProcessError) as exc:
        print(f"Proofs failed: {exc}",file=sys.stderr)
        return 2
    return 0


if __name__=="__main__":
    sys.exit(main())

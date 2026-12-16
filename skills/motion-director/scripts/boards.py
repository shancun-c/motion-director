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
import typebook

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


def alternatives_for_font(source, dest, request, directory=None):
    """Keep the identifier used in scene code. Change just the declared font in fresh copies."""
    import handoff
    if len(request) < 2:
        raise ValueError("Give --replace-font the existing font ID and one or more new IDs")
    slot, *choices = request
    faces = typebook.read("faces")
    if len(choices) != len(set(choices)) or not all(key in faces for key in choices):
        raise ValueError("Choose distinct built-in font IDs from typebook.py pairs")
    kind, inputs = handoff.plan_inputs(source)
    plan = studio.read(source/"plan.json")
    old = next((f for f in plan.get("fonts", []) if f["id"] == slot), None)
    if kind != "studio" or not old:
        raise ValueError(f"Expected a Studio project with a declared font ID of {slot}")
    roles = old.get("roles", [])
    text = old.get("required", "")
    if not text:
        text = "\n".join(plan.get(k,"") for r,k in (("display","title"),("sans","subtitle")) if r in roles)
    # A font file or a notice can be shared between faces. Keep every other input.
    retained = {face[k] for face in plan["fonts"] if face is not old for k in ("file","notice") if k in face}
    superseded = {old.get("file"),old.get("notice")} - retained
    trials = []
    for key in choices:
        result = typebook.material(key, text, directory)
        if not result:
            raise ValueError(f"{key} lacks glyphs for {slot}. Check coverage or supply --font-dir.")
        payload, notice = result
        row = typebook.face_entry(key, payload, text, roles)
        row["id"] = slot
        label = "font-"+key
        folder = dest/"source"/label
        folder.mkdir(parents=True)
        for item in inputs:
            name = item["file"]
            if name == "plan.json" or (name in superseded and set(item["roles"]) <= {"font","font-notice"}):
                continue
            handoff.copy_input(handoff.member(source,name),folder/name)
        for name,data in ((row["file"],payload),(row["notice"],notice)):
            path = folder/name
            if not path.exists():
                typebook.write_files(folder,{name:data})
            elif path.read_bytes() != data:
                raise ValueError(f"The replacement conflicts with another project input at {name}")
        old.clear()
        old.update(row)
        for role in roles:
            setting = plan.get("lettering",{}).get(role)
            if setting:
                setting["weight"] = row["weight"]
        studio.write(folder/"plan.json",studio.dump(plan))
        include_notice(folder)
        trials.append((label,folder))
    return trials


def prepare(args,dest):
    chrome = studio.browser()
    if not chrome or not chrome.is_file() or not os.access(chrome,os.X_OK):
        raise ValueError(f"Set {studio.BROWSER_ENV} to Chrome or Chromium")
    if not (args.tools/"node_modules/puppeteer-core/package.json").is_file():
        raise ValueError("Run studio.py doctor and install puppeteer-core for the proof browser")
    alternatives = []
    combos = getattr(args, "type_pairs", None)
    replace = getattr(args, "replace_font", None)
    if replace and (combos or not args.projects or len(args.projects) != 1):
        raise ValueError("Use --replace-font on one --projects source")
    if combos:
        if not args.styles or len(args.styles) != 1:
            raise ValueError("Compare type on one fixed shot with --styles STYLE --type-pairs ...")
        if len(combos) != len(set(combos)):
            raise ValueError("Choose distinct type pairings")
    if args.styles:
        if not args.title:
            raise ValueError("Use --title to compare the same copy across styles")
        if len(args.styles)!=len(set(args.styles)):
            raise ValueError("Choose distinct directions")
        for style in args.styles:
            for pair in combos or ["auto"]:
                key = f"{style}--{pair}" if combos else style
                source = dest/"source"/key
                studio.new_project(argparse.Namespace(source=source,style=style,title=args.title,
                    subtitle=args.subtitle,portrait=args.portrait,type_pair=pair,
                    font_dir=getattr(args,"font_dir",None)),announce=False)
                alternatives.append((key,source))
    else:
        if args.title or args.subtitle:
            raise ValueError("For --projects, edit titles in the actual plan before capture")
        if replace:
            alternatives = alternatives_for_font(args.projects[0],dest,replace,getattr(args,"font_dir",None))
        else:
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
        faces = [f["id"] for f in plan.get("fonts", [])]
        caption = None
        if replace:
            new = key.removeprefix("font-")
            caption = typebook.read("faces")[new]["source"]
            faces = [new if k==replace[0] else k for k in faces]
        items.append(dict(key=key,caption=caption,style=plan["style"],title=plan.get("title",key),faces=faces,
                          fps=plan["fps"],shots=headings(plan),**result))
    data = dict(items=items,round=bool(args.styles or replace),typeComparison=bool(combos or replace),lang=args.lang)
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
    parser.add_argument("--type-pairs", nargs="+", choices=["system", *typebook.read("pairs")],
                        help="Compare type pairings using the same single style, timing and copy")
    parser.add_argument("--replace-font", nargs="+", metavar="ID",
                        help="Existing project font ID then built-in candidates. Copies all declared inputs locally.")
    parser.add_argument("--font-dir", type=Path, help="Reviewed sources for extra characters in title proofs")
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

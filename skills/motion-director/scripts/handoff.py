"""Collect a trusted editable film into a portable ZIP and check its contents offline."""
from argparse import ArgumentParser
from bisect import bisect_right
from fractions import Fraction
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from unicodedata import normalize
from zipfile import BadZipFile, ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo
import json
import os
import re
import shutil
import stat
import subprocess
import sys

import captions
from md_notice import LICENSE, NOTICE
import media
import review
from qc_input import movie_input
from qc_layout import require
import space
import studio
import typebook

MANIFEST = "manifest.json"
CHUNK = 1024*1024
SOUND = {".wav", ".aif", ".aiff", ".flac", ".mp3", ".m4a", ".ogg", ".opus",
         ".aac", ".mp4", ".mov", ".webm", ".mkv", ".m4v", ".caf"}


def parts(name):
    """Use portable relative file names with no alternate separator or hidden directory."""
    require(isinstance(name, str) and name and not re.search(r'[<>:"\\|?*\x00-\x1f]', name),
            "Use portable project-relative names with forward slashes")
    items = name.split("/")
    for part in items:
        require(part and not part.startswith(".") and not part.endswith((" ", ".")) and
                not re.match(r"^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\.|$)", part, re.I),
                f"Use visible, portable path components in {name!r}")
    return items


def member(folder, name):
    file = folder
    for item in parts(name):
        file = file/item
        require(not file.is_symlink(), f"Replace the link with a local copy of {name}")
    require(file.is_file(), f"Missing declared input {name!r}")
    return file


def plan_inputs(src):
    """Enumerate exactly the files a Studio or Space project declares. Never walk src."""
    entries = {}
    aliases = {}

    def add(name, role, credit="", extensions=None):
        file = member(src, name)
        if extensions is not None:
            require(file.suffix.lower() in extensions, f"Check the {role} format for {name}")
        key = normalize("NFC", name).casefold()
        require(aliases.setdefault(key, name) == name, f"Ambiguous file spelling for {name}")
        entry = entries.setdefault(name, {"file":name, "roles":[], "credits":[],
                                          "bytes":file.stat().st_size})
        if role not in entry["roles"]:
            entry["roles"].append(role)
        require(isinstance(credit, str), f"Expected a source note for {name}")
        if credit.strip() and credit.strip() not in entry["credits"]:
            entry["credits"].append(credit.strip())
        return file

    plan = studio.read(add("plan.json", "plan"))
    _, frames, _ = review.timeline(plan)
    scenes = [f for f in ("scene.js", "scene.json") if (src/f).is_file()]
    require(len(scenes) == 1, "Provide either scene.js (Studio) or scene.json (Space)")
    scene = add(scenes[0], "scene")
    kind = "studio" if scene.suffix == ".js" else "space"
    if kind == "studio":
        studio.plan_for(src)
        if "sequence" in plan:
            require(plan["sequence"] == "edit.json", "Expected the sequence recipe in edit.json")
            add("edit.json", "sequence")
        modules = plan.get("modules", [])
        require(isinstance(modules, list), "Expected a list of script modules")
        for module in modules:
            require(isinstance(module, str) and re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_-]*\.js",module),
                    "Use project-local JavaScript modules")
            add(module, "module")
        for face in studio.font_assets.declarations(plan,src):
            add(face["file"],"font",face.get("credit",""))
            if "notice" in face:
                add(face["notice"],"font-notice")
        if "captions" in plan:
            name, _ = captions.options(plan["captions"])
            add(name, "captions", extensions={".srt",".vtt",".json"})
        for picture in plan.get("assets", []):
            for item in media.variants(picture,plan["width"],plan["height"]):
                add(item.get("file"), "picture", item.get("credit",""))
                media.resolve(item,src,frames,max(plan["width"],plan["height"]))
    else:
        require(not any(k in plan for k in ("modules","assets","captions","fonts")),
                "Space cannot render Studio modules, captions, fonts or assets")
        space.Scene(plan, studio.read(scene))

    if plan["audio"] != "none" and ((src/"score.json").is_file() or plan["audio"] == "required"):
        score = studio.read(add("score.json","score"))
        for track in score.get("tracks", []):
            add(track["file"], "audio", track.get("credit",""), SOUND)
    return kind, list(entries.values())


def validate_review(plan, master, folder):
    """Check that the reviewed bytes, timings and sampled shot expectations belong together."""
    require(master.is_file() and master.suffix.lower()==".mp4", "Expected a reviewed MP4")
    rate,total,points = review.timeline(plan)
    report = studio.read(member(folder,"report.json"))
    evidence = report.get("evidence")
    require(report.get("technical_pass") is True and isinstance(evidence,dict),
            "Run review.py with --evidence and resolve technical errors before including a master")
    require(evidence.get("bytes") == master.stat().st_size and
            evidence.get("sha256") == media.digest(master), "MP4 differs from the reviewed master")
    # A legacy review could fingerprint a playlist and decode sibling files.
    # Confirm the copied master itself carries a video stream before packaging.
    try:
        movie = review.run("ffprobe", "-v", "error", "-select_streams", "V:0",
                           "-show_entries", "stream=codec_type", "-of", "json",
                           *movie_input(str(master.resolve()), mp4=True))
    except ValueError as exc:
        raise ValueError("Expected a standalone MP4 for delivery") from exc
    require(json.loads(movie.stdout).get("streams"), "Expected a standalone MP4 with a video stream")
    require((plan["width"],plan["height"],rate,total) ==
            (report["width"],report["height"],Fraction(report["fps"]),report["frames"]),
            "Master format differs from this plan. Check --portrait or --short-side")
    require(plan["audio"] == "optional" or bool(report["audio_tracks"]) == (plan["audio"] == "required"),
            "Master audio differs from the plan")
    ends, start = [], 0
    for shot in plan["shots"]:
        start += shot["frames"]
        ends.append(start)
    sampled, names = set(), ["report.json","index.html","notes.md"]
    for index, row in enumerate(report["samples"],1):
        frame = row["frame"]
        require(type(frame) is int and 0<=frame<total and frame not in sampled,
                "Invalid review sample frame")
        shot = plan["shots"][bisect_right(ends,frame)]
        require((row["shot"],row["expect"]) == (shot["id"],shot["expect"]),
                f"Shot at frame {frame} differs from the reviewed edit")
        require(row["file"] == f"still-{index:04d}.png", "Unexpected still filename")
        sampled.add(frame)
        names.append(row["file"])
    require(set(points) <= sampled, "Expected first, middle and last frame evidence for each shot")
    return report, names


def check_page(folder, report):
    """A different review of the same movie can link the same PNG names to different frames."""
    page = (folder/"index.html").read_text(encoding="utf-8")
    marker = '<script id="report" type="application/json">'
    require(page.count(marker) == 1, "Review page needs one embedded report")
    payload, end, _ = page.partition(marker)[2].partition("</script>")
    require(end, "Review page has an incomplete report")
    desk = json.loads(payload)
    require(isinstance(desk, dict), "Review page has an invalid report")
    desk.pop("guides", None)
    require(desk == report, "Review page differs from report.json. Use one complete review folder.")


def copy_input(source, target):
    before = review.movie_state(source)
    target.parent.mkdir(parents=True, exist_ok=True)
    with source.open("rb") as reader, target.open("xb") as writer:
        shutil.copyfileobj(reader,writer,CHUNK)
    require(review.movie_state(source) == before, f"{source.name} changed during collection")


def receipt_for(render, preview):
    """Tie the newly built offline preview to the composition used for this exact export."""
    path=member(render,"receipt.json")
    data=studio.read(path)
    require(data.get("format")=="motion-director-render/1", "Unknown render receipt format")
    inputs=studio.render_files(preview)
    expected=data["composition"]
    # Early v1 renders predate this notice. Only the canonical new copy can be extra.
    original=render/"composition"/NOTICE
    if (isinstance(expected,dict) and NOTICE not in expected and not original.exists()
            and not original.is_symlink() and inputs.get(NOTICE)==media.digest(LICENSE)):
        del inputs[NOTICE]
    require(isinstance(expected,dict) and set(expected)==set(inputs)|{"gsap.min.js","index.html"},
            "This preview uses a different set of files from the render")
    for name,digest in expected.items():
        if name in inputs:
            require(inputs[name]==digest, f"Preview differs from the render at {name}")
        file=member(render,"composition/"+name)
        require(media.digest(file)==digest, f"Render input changed at {name}")
    require(data["layout"]==media.digest(member(render,"layout.json")), "Layout differs from the receipt")
    return data


def instructions(kind, flags, report, has_score, linked, has_fonts=False, has_sequence=False):
    lines = ["# Motion Director · 交接说明", "",
             "先检查工程代码与素材授权，再打开可信预览。修改前保留原包，在新的目录导出。",
             "Inspect code and rights before opening a trusted preview. Edit the source folder and keep this archive intact.",
             "", "素材清单、署名和逐文件指纹在 manifest.json。工具许可仅适用于 Motion Director 代码。",
             "See manifest.json for declared inputs, credits and checksums. The toolkit license applies to Motion Director code only.", ""]
    if report:
        n = len(report["warnings"])
        lines += ["[成片 · Master](master.mp4) · [审片 · Evidence](review/index.html)",
                  "", f"程序提示 {n} 项。Technical checks passed with {n} review candidates. Check the master before approval.",
                  "报告对应成片指纹。交接时另核对可编辑源与成片是否为同一版本。",
                  "The report fingerprints the MP4. Confirm source revisions and rendered output separately.", ""]
    if linked:
        lines += ["原渲染文件与此包中离线预览的共用部分已逐个核对，见 receipt.json。",
                  "The preview file hashes matched the composition recorded at render time. See receipt.json.", ""]
    if kind == "studio":
        lines += ["[离线预览 · Preview](preview/preview.html) · [分镜 · Plan](source/plan.json) · [镜头 · Scene](source/scene.js)", ""]
    else:
        lines += ["[分镜 · Plan](source/plan.json) · [装置 · Sculpture](source/scene.json)", ""]
    if has_sequence:
        lines += ["[镜头表 · Edit recipe](source/edit.json)",
                  "改镜头表后，在解压目录执行以下命令。生成新工程时，另行保留手改的场景、画面计划和混音。",
                  "After editing the recipe, rebuild into a fresh folder. Reapply any custom scene, plan or score changes separately.",
                  "", '`python3 "$SKILL/scripts/sequence.py" source/edit.json --out revised`',
                  "", "需要采用这版时间轴时，下方制作命令中把 source 换成 revised。",
                  "To use that revision replace source with revised in the Studio commands below.", ""]
    lines += ["安装兼容的 Motion Director，设置 SKILL 为安装目录。从解压目录执行。先用小尺寸检查字体与构图。",
              "Set SKILL to a compatible Motion Director installation. From this directory run the commands below. Check fonts and framing first.", "",
              "```sh"]
    if has_fonts:
        lines += ['# Only to rebuild the supplied font project. Use a project virtual environment.',
                  'python3 -m pip install -r "$SKILL/scripts/font-requirements.txt"']
    if kind=="studio":
        lines += [f'python3 "$SKILL/scripts/studio.py" preview source --out proof{flags}',
                  'python3 "$SKILL/scripts/studio.py" setup --tools renderer-tools',
                  f'python3 "$SKILL/scripts/studio.py" render source --tools renderer-tools --out edit{flags}']
    else:
        if has_score:
            lines += ['python3 "$SKILL/scripts/sound.py" render source/plan.json source/score.json --out score.wav']
        lines += ['python3 "$SKILL/scripts/space.py" source/scene.json --frame 0 --width 480 --out frame.png',
                  'python3 "$SKILL/scripts/space.py" source/scene.json --samples 128'+
                  (' --audio score.wav' if has_score else '')+' --out edit.mp4',
                  'python3 "$SKILL/scripts/space.py" source/scene.json --layout layout.json',
                  'python3 "$SKILL/scripts/review.py" source/plan.json edit.mp4 --layout layout.json --evidence --step 15 --handles 4 --out reviewed']
    lines += ["```", "", "仅预览的画面和音频也可能带有私有内容。分享之前检查整个包。",
              "Review all files before sharing. Preview images and sound may contain private material."]
    return "\n".join(lines)


def stream_digest(reader, writer=None):
    digest, size = sha256(), 0
    while chunk := reader.read(CHUNK):
        if writer is not None:
            writer.write(chunk)
        size += len(chunk)
        digest.update(chunk)
    return {"bytes":size,"sha256":digest.hexdigest()}


def make_archive(base, target, metadata):
    records={}
    with ZipFile(target,"x") as z:
        for path in sorted(p for p in base.rglob("*") if p.is_file()):
            name = path.relative_to(base).as_posix()
            parts(name)
            info = ZipInfo(name)
            info.file_size = path.stat().st_size
            info.compress_type = (ZIP_STORED if path.suffix.lower() in {".mp4",".jpg",".png",".webp"}
                                  else ZIP_DEFLATED)
            with path.open("rb") as reader, z.open(info,"w") as writer:
                records[name]=stream_digest(reader,writer)
        z.writestr(ZipInfo(MANIFEST),studio.dump({**metadata,"files":records})+"\n")


def check(path):
    """Compare every uncompressed member with the manifest, without extracting or running it."""
    with ZipFile(path) as z:
        names = set()
        keys = set()
        prefixes = {}
        for info in z.infolist():
            name=info.filename
            items=parts(name)
            key=normalize("NFC",name).casefold()
            mode=stat.S_IFMT(info.external_attr >> 16)
            require(name == info.orig_filename and key not in keys and
                    mode in (0,stat.S_IFREG) and not info.flag_bits & 1, "Ambiguous or unsafe archive entry")
            # Full-name uniqueness is insufficient: directory spelling aliases
            # and file/directory collisions also break portable extraction.
            for depth in range(1,len(items)+1):
                prefix="/".join(items[:depth])
                prefix_key=normalize("NFC",prefix).casefold()
                entry=(prefix,depth==len(items))
                require(prefixes.setdefault(prefix_key,entry)==entry,
                        f"Conflicting archive path component in {name!r}")
            names.add(name)
            keys.add(key)
        require(MANIFEST in names and z.getinfo(MANIFEST).file_size <= 16*CHUNK, "Missing or oversized manifest")
        data=json.loads(z.read(MANIFEST))
        files=data.get("files")
        require(data.get("format")=="motion-director/1" and isinstance(files,dict) and
                set(files) == names-{MANIFEST} and {"source/plan.json","README.md","LICENSE-motion-director.txt"} <= names,
                "Package and manifest do not agree")
        for name,record in files.items():
            require(z.getinfo(name).file_size==record["bytes"], f"Size changed for {name}")
            with z.open(name) as source:
                require(record==stream_digest(source), f"Checksum changed for {name}")
    return data


def bundled_type(source, plan):
    """Recognize only unchanged built-in files together with their exact notices."""
    # A scene can address a local face through a stable ID across several type trials.
    editions = {"type/"+r["file"]:r for r in typebook.read("faces").values()}
    for face in plan.get("fonts", []):
        record = editions.get(face["file"])
        if not record or not face.get("notice"):
            return False
        for field, digest in (("file","sha256"),("notice","noticeSha256")):
            if (face[field] != "type/"+record[field] or
                    media.digest(member(source, face[field])) != record[digest]):
                return False
    return True


def pack(source, output, *, portrait=False, short_side=None, include_media=False,
         master=None, evidence=None, render=None):
    require(output.suffix.lower()==".zip", "Choose a new .zip path")
    require(not output.exists() and not output.is_symlink(), "Use a new output path")
    if render is not None:
        require(master is None and evidence is None, "Use --render separately from --master and --review")
        master=member(render,"master.mp4")
        evidence=render/"review"
    require(bool(master)==bool(evidence), "Provide both --master and --review, or omit both")
    kind,entries=plan_inputs(source)
    require(render is None or kind=="studio","Use --master and --review for Space")
    imports = any(set(row["roles"]) & {"picture","audio"} for row in entries)
    standard = bundled_type(source, studio.read(source/"plan.json")) if kind=="studio" else True
    require((not imports and standard) or include_media,
            "This project references original media. Inspect with list, then use --include-media to include whole files")
    flags=(" --portrait" if portrait else "")+(f" --short-side {short_side}" if short_side is not None else "")
    require(kind=="studio" or not flags, "Space uses the camera and dimensions in its own plan")
    output.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(prefix=".handoff-",dir=output.parent) as tmp:
        base=Path(tmp)/"film"
        project=base/"source"
        for row in entries:
            copy_input(member(source,row["file"]),project/row["file"])
        # Make the preview from this snapshot. No application data or npm package
        # is taken from an adjacent render directory.
        require((kind,entries) == plan_inputs(project), "Declared input list changed during snapshot")
        if kind=="studio" and standard:
            require(bundled_type(project, studio.read(project/"plan.json")),
                    "Bundled type changed during snapshot")
        if kind=="studio":
            plan=studio.build(project,base/"preview",base,portrait=portrait,
                              short_side=short_side,announce=False)
        else:
            plan=studio.read(project/"plan.json")
            if (project/"score.json").is_file():
                studio.sound.compose(plan,studio.read(project/"score.json"),project)
        report = None
        if master:
            copy_input(master,base/"master.mp4")
            # Copy only the files named by the standard review. A review directory
            # may contain personal notes, other versions and developer screenshots.
            report, names=validate_review(plan,base/"master.mp4",evidence)
            for name in names:
                copy_input(member(evidence,name),base/"review"/name)
            require(studio.read(base/"review/report.json")==report, "Review changed during snapshot")
            check_page(base/"review", report)
        if render is not None:
            receipt=receipt_for(render,base/"preview")
            require(receipt["report"]==media.digest(base/"review/report.json") and
                    receipt["master"]==report["evidence"]["sha256"],
                    "Reviewed files differ from the render receipt")
            stills={name:media.digest(base/"review"/name) for name in names if name.endswith(".png")}
            require(receipt.get("stills")==stills, "Review stills differ from the render receipt")
            if "page" in receipt:
                require(receipt["page"] == media.digest(base/"review/index.html"),
                        "Review page differs from the render receipt")
            studio.write(base/"receipt.json",studio.dump(receipt))
        copy_input(studio.HERE.parent/"LICENSE",base/"LICENSE-motion-director.txt")
        studio.write(base/"README.md", instructions(kind,flags,report,(project/"score.json").is_file(),
                                                     render is not None, bool(plan.get("fonts")) and not standard,
                                                     plan.get("sequence") == "edit.json"))
        rate,total,_=review.timeline(plan)
        summary={"format":"motion-director/1","engine":kind,"inputs":entries,
                 "width":plan["width"],"height":plan["height"],"frames":total,"fps":str(rate),
                 "render_receipt":render is not None,
                 "review_candidates":len(report["warnings"]) if report else None}
        staged=Path(tmp)/"checked.zip"
        make_archive(base,staged,summary)
        data=check(staged)
        os.link(staged,output)
    return data


def main():
    parser=ArgumentParser(description=__doc__)
    commands=parser.add_subparsers(dest="command",required=True)
    scan=commands.add_parser("list",help="List referenced inputs, credits and file sizes")
    scan.add_argument("source", type=Path)
    create=commands.add_parser("pack",help="Collect an editable project and optional reviewed master")
    create.add_argument("source",type=Path)
    create.add_argument("--out",type=Path,required=True,help="New .zip archive")
    create.add_argument("--include-media",action="store_true",help="Include declared picture, audio and font files in full")
    create.add_argument("--portrait",action="store_true",help="Resolve a portrait Studio preview")
    create.add_argument("--short-side",type=int,help="Resolve the Studio proof at this short edge")
    create.add_argument("--render",type=Path,help="Include a Studio output with a verified receipt")
    create.add_argument("--master",type=Path,help="Optional MP4 matched to --review")
    create.add_argument("--review",type=Path,help="Review directory from --evidence")
    verify=commands.add_parser("check",help="Check packaged files without extraction")
    verify.add_argument("archive",type=Path)
    args=parser.parse_args()
    try:
        if args.command=="list":
            kind,entries=plan_inputs(args.source)
            print(studio.dump({"engine":kind,"inputs":entries}))
            return 0
        if args.command=="pack":
            path=args.out
            data=pack(args.source,path,portrait=args.portrait,short_side=args.short_side,
                      include_media=args.include_media,master=args.master,evidence=args.review,render=args.render)
        else:
            path=args.archive
            data=check(path)
        print(f"{path} · {len(data['files'])} files checked · SHA-256 {media.digest(path)}")
        if data["review_candidates"] is not None:
            print(f"{data['review_candidates']} review candidate(s). Confirm the edit separately.")
        return 0
    except (OSError,ValueError,TypeError,KeyError,AttributeError,ZeroDivisionError,OverflowError,
            RuntimeError,BadZipFile,EOFError,subprocess.CalledProcessError) as exc:
        print(f"Handoff failed: {exc}",file=sys.stderr)
        return 2


if __name__=="__main__":
    sys.exit(main())

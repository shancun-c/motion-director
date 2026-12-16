"""Reproduce the three films in the README from this checkout. All output stays local."""
import argparse
from fractions import Fraction
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/"skills/motion-director/scripts"))
import gallery
import handoff
import media
import qc_report
import studio
from review import require


def images(spec, folder, portrait):
    """Decode the selected master frames once. Use the exact same images on the contact sheet."""
    frames = spec["stills"]
    require(len(frames) == 12 and frames == sorted(set(frames)), "Choose twelve different frames in order")
    select = "+".join(f"eq(n,{int(n)})" for n in frames)
    with TemporaryDirectory(dir=folder) as tmp:
        series = str(Path(tmp)/"%02d.jpg")
        run = ["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-n"]
        subprocess.run([*run, "-i", str(folder/"master.mp4"), "-vf", f"select='{select}'",
                        "-fps_mode", "passthrough", "-q:v", "1", "-pix_fmt", "yuvj444p", series], check=True)
        files = dict(zip(frames, sorted(Path(tmp).glob("*.jpg"))))
        require(len(files) == len(frames), "Missing decoded frames")
        shutil.copyfile(files[spec["poster"]], folder/"poster.jpg")
        for note in spec["notes"]:
            f = note["frame"]
            shutil.copyfile(files[f], folder/f"f{f}.jpg")
        layout, width = ("6x2", 280) if portrait else ("4x3", 502)
        subprocess.run([*run, "-i", series, "-vf",
                        f"scale={width}:-2:flags=lanczos,tile={layout}:padding=4:color=0x121212",
                        "-frames:v", "1", "-q:v", "2", str(folder/"frames.jpg")], check=True)


def collect(source, render, folder, portrait):
    """Check the editable copy against the recorded render inputs, even for a small source ZIP."""
    folder.mkdir(parents=True)
    archive = folder/"source.zip"
    handoff.pack(source, archive, portrait=portrait, short_side=1080)
    with ZipFile(archive) as package:
        for name in package.namelist():
            if name.startswith("preview/"):
                package.extract(name, folder)
    receipt = handoff.receipt_for(render, folder/"preview")
    plan = studio.read(folder/"preview/plan.json")
    master = folder/"master.mp4"
    handoff.copy_input(handoff.member(render, "master.mp4"), master)
    require(media.digest(master) == receipt["master"], "Export changed since rendering")
    report, names = handoff.validate_review(plan, master, render/"review")
    for name in names:
        entry = folder/"review"/name
        if name == "notes.md":
            # A working log can contain private comments. Generate a blank review form.
            with TemporaryDirectory() as tmp:
                qc_report.write(Path(tmp), report)
                handoff.copy_input(Path(tmp)/name, entry)
            continue
        handoff.copy_input(handoff.member(render/"review", name), entry)
        digest = {"report.json":receipt["report"], "index.html":receipt["page"]}.get(name, receipt["stills"].get(name))
        require(digest == media.digest(entry), f"Review changed at {name}")
    handoff.check_page(folder/"review", report)
    return report


def films(root, render_paths):
    entries = []
    for spec in studio.read(Path(__file__).with_name("premiere.json")):
        key = spec["id"]
        source = ROOT/"examples"/key
        film = {k:spec[k] for k in ("id","zh","name","category","genre","detail","description","components","titleFonts")}
        film["versions"] = []
        for variant in ("wide", "tall"):
            print(f"Checking {key}/{variant}", flush=True)
            render = render_paths[key, variant]
            prefix = f"films/{key}/{variant}/"
            folder = root/prefix
            report = collect(source, render, folder, variant=="tall")
            images(spec, folder, variant=="tall")
            chapters = [dict(frame=f, zh=z, name=en) for f,z,en in spec["chapters"]]
            notes = [dict(n, image=prefix+f'f{n["frame"]}.jpg') for n in spec["notes"]]
            film["versions"].append(dict(width=report["width"], height=report["height"],
                fps=int(Fraction(report["fps"])), frames=report["frames"], chapters=chapters, notes=notes,
                movie=prefix+"master.mp4", preview=prefix+"preview/preview.html", source=prefix+"source.zip",
                poster=prefix+"poster.jpg", sheet=prefix+"frames.jpg", review=prefix+"review/index.html"))
        entries.append(film)
    return entries


def build(renders, out, tools=None, workers=2):
    require(workers > 0, "Use a positive worker count")
    require(not out.exists() and not out.is_symlink(), "Choose a fresh site folder")
    paths = {}
    for item in studio.read(Path(__file__).with_name("premiere.json")):
        key = item["id"]
        for variant in ("wide", "tall"):
            folder = renders/key/variant
            if not folder.exists():
                require(tools is not None, f"Missing {folder}. Pass --tools to render missing films.")
                studio.render_project(SimpleNamespace(source=ROOT/"examples"/key, out=folder,
                    short_side=1080, portrait=variant=="tall", silent=False, tools=tools, workers=workers))
            paths[key, variant] = folder
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out.parent) as tmp:
        site = Path(tmp)/"site"
        program = {"films": films(site, paths)}
        listing = site/"collection.json"
        studio.write(listing, studio.dump(program))
        gallery.write_site(site, gallery.prepare_media(listing,site))
        require(not out.exists() and not out.is_symlink(), "Output path changed")
        site.rename(out)
    return out/"index.html"


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--renders", required=True, type=Path, help="Local cache of Studio ID/wide and ID/tall renders")
    cli.add_argument("--out", required=True, type=Path, help="Fresh screening room")
    cli.add_argument("--tools", type=Path, help="Studio tools for rendering missing films")
    cli.add_argument("--workers", type=int, default=2)
    args = cli.parse_args()
    try:
        print(build(args.renders, args.out, args.tools, args.workers))
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        raise SystemExit(str(error)) from None

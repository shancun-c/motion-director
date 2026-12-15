"""Verify a local gallery list against decoded masters, evidence PNGs and editable handoffs."""
import argparse
from fractions import Fraction
import json
import os
from pathlib import Path
import struct
import sys
from tempfile import TemporaryDirectory
from urllib.parse import quote, unquote
from zipfile import BadZipFile, ZipFile

import compare
import gallery
import handoff
import media
from md_notice import include_notice
from qc_input import movie_input
from qc_layout import require
import recheck
import review
import studio


def streams(movie, info):
    raw = review.run("ffprobe", "-v", "error", "-show_entries",
                     "stream=codec_type,codec_name,start_time", "-of", "json", *movie_input(movie))
    data = json.loads(raw.stdout)["streams"]
    video = next(s for s in data if s["codec_type"] == "video")
    tracks = [s for s in data if s["codec_type"] == "audio"]
    report = dict(audio_tracks=len(tracks), video_start_seconds=str(Fraction(info["first_pts"]) *
                                                                  Fraction(info["time_base"])))
    audio = recheck.audio(movie, report)
    if audio:
        audio["codec"] = tracks[0]["codec_name"]
    return dict(codec=video["codec_name"], audio_tracks=len(tracks), first_audio=audio)


def source(path, info, preview=None):
    """A source-only handoff establishes format and shot agreement, not provenance."""
    manifest = handoff.check(path)
    require(compare.matches(info, manifest), "Source package format differs from the film")
    files = manifest["files"]
    if "master.mp4" in files:
        require(files["master.mp4"]["sha256"] == info["sha256"], "Different master in source package")
    with ZipFile(path) as archive:
        plan = json.loads(archive.read("preview/plan.json" if "preview/plan.json" in files else "source/plan.json"))
        rate, total, _ = review.timeline(plan)
        require(compare.matches(info, dict(plan, frames=total, fps=str(rate))), "Package plan format mismatch")
        receipt = bool(manifest.get("render_receipt"))
        if receipt:
            record = json.loads(archive.read("receipt.json"))
            require(record["master"] == info["sha256"] == files["master.mp4"]["sha256"] and
                    record["report"] == files["review/report.json"]["sha256"], "Render receipt mismatch")
            if "page" in record:
                require(record["page"] == files["review/index.html"]["sha256"], "Stored page receipt mismatch")
            recorded = {name.removeprefix("review/"): entry["sha256"] for name,entry in files.items()
                        if name.startswith("review/") and name.endswith(".png")}
            require(record["stills"] == recorded, "Stored still receipt mismatch")
    checked = 0
    if preview and preview.name == "preview.html" and "preview/preview.html" in files:
        for name, entry in files.items():
            if name.startswith("preview/"):
                original = handoff.member(preview.parent, name.removeprefix("preview/"))
                require(media.digest(original) == entry["sha256"], f"Preview differs from ZIP at {name}")
                checked += 1
    return plan, dict(engine=manifest["engine"], files=len(files)+1, sha256=media.digest(path),
                      bytes=path.stat().st_size, includes_master="master.mp4" in files, receipt=receipt,
                      preview_files_checked=checked)


def stills(folder, report, hashes):
    """Check each lossless sample against its claimed, zero-based presentation index."""
    rows = report["samples"]
    require(0 < len(rows) <= 2000, "Expected 1 to 2,000 reviewed PNGs")
    previous = -1
    for n, row in enumerate(rows, 1):
        frame = row["frame"]
        require(type(frame) is int and previous < frame < len(hashes), "Invalid review frame order")
        previous = frame
        name = f"still-{n:04d}.png"
        require(row["file"] == name, f"Unexpected sample path at frame {frame}")
        path = handoff.member(folder, name)
        with path.open("rb") as stream:
            header = stream.read(24)
        require(header[:8] == b"\x89PNG\r\n\x1a\n" and header[12:16] == b"IHDR" and len(header) == 24
                and struct.unpack(">II", header[16:]) == (report["width"],report["height"]),
                f"Invalid PNG size or signature at frame {frame}")
    extra = folder / f"still-{len(rows)+1:04d}.png"
    require(not extra.exists() and not extra.is_symlink(), "Review folder contains an extra numbered sample")
    pattern = str(folder.resolve()).replace("%","%%") + "/still-%04d.png"
    args = ("-protocol_whitelist", "file", "-f", "image2", "-start_number", "1", "-vcodec", "png",
            "-i", pattern)
    rgb = recheck.rgb_hashes(args, report["width"], report["height"], len(rows))
    for row, digest in zip(rows, rgb):
        require(hashes[row["frame"]] == digest, f"PNG differs from master at frame {row['frame']}")
    return {str(row["frame"]):digest for row, digest in zip(rows, rgb)}


def evidence(path, movie, info, hashes, plan):
    require(path.name == "index.html", "Link to the evidence index.html")
    folder = path.parent
    if plan is not None:
        report, _ = handoff.validate_review(plan, movie, folder)
    else:
        report = studio.read(handoff.member(folder, "report.json"))
    require(report.get("technical_pass") is True and compare.matches(info, report)
            and report["audio_tracks"] == info["audio_tracks"]
            and report["evidence"]["sha256"] == info["sha256"]
            and report["evidence"]["bytes"] == info["bytes"], "Report differs from this movie")
    handoff.check_page(folder, report)
    sound = report.get("audio_analysis") or {}
    samples = stills(folder, report, hashes)
    first = next((row["frame"] for row in report["warnings"] if str(row["frame"]) in samples), None)
    return dict(report_sha256=media.digest(folder/"report.json"), warnings=len(report["warnings"]),
                lufs=sound.get("integrated_lufs"), peak_dbtp=sound.get("true_peak_dbtp"),
                first_flag=first, samples=samples)


def verify(root, out, view, *, complete=False):
    """Use gallery.prepare_media's percent-encoded paths relative to the collection directory."""
    paths = {k:(root / unquote(view[k])).resolve()
             for k in ("movie","source","review","preview","log","sheet") if k in view}
    if complete:
        require({"source","review"} <= paths.keys(), "Complete inspection needs a review and a source ZIP")
    movie = paths["movie"]
    require(movie.suffix.lower() == ".mp4", "Use a standalone MP4 for a screening inventory")
    initial = {p:review.movie_state(p) for p in paths.values()}
    info, _ = compare.probe(movie, "", 0)
    if "width" in view:
        require(compare.matches(info, view), "Screening list format differs from the movie")
    info["bytes"] = movie.stat().st_size
    info.update(streams(movie, info))
    hashes = recheck.pictures(movie, info)
    fields = ("width","height","fps","frames","bytes","sha256","codec","audio_tracks","first_audio")
    item = {key:info[key] for key in fields}
    item["seconds"] = float(Fraction(info["frames"],1)/Fraction(info["fps"]))
    item["decoded_sha256"] = recheck.fingerprint(hashes)
    item["links"] = {key:quote(Path(os.path.relpath(p, out)).as_posix(),safe="/-._~") for key,p in paths.items()}
    item["editorial_review"] = "pending"
    plan = None
    if "source" in paths:
        plan, item["package"] = source(paths["source"], info, paths.get("preview"))
    if "review" in paths:
        item["review"] = evidence(paths["review"], movie, info, hashes, plan)
        # Take the nearest verified sample to the first scene chosen by the director.
        focus = view["notes"][0]["frame"] if view.get("notes") else info["frames"]//2
        item["cover_frame"] = min(map(int,item["review"]["samples"]),key=lambda n:abs(n-focus))
    require(initial == {p:review.movie_state(p) for p in paths.values()}, "A linked file changed during inspection")
    return item


def entries(collection):
    data = gallery.prepare_media(collection, collection.parent)
    for film in data["films"]:
        for view in film["versions"]:
            yield "film", film["id"], film["zh"], film["name"], view
    for key, looks in data["looks"].items():
        for shape, value in looks.items():
            view = value if isinstance(value, dict) else {"movie":value}
            yield "look", key, key.title(), key.title(), dict(view, shape=shape)


def inspect(collection, out, complete=False):
    root = collection.parent
    items = []
    for group, key, zh, name, view in entries(collection):
        print(f"{group} / {key} / {len(items)+1}", flush=True)
        try:
            item = verify(root, out, view, complete=complete)
            if group == "look":
                require(view["shape"] == ("wide" if item["width"] >= item["height"] else "tall"),
                        "Style format label differs from movie")
            items.append(dict(item, group=group, id=key, zh=zh, name=name))
        except (OSError, BadZipFile, ValueError, TypeError, KeyError, AttributeError, ZeroDivisionError) as exc:
            raise ValueError(f"{view['movie']} · {exc}") from exc
    require(items, "The collection has no movies")
    return dict(format="motion-director/inventory-1", movies=items,
                frames=sum(i["frames"] for i in items),
                seconds=float(sum(Fraction(i["frames"],1)/Fraction(i["fps"]) for i in items)),
                stills=sum(len(i.get("review",{}).get("samples",{})) for i in items),
                warnings=sum(i.get("review",{}).get("warnings",0) for i in items))


def write(folder, out, book):
    """Keep the inventory local. Link to the checked files in place and add small stills."""
    folder.mkdir()
    for i, item in enumerate(book["movies"], 1):
        if "review" not in item:
            continue
        samples = list(map(int, item["review"]["samples"]))
        target = item["cover_frame"]
        still = f"still-{samples.index(target)+1:04d}.png"
        path = (out / unquote(item["links"]["review"])).resolve().parent / still
        image = f"frame-{i:04d}.jpg"
        size = "224:-2" if item["width"] >= item["height"] else "-2:184"
        review.run("ffmpeg", "-v", "error", "-nostdin", "-protocol_whitelist", "file",
                   "-f", "image2", "-pattern_type", "none", "-vcodec", "png", "-i", path,
                   "-frames:v", "1", "-vf", "scale="+size, "-q:v", "3", folder/image)
        require((folder/image).stat().st_size > 0, f"Empty thumbnail for {item['id']}")
        item["thumbnail"] = dict(file=image, frame=target)
    raw = json.dumps(book, indent=2, ensure_ascii=False, allow_nan=False)
    (folder/"inventory.json").write_text(raw+"\n",encoding="utf-8")
    template = (Path(__file__).resolve().parents[1]/"assets"/"inventory.html").read_text(encoding="utf-8")
    html = template.replace("INVENTORY_JSON", raw.replace("<","\\u003c"))
    (folder/"index.html").write_text(html,encoding="utf-8")
    include_notice(folder)


def build(collection, out, complete=False):
    review.fresh(out)
    book = inspect(collection.resolve(), out.resolve(), complete)
    out.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=out.parent,prefix=".motion-inventory-") as tmp:
        target = Path(tmp)/"inventory"
        write(target, out.resolve(), book)
        review.fresh(out)
        target.rename(out)
    return book


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("collection",type=Path,help="Use the gallery collection JSON")
    parser.add_argument("--out",type=Path,required=True,help="Fresh inventory directory")
    parser.add_argument("--complete",action="store_true",help="Require both review and source links for each movie")
    args = parser.parse_args()
    try:
        report = build(args.collection,args.out,args.complete)
        print(args.out/"index.html")
        print(f"{len(report['movies'])} movies · {report['frames']} frames · {report['stills']} matched stills")
        print(f"{report['warnings']} review candidates. Editorial review pending.")
    except (OSError, BadZipFile, ValueError, TypeError, KeyError, AttributeError, ZeroDivisionError, OverflowError) as exc:
        print("Inventory failed:", exc, file=sys.stderr)
        return 2
    return 0


if __name__=="__main__":
    sys.exit(main())

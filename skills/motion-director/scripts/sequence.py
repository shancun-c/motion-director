"""Resolve an editable list of stills, clips and title cards into a Studio project."""
import argparse
from copy import deepcopy
from pathlib import Path
import re
import shutil
import sys
from tempfile import TemporaryDirectory

import captions
import font_assets
import handoff
import media
from md_notice import include_notice
from qc_layout import number, require, valid_id
import review
import sound
import studio


def fields(obj, allowed, name):
    require(isinstance(obj, dict), f"Expected an object in {name}")
    extra = set(obj) - set(allowed.split())
    require(not extra, f"Unknown fields in {name}: {', '.join(sorted(extra))}")


def moment(value, starts):
    """Resolve a marker only where the caller expects an edit time."""
    if type(value) is int:
        return value
    fields(value, "shot offset", "edit marker")
    key = value.get("shot")
    shift = value.get("offset", 0)
    require(valid_id(key) and key in starts and type(shift) is int,
            "A marker needs a known shot and an integer frame offset")
    return starts[key] + shift


def resolve_qc(qc, starts, reads):
    require(isinstance(qc, dict), "Expected qc settings")
    for key in ("holds", "dark", "silence"):
        spans = qc.get(key, [])
        require(isinstance(spans, list), f"Expected a list of {key} ranges")
        for span in spans:
            require(isinstance(span, list) and len(span) == 2, f"Expected [start,end] in {key}")
            span[:] = [moment(t, starts) for t in span]
    for key in ("regions", "reads", "cues"):
        entries = qc.get(key, [])
        require(isinstance(entries, list), f"Expected a list in qc.{key}")
        for row in entries:
            require(isinstance(row, dict), f"Expected an object in qc.{key}")
            for edge in (("frame",) if key == "cues" else ("start", "end")):
                if edge in row:
                    row[edge] = moment(row[edge], starts)
    if reads:
        qc.setdefault("reads", []).extend(reads)


def resolve_score(score, starts, total):
    fields(score, "version title notes events tracks fadeIn fadeOut targetLufs ceilingDb room seed ducking",
           "score")
    sound.number(score.get("version"), 1, 1, "score.version", True)
    events, tracks = score.get("events", []), score.get("tracks", [])
    require(isinstance(events, list) and isinstance(tracks, list) and (events or tracks),
            "Supply events or tracks, or omit score for silence")
    sound.source_groups(tracks, events)
    for kind, items in (("event", events), ("track", tracks)):
        for item in items:
            if kind == "event":
                require("at" in item, "Events need a start frame")
            at = item.get("at", 0)
            times = at if isinstance(at, list) else [at]
            require(times and (kind == "event" or not isinstance(at, list)),
                    "Provide a single track time or one or more event times")
            ticks = [moment(t, starts) for t in times]
            span = media.integer(item.get("frames", 1), kind + ".frames", 1)
            require(all(0 <= t and t + span <= total for t in ticks),
                    f"A {kind} falls outside the edit at {ticks}")
            item["at"] = ticks if isinstance(at, list) else ticks[0]
            if kind == "track":
                media.integer(item.get("from", 0), "track.from")


def framing(shot):
    for name in ("lens", "portraitLens"):
        if name not in shot:
            continue
        keys = shot[name]
        error = f"{shot['id']}.{name} needs ordered [frame, u, v, zoom] keys starting at frame zero"
        require(isinstance(keys, list) and keys, error)
        last = -1
        for point in keys:
            require(isinstance(point, list) and len(point) == 4 and all(map(number, point)), error)
            f, u, v, zoom = point
            require(type(f) is int and last < f < shot["frames"] and (last >= 0 or f == 0)
                    and 0 <= u <= 1 and 0 <= v <= 1 and zoom >= 1, error)
            last = f
    if "keep" in shot:
        box = shot["keep"]
        error = f"{shot['id']}.keep needs [left, top, width, height] in source fractions"
        require(isinstance(box, list) and len(box) == 4 and all(map(number, box)), error)
        x, y, w, h = box
        require(x >= 0 and y >= 0 and w > 0 and h > 0 and x+w <= 1 and y+h <= 1, error)


def compile_edit(spec):
    fields(spec, "title style width height fps shots score qc portrait_qc captions fonts", "edit")
    plan = deepcopy(spec)
    require(valid_id(plan.get("title")), "Name this edit with a title")
    plan.setdefault("width", 1920)
    plan.setdefault("height", 1080)
    plan.setdefault("fps", 30)
    plan.setdefault("style", "alloy")
    require(type(plan["fps"]) is int, "Studio requires integer fps")
    require(valid_id(plan["style"]) and plan["style"] in studio.read(studio.LOOKS/"index.json"),
            "Choose a Studio style ID")
    score = plan.pop("score", None)
    plan["audio"] = "required" if "score" in spec else "none"
    plan["sequence"] = "edit.json"
    # First validate structure without reading unresolved timing markers as frame numbers.
    _, total, _ = review.timeline({**plan, "qc": {}})
    shots = plan["shots"]
    starts, offset = {}, 0
    for index, shot in enumerate(shots):
        key = shot["id"]
        require(re.fullmatch(r"[a-z][a-z0-9_-]*", key), f"Use a lowercase shot id for {key!r}")
        fields(shot, "id frames expect title subtitle picture dissolve lens portraitLens keep", key)
        starts[key] = offset
        offset += shot["frames"]
        n = media.integer(shot.get("dissolve", 0), key+".dissolve")
        require((index or not n) and n < shot["frames"],
                f"{key}: dissolve needs a preceding shot and at least one clear frame")
    reads, assets = [], []
    for i, shot in enumerate(shots):
        key, n = shot["id"], shot["frames"]
        dissolve = shot.get("dissolve", 0)
        if "picture" in shot:
            framing(shot)
            image = shot.pop("picture")
            fields(image, "file from credit format maxSide portrait", key+".picture")
            require(valid_id(image.get("file")), f"Declare the picture file in {key}")
            suffix = Path(image["file"]).suffix.lower()
            kind = next((k for k, exts in media.KINDS.items() if suffix in exts), None)
            require(kind, f"Unsupported picture format in {key}")
            if kind == "video":
                image.setdefault("format", "jpeg")
            handle = shots[i+1].get("dissolve", 0) if i+1 < len(shots) else 0
            assets.append(dict(image, kind=kind, id=key, start=starts[key], frames=n+handle))
            shot["plate"] = True
        else:
            require("title" in shot and not set(shot).intersection(("keep","lens","portraitLens")),
                    f"{key}: provide a picture or a title card without crop settings")
        for label in ("title", "subtitle"):
            if label not in shot:
                continue
            text = shot[label]
            require("title" in shot and valid_id(text) and len(text.splitlines()) == 1
                    and text == text.strip(), f"{key}: use a single line of {label} with a title")
            span = min(max(1, round(plan["fps"] * .36)), max(1, (n-dissolve)//3))
            shot["reveal"] = span
            reads.append(dict(id=f"{key}-{label}", text=text, start=starts[key]+dissolve+span-1,
                              end=starts[key]+n))
    if assets:
        plan["assets"] = assets
    qc = plan.setdefault("qc", {})
    resolve_qc(qc, starts, reads)
    qc.setdefault("min_text_px", min(plan["width"], plan["height"]) / 32)
    if reads:
        qc.setdefault("strokes", "all")
    if "portrait_qc" in plan:
        tall = plan["portrait_qc"]
        require(isinstance(tall, dict), "Expected portrait_qc settings")
        resolve_qc(tall, starts, reads if "reads" in tall else [])
    review.timeline(plan)
    if "score" in spec:
        resolve_score(score, starts, total)
    return plan, score


def reading_notes(plan):
    """Advisory only. Count the text together for simultaneous lines in a shot."""
    start = 0
    for shot in plan["shots"]:
        end = start + shot["frames"]
        if "title" in shot:
            first = start + shot.get("dissolve", 0) + shot["reveal"] - 1
            text = shot["title"] + " " + shot.get("subtitle", "")
            units = sum(not unit.isspace() for unit in captions.clusters(text))
            seconds = (end - first) / plan["fps"]
            speed = units / seconds
            if seconds < .5 or speed > captions.DEFAULTS["maxCps"]:
                yield (f"F{first} {shot['id']} — check reading time. "
                       f"{seconds:.2f}s clear for {units} characters ({speed:.1f}/s)")
        start = end


def snapshot(spec, source, out):
    require(not out.exists() and not out.is_symlink(), "Use a new output folder")
    plan, score = compile_edit(spec)
    inputs = {}

    def add(name, extensions):
        file = handoff.member(source, name)
        require(file.suffix.lower() in extensions, f"Unsupported source type for {name}")
        inputs[name] = file

    for picture in plan.get("assets", []):
        for entry in media.variants(picture, plan["width"], plan["height"]):
            add(entry["file"], media.KINDS[entry["kind"]])
    for track in (score or {}).get("tracks", []):
        add(track.get("file"), handoff.SOUND)
    for face in font_assets.declarations(plan, source):
        add(face["file"], {".ttf", ".otf", ".woff2"})
        if "notice" in face:
            add(face["notice"], {".txt", ".md"})
    if "captions" in plan:
        add(captions.options(plan["captions"])[0], {".json", ".srt", ".vtt"})

    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out.parent, prefix=".sequence-") as tmp:
        project = Path(tmp) / "project"
        project.mkdir()
        include_notice(project)
        studio.write(project/"edit.json", studio.dump(spec))
        plan["sequence_sha256"] = media.digest(project/"edit.json")
        studio.write(project/"plan.json", studio.dump(plan))
        if score:
            studio.write(project/"score.json", studio.dump(score))
        shutil.copyfile(studio.STUDIO/"sequence.js", project/"scene.js")
        for name, file in inputs.items():
            target = project/name
            require(name.split("/")[0].casefold() not in (
                "edit.json", "plan.json", "scene.js", "score.json", "license-motion-director.txt"),
                f"Move {name} into a media subfolder to avoid a project file collision")
            target.parent.mkdir(parents=True, exist_ok=True)
            with file.open("rb") as src, target.open("xb") as dest:
                shutil.copyfileobj(src, dest)
        handoff.plan_inputs(project)
        require(not out.exists() and not out.is_symlink(), "Output path in use")
        project.rename(out)
    return plan


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("edit", type=Path, help="Edit JSON and its project-relative media")
    parser.add_argument("--out", type=Path, required=True, help="New editable Studio project folder")
    args = parser.parse_args()
    try:
        plan = snapshot(studio.read(args.edit), args.edit.parent, args.out)
        start = 0
        for shot in plan["shots"]:
            print(f"{start:6} .. {start+shot['frames']-1:6}   {shot['id']}")
            start += shot["frames"]
        for note in reading_notes(plan):
            print(note, file=sys.stderr)
        print(f"{start} frames at {plan['fps']} fps. Preview or render {args.out} with studio.py")
        return 0
    except (ValueError, OSError, TypeError, OverflowError, ZeroDivisionError) as exc:
        print(f"Could not assemble edit: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())

"""Optional, self-contained review desk. The movie stays in its original location."""
from hashlib import sha256
import json
from pathlib import Path


TEMPLATE = Path(__file__).resolve().parents[1] / "assets" / "review"


def prepare(movie, points, audit, picture, sound):
    """Add diagnostic stills without displacing a single requested frame."""
    focus, context = set(), set()

    def focus_on(start, end):
        focus.add(start)
        context.update((start - 1, start + 1, (start + end) // 2, end - 1, end))

    if picture:
        for issue in audit.warnings:
            focus_on(issue["frame"], issue["end_frame"])
        if audit.captions:
            for cue in audit.captions["cues"]:
                context.update((cue["start"], cue["end"] - 1))
        for rule in audit.qc.get("reads", []):
            context.update((rule["start"], rule["end"] - 1))
            if picture.get("strokes"):
                context.add((rule["start"] + rule["end"]) // 2)
        for region in picture["regions"]:
            for span in region["holds"]:
                focus_on(*span)
        reference = picture.get("reference")
        if reference and reference["offset_frames"] is not None:
            for frame in reference["offset_support"]:
                focus.add(frame)
                focus.add(frame + reference["offset_frames"])
        for cue in (sound or {}).get("cues", []):
            focus_on(cue["frame"], cue["frame"] + 1)
            if cue["delta_frames"] is not None:
                actual = cue["frame"] + cue["delta_frames"]
                focus_on(actual, actual + 1)

    base, omitted = len(points), 0
    shots = {s["id"]: s["expect"] for s in audit.plan["shots"]}
    for frame in sorted(focus) + sorted(context - focus):
        if frame in points or not 0 <= frame < audit.total:
            continue
        if len(points) == 2000:
            omitted += 1
            continue
        shot = audit.shot(frame)
        points[frame] = dict(shot=shot, expect=shots[shot])

    digest = sha256()
    with movie.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return dict(page="index.html", log="notes.md", sha256=digest.hexdigest(),
                bytes=movie.stat().st_size, planned_samples=base,
                added_samples=len(points) - base, omitted_samples=omitted)


def page(report, guides, title=None):
    # Report fields include arbitrary titles, filenames and user-supplied IDs.
    # Never interpolate them as markup, attributes or executable JavaScript.
    def read(name):
        return (TEMPLATE / name).read_text(encoding="utf-8")

    payload = json.dumps(dict(report, guides=guides), ensure_ascii=False,
                         allow_nan=False).replace("<", "\\u003c")
    script = "\n".join(read(name) for name in ("labels.js", "review.js", "annotations.js"))
    template = read("index.html").replace("REVIEW_STYLE", read("review.css"))
    front, tail = template.replace("REVIEW_SCRIPT", script).split("REPORT_JSON")
    heading = json.dumps(title if isinstance(title, str) else "", ensure_ascii=True).replace("<", "\\u003c")
    return front.replace("PROJECT_JSON", heading) + payload + tail


def write(output, report, layout=None, title=None):
    selected = {s["frame"]: s["file"] for s in report["samples"]}
    guides = {row["frame"]: [[b[k] for k in ("id", "x", "y", "w", "h")] for b in row["boxes"]]
              for row in (layout or {}).get("frames", []) if row["frame"] in selected}
    (output / "index.html").write_text(page(report, guides, title), encoding="utf-8")
    notes = [
        "# Review log", "",
        "Master SHA-256: " + report["evidence"]["sha256"], "",
        "| Review | Status | Evidence |", "| --- | --- | --- |",
        "| Technical gate | " + ("pass" if report["technical_pass"] else "fail")
        + " | [report.json](report.json) |",
    ]
    captions = (report.get("layout") or {}).get("captions")
    if captions:
        label = "External subtitles" if captions["mode"] == "sidecar" else "Burned captions"
        notes.append(f"| {label} | {len(captions['cues'])} cues, check copy and timing | [report.json](report.json) |")
    reads = report.get("reads", [])
    if reads:
        matched = sum(row["status"] == "matched" for row in reads)
        notes.append(f"| Registered text | {matched}/{len(reads)} windows fully matched | [report.json](report.json) |")
    strokes = (report["video_analysis"] or {}).get("strokes")
    if strokes:
        scope = "selected frames" if strokes["mode"] == "sampled" else "all requested frames targeted"
        notes.append(f"| Master stroke samples ({scope}) | {strokes['frames']} frames, {strokes['boxes']} boxes, "
                     f"{len(strokes['outliers'])} suspect boxes | [report.json](report.json) |")
    notes.extend([
        "| Stills, claims and layout | pending | |",
        "| Cut continuity and real-time playback | pending | |",
        "| Listening and action timing | pending | |", "",
        "## Findings", "",
        "Keep intentional holds and false alarms in the log with the reason for acceptance.",
        "Record the revised master's hash and retest the changed shot, its neighbours and the whole film.",
        "", "| Frames [start, end) | Flag | Severity | Observation | Change | Recheck |",
        "| --- | --- | --- | --- | --- | --- |",
    ])
    for item in report["warnings"]:
        frame = item["frame"]
        span = f"{frame}–{item['end_frame']}"
        if frame in selected:
            span = f"[{span}]({selected[frame]})"
        notes.append(f"| {span} | {item['code']} | {item['severity']} | | | |")
    (output / "notes.md").write_text("\n".join(notes) + "\n", encoding="utf-8")

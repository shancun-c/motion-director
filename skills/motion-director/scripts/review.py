"""Validate a frame-based edit plan or review a local CFR master against it."""
import argparse
from fractions import Fraction
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory

from qc_input import movie_input
from qc_layout import Audit, check_layout, check_reads, require, validate_qc
from qc_media import audio_analysis, video_analysis
from qc_strokes import stroke_analysis


def positive(value, name):
    require(type(value) is int and value > 0, f"{name} must be a positive integer")
    return value


def timeline(plan, step=None, handles=0):
    require(isinstance(plan, dict), "Expected a JSON object")
    for key in ("width", "height"):
        positive(plan.get(key), key)
    value = plan.get("fps")
    require(type(value) in (str, int), "fps must be an integer or a rational string")
    rate = Fraction(value)
    require(1 <= rate <= 240, "fps outside 1–240")
    require(plan.get("audio") in ("required", "none", "optional"), "Invalid audio policy")
    shots = plan.get("shots")
    require(isinstance(shots, list) and shots, "Provide at least one shot")
    if step is not None:
        positive(step, "Sampling step")
    require(type(handles) is int and handles >= 0, "Handles must be a nonnegative frame count")
    seen, points, start = set(), {}, 0
    for index, shot in enumerate(shots):
        require(isinstance(shot, dict), "Each shot must be an object")
        name, expect = shot.get("id"), shot.get("expect")
        require(isinstance(name, str) and name.strip() and name not in seen,
                "Shot IDs must be nonempty and unique")
        require(isinstance(expect, str) and expect.strip(), f"Missing expectation for {name}")
        seen.add(name)
        count = positive(shot.get("frames"), name)
        frames = {start, start + count // 2, start + count - 1}
        if handles and len(shots) > 1:
            n = min(count, handles)
            require(n <= 2000, "Over 2000 samples. Reduce --handles or split the review.")
            if index:
                frames.update(range(start, start + n))
            if index + 1 < len(shots):
                frames.update(range(start + count - n, start + count))
        if step:
            require(len(points) + (count - 1) // step + 1 <= 2000,
                    "Over 2000 samples. Increase --step or split the review.")
            frames.update(range(start, start + count, step))
        for frame in sorted(frames):
            points[frame] = {"shot": name, "expect": expect}
        require(len(points) <= 2000, "Over 2000 samples. Split the review.")
        start += count
    events = plan.get("events", [])
    require(isinstance(events, list) and len(events) <= 128, "Provide at most 128 named animation events")
    names, starts, cursor = set(), {}, 0
    for shot in shots:
        starts[shot["id"]] = (cursor, shot)
        cursor += shot["frames"]
    for event in events:
        require(isinstance(event, dict) and set(event) == {"id", "shot", "offset"},
                "Each event needs id, shot and frame offset")
        name, shot_id, offset = event["id"], event["shot"], event["offset"]
        require(isinstance(name, str) and re.fullmatch(r"[a-z][a-z0-9-]{0,39}", name)
                and name not in names, "Use unique lowercase event IDs")
        require(isinstance(shot_id, str) and shot_id in starts, "Unknown event shot")
        first, shot = starts[shot_id]
        require(type(offset) is int and 0 <= offset < shot["frames"], "Event offset outside shot")
        names.add(name)
        for frame in (max(first, first+offset-1), first+offset,
                      min(first+shot["frames"]-1, first+offset+1)):
            points[frame] = {"shot": shot_id, "expect": shot["expect"]}
    # Dip transitions occupy existing frame handles; never move cut, caption or audio clocks.
    transitions = plan.get("transitions", [])
    require(isinstance(transitions, list) and len(transitions) <= 128,
            "Provide at most 128 transitions")
    occupied, previous_end = set(), -1
    for transition in transitions:
        require(isinstance(transition, dict) and set(transition) ==
                {"after", "out", "in", "color", "curve"}, "Invalid transition fields")
        after = transition["after"]
        index = next((i for i, shot in enumerate(shots) if shot["id"] == after), -1)
        require(isinstance(after, str) and 0 <= index < len(shots)-1 and after not in occupied,
                "Transition must follow a unique nonfinal shot")
        outgoing, incoming = shots[index:index+2]
        left, right = transition["out"], transition["in"]
        require(type(left) is int and type(right) is int and
                2 <= left <= outgoing["frames"] and 2 <= right <= incoming["frames"],
                "Transition handles must each contain at least two frames inside adjacent shots")
        require(isinstance(transition["color"], str) and
                re.fullmatch(r"#[0-9a-fA-F]{6}", transition["color"]) is not None,
                "Transition color must be #RRGGBB")
        require(transition["curve"] in ("linear", "smooth", "glide", "sine"),
                "Choose a monotone transition curve")
        cut = starts[incoming["id"]][0]
        require(cut-left > previous_end, "Transitions must be ordered and not overlap")
        previous_end = cut+right-1
        occupied.add(after)
        for frame in (cut-left, cut-left+left//2, cut-1, cut, cut+right//2, cut+right-1):
            shot = outgoing if frame < cut else incoming
            points[frame] = {"shot": shot["id"], "expect": shot["expect"]}
    require(len(points) <= 2000, "Over 2000 samples. Split the review.")
    points = dict(sorted(points.items()))
    validate_qc(plan, start)
    return rate, start, points


def run(*args, binary=False):
    process = subprocess.run(args, capture_output=True, text=not binary)
    if process.returncode:
        error = process.stderr[-700:]
        if binary:
            error = error.decode("utf-8", "replace")
        raise ValueError(f"{args[0]} failed: {error}")
    return process


def selection(points):
    """Compress runs, then balance the sum to avoid FFmpeg's expression depth limit."""
    spans = []
    for frame in points:
        if spans and frame == spans[-1][1] + 1:
            spans[-1][1] = frame
        else:
            spans.append([frame, frame])
    terms = [f"eq(n\\,{a})" if a == b else f"between(n\\,{a}\\,{b})" for a, b in spans]
    while len(terms) > 1:
        terms = ["(" + "+".join(terms[i:i+2]) + ")" for i in range(0, len(terms), 2)]
    return "select=" + terms[0]


def extract(path, folder, points, times):
    pattern = Path(str(folder.resolve()).replace("%", "%%")) / "still-%04d.png"
    run("ffmpeg", "-nostdin", "-v", "error", "-xerror", *movie_input(path),
        "-map", "0:v:0", "-vf", selection(points), "-fps_mode", "passthrough",
        "-start_number", "1", str(pattern))
    samples = []
    for i, (frame, info) in enumerate(points.items(), 1):
        still = folder / f"still-{i:04d}.png"
        require(still.is_file() and still.stat().st_size, f"Missing sample {i}")
        samples.append(dict(info, frame=frame, seconds=times[frame], file=still.name))
    return samples


def movie_state(movie):
    info = movie.stat()
    return info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns


def fresh(output):
    require(not output.exists() and not output.is_symlink(), "Use a fresh report directory")


def inspect(movie, plan, output, step=None, *, handles=0, deep=False, layout=None, evidence=False):
    rate, count, points = timeline(plan, step, handles)
    require(movie.is_file(), "Expected a local video file")
    fresh(output)
    initial = movie_state(movie)
    audit = Audit(plan, rate)
    geometry = check_layout(layout, audit) if layout is not None else None
    # Board proofs intentionally sample. A master review must account for every requested frame.
    reads = geometry.pop("reads", []) if geometry is not None else check_reads(audit)
    for read in reads:
        if read["unchecked"]:
            first, end = read["unchecked"][0]
            audit.add("read_coverage", first, end,
                      f"Layout covers {read['checked']}/{read['end'] - read['start']} frames "
                      f"for {read['id']} in [{read['start']}, {read['end']}). "
                      "The first gap is shown. Supply a complete layout to verify the text.",
                      subjects=(read["id"],))
    if audit.captions:
        for cue in audit.captions["cues"]:
            if audit.captions["mode"] != "sidecar" and cue["checked"] < cue["end"]-cue["start"]:
                audit.add("caption_coverage", cue["start"], cue["end"],
                          f"Caption {cue['id']} checked on {cue['checked']}/{cue['end']-cue['start']} "
                          "frames. Supply a complete layout to verify the full cue.")
    elif isinstance(plan.get("captions"), dict) and plan["captions"].get("file"):
        audit.add("caption_coverage", 0, count,
                  "Prepared caption data unavailable. Rebuild with the current Studio layout probe.", "minor")
    path = str(movie.resolve())
    data = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format",
                          "-of", "json", *movie_input(path)).stdout)
    streams = data["streams"]
    videos = [s for s in streams if s["codec_type"] == "video"]
    tracks = [s for s in streams if s["codec_type"] == "audio"]
    require(len(videos) == 1, "Provide a single video stream without cover art")
    video = videos[0]
    errors = []
    for key in ("width", "height"):
        if video[key] != plan[key]:
            errors.append(f"{key}: expected {plan[key]}, got {video[key]}")
    if any(item.get("rotation", 0) % 360 for item in video.get("side_data_list", [])):
        errors.append("Rotation metadata present. Render at the intended display orientation.")
    actual = video["avg_frame_rate"]
    if Fraction(actual) != rate:
        errors.append(f"fps: expected {rate}, got {actual}")
    raw = run("ffprobe", "-v", "error", "-select_streams", "v:0", "-show_frames",
              "-show_entries", "frame=best_effort_timestamp_time,width,height", "-of", "json", *movie_input(path))
    require(not raw.stderr.strip(), f"Decode errors: {raw.stderr[-400:]}")
    decoded = json.loads(raw.stdout)["frames"]
    times = [float(f["best_effort_timestamp_time"]) for f in decoded]
    # Stream-level dimensions describe only the initial headers. An interior
    # resolution change can reinitialize filters and silently distort samples.
    for i, f in enumerate(decoded):
        if (f.get("width"), f.get("height")) != (plan["width"], plan["height"]):
            errors.append(f"Decoded dimensions at frame {i}: expected "
                          f"{plan['width']}x{plan['height']}, got "
                          f"{f.get('width')}x{f.get('height')}")
            break
    require(times, "No decodable video frames")
    if len(times) != count:
        errors.append(f"frames: expected {count}, got {len(times)}")
    for i, t in enumerate(times):
        if abs((t - times[0]) * float(rate) - i) > .1:
            errors.append(f"Unexpected frame timestamp at frame {i}")
            break
    duration = float(data["format"]["duration"])
    if abs(duration * float(rate) - count) > 1.01:
        errors.append(f"Container duration {duration}s differs by more than one frame")
    if plan["audio"] == "none" and tracks:
        errors.append("Unexpected audio track")
    if plan["audio"] == "required" and not tracks:
        errors.append("Missing audio track")
    peak = None
    if tracks:
        levels = run("ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-xerror",
                     *movie_input(path), "-map", "0:a:0", "-af", "volumedetect", "-f", "null", "-")
        match = re.search(r"max_volume: ([-\d.]+) dB", levels.stderr)
        if match:
            peak = float(match[1])
        if plan["audio"] == "required" and (peak is None or peak <= -90):
            errors.append("First audio stream has no measurable signal above -90 dBFS")
    picture, sound = None, None
    if (deep or evidence) and not errors:
        aspect = video.get("sample_aspect_ratio", "")
        if re.fullmatch(r"[1-9]\d*:[1-9]\d*", aspect) and Fraction(aspect.replace(":", "/")) != 1:
            audit.add("pixel_aspect", 0, count,
                      f"Non-square pixels ({aspect}). Check display shape against the encoded layout")
        picture = video_analysis(path, run, audit)
        if audit.qc.get("strokes"):
            picture["strokes"] = stroke_analysis(path, audit, selection)
        if tracks:
            sound = audio_analysis(path, run, audit, times[0], tracks[0])
        elif audit.qc.get("cues"):
            audit.add("cue_audio_missing", 0, count, "No audio track for the planned cues")

    details = None
    if evidence:
        import qc_report
        from md_notice import include_notice
        details = qc_report.prepare(movie, points, audit, picture, sound)
        points = dict(sorted(points.items()))
    report = dict(technical_pass=not errors, errors=errors, video=movie.name,
                  width=video["width"], height=video["height"], fps=actual,
                  frames=len(times), seconds=duration, audio_tracks=len(tracks),
                  first_track_peak_dbfs=peak, samples=[],
                  video_start_seconds=times[0], video_analysis=picture, audio_analysis=sound,
                  layout=geometry, evidence=details,
                  warnings=sorted(audit.warnings, key=lambda w: w["frame"]),
                  editorial_review="pending")
    if reads:
        report["reads"] = reads
    # Keep failed extractions out of the delivery directory. The probes, media
    # scans, digest and PNGs must all describe one stable version of the movie.
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output.parent, prefix=".motion-review-") as stage:
        folder = Path(stage) / "report"
        folder.mkdir()
        if not errors:
            report["samples"] = extract(path, folder, points, times)
        (folder / "report.json").write_text(
            json.dumps(report, ensure_ascii=False, allow_nan=False, indent=2) + "\n", encoding="utf-8")
        if evidence:
            include_notice(folder)
            qc_report.write(folder, report, layout, plan.get("title"))
        require(initial == movie_state(movie), "The movie changed during review. Check a finished export.")
        fresh(output)
        folder.rename(output)
    return report


def show_reads(reads, layout, strokes=None):
    captions = (layout or {}).get("captions")
    if captions:
        cues = captions["cues"]
        if captions["mode"] == "sidecar":
            print(f"{len(cues)} external captions. Check timing in the intended player.")
        else:
            matched = sum(c["status"] == "matched" for c in cues)
            print(f"{matched}/{len(cues)} caption windows fully matched in the source. "
                  f"Unexpected caption frames: {captions['unexpected']}. Inspect the master separately.")
    if layout and "ink_boxes" in layout:
        print(f"Source contrast sampled in {layout['ink_boxes']} boxes, "
              f"{layout['ink_unknown_boxes']} unmeasurable. Verify the encoded picture separately.")
    if strokes:
        mode = "Selected frames" if strokes["mode"] == "sampled" else "All requested frames targeted"
        print(f"Master stroke comparison — {mode}. {strokes['frames']} frames, "
              f"{strokes['boxes']} boxes compared, {len(strokes['outliers'])} suspect boxes.")
    elif layout and "stroke_reference_frames" in layout:
        if layout["stroke_reference_frames"]:
            print(f"Source stroke sampling attempted on {layout['stroke_reference_frames']} frames. "
                  "Use a matching master and --deep to check usable coverage.")
        else:
            print("No stroke references. Rebuild the source layout with qc.strokes enabled.")
    if not reads:
        return
    matched = sum(row["status"] == "matched" for row in reads)
    print(f"{matched}/{len(reads)} registered text windows fully matched. Check the pixels separately.")
    for i, row in enumerate(reads):
        details = ""
        if strokes:
            checked = strokes["windows"][i]["checked"]
            details = f". Master strokes checked in {checked}/{row['end'] - row['start']} frames"
        print(f"{row['id']!r} [{row['start']}, {row['end']}) {row['status']} — "
              f"{row['checked']}/{row['end'] - row['start']} frames checked, "
              f"{row['matched']} matched, {row['missing']} missing, {row['mismatched']} different{details}")


def show_warnings(warnings):
    if warnings:
        print(f"{len(warnings)} review candidate(s). Check each against the intended edit.")
        for item in warnings[:12]:
            span = str(item["frame"])
            if item["code"].startswith(("read_", "ink_", "stroke_", "caption_")) and item["end_frame"] > item["frame"] + 1:
                span += f"–{item['end_frame'] - 1}"
            print(f"{item['seconds']:.3f}s / {span} [{item['severity']}] "
                  f"{item['code']} — {item['message']}")
        if len(warnings) > 12:
            print("Showing the first 12 candidates.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("movie", nargs="?", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--step", type=int, help="Also sample every N frames within each shot")
    parser.add_argument("--handles", type=int, default=0, metavar="N",
                        help="Include N consecutive frames on either side of every cut")
    parser.add_argument("--deep", action="store_true",
                        help="Scan the picture and sound. Compare configured grid and stroke references.")
    parser.add_argument("--evidence", action="store_true",
                        help="Include --deep, diagnostic frames, local HTML viewer and notes")
    parser.add_argument("--layout", type=Path, help="Check renderer-supplied layout JSON")
    args = parser.parse_args()
    if bool(args.movie) != bool(args.out):
        parser.error("Supply both MOVIE and --out REPORT_DIR, or neither")
    if (args.deep or args.evidence) and not args.movie:
        parser.error("--deep and --evidence require a movie")
    try:
        plan = json.loads(args.plan.read_text(encoding="utf-8"))
        rate, length, points = timeline(plan, args.step, args.handles)
        layout = None
        if args.layout:
            layout = json.loads(args.layout.read_text(encoding="utf-8"))
            require(isinstance(layout, dict), "Expected a layout object")
        unit = "planned samples" if args.evidence else "samples"
        print(f"{length} frames, {float(length/rate):.3f}s, {len(points)} {unit}")
        if args.movie:
            report = inspect(args.movie, plan, args.out, args.step,
                             handles=args.handles, deep=args.deep, layout=layout, evidence=args.evidence)
            print(args.out / "report.json")
            if args.evidence:
                print(args.out / "index.html", f"({len(report['samples'])} frames extracted)")
                if report["evidence"]["omitted_samples"]:
                    print("Diagnostic stills limited to 2000. See report.json for all findings.")
            show_reads(report.get("reads"), report["layout"], (report["video_analysis"] or {}).get("strokes"))
            show_warnings(report["warnings"])
            if report["errors"]:
                print("\n".join(report["errors"]), file=sys.stderr)
                return 1
            if any(w["code"].startswith("stroke_") for w in report["warnings"]):
                print("Media checks passed. Inspect master stroke findings. Editorial review pending.")
            elif any(row["status"] != "matched" for row in report.get("reads", [])):
                print("Media checks passed. Registered text needs review. Editorial review pending.")
            else:
                print("Technical checks passed. Editorial review pending.")
        elif layout is not None:
            audit = Audit(plan, rate)
            data = check_layout(layout, audit)
            print(f"Layout covers {data['frames']}/{length} frames and {data['boxes']} boxes")
            show_reads(data.get("reads"), data)
            show_warnings(audit.warnings)
        elif plan.get("qc", {}).get("reads"):
            print(f"{len(plan['qc']['reads'])} text window(s) planned. Supply --layout to check the text.")
    except (OSError, ValueError, KeyError, ZeroDivisionError, TypeError, OverflowError) as exc:
        print(f"Review failed: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())

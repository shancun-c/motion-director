"""Validate a frame-based edit plan or review a local CFR master against it."""
import argparse
from fractions import Fraction
import json
from pathlib import Path
import re
import subprocess
import sys


def require(condition, message):
    if not condition:
        raise ValueError(message)


def positive(value, name):
    require(type(value) is int and value > 0, f"{name} must be a positive integer")
    return value


def timeline(plan, step=None):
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
    seen, points, start = set(), {}, 0
    for shot in shots:
        require(isinstance(shot, dict), "Each shot must be an object")
        name, expect = shot.get("id"), shot.get("expect")
        require(isinstance(name, str) and name.strip() and name not in seen,
                "Shot IDs must be nonempty and unique")
        require(isinstance(expect, str) and expect.strip(), f"Missing expectation for {name}")
        seen.add(name)
        count = positive(shot.get("frames"), name)
        frames = {start, start + count // 2, start + count - 1}
        if step:
            require(len(points) + (count - 1) // step + 1 <= 2000,
                    "Over 2000 samples. Increase --step or split the review.")
            frames.update(range(start, start + count, step))
        for frame in sorted(frames):
            points[frame] = {"shot": name, "expect": expect}
        require(len(points) <= 2000, "Over 2000 samples. Split the review.")
        start += count
    return rate, start, points


def run(*args):
    process = subprocess.run(args, capture_output=True, text=True)
    if process.returncode:
        raise ValueError(f"{args[0]} failed: {process.stderr[-700:]}")
    return process


def inspect(movie, plan, output, step=None):
    rate, count, points = timeline(plan, step)
    require(movie.is_file(), "Expected a local video file")
    require(not output.exists(), "Use a fresh report directory")
    path = str(movie.resolve())
    data = json.loads(run("ffprobe", "-v", "error", "-show_streams", "-show_format",
                          "-of", "json", path).stdout)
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
              "-show_entries", "frame=best_effort_timestamp_time", "-of", "json", path)
    require(not raw.stderr.strip(), f"Decode errors: {raw.stderr[-400:]}")
    times = [float(f["best_effort_timestamp_time"]) for f in json.loads(raw.stdout)["frames"]]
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
                     "-i", path, "-map", "0:a:0", "-af", "volumedetect", "-f", "null", "-")
        match = re.search(r"max_volume: ([-\d.]+) dB", levels.stderr)
        if match:
            peak = float(match[1])
        if plan["audio"] == "required" and (peak is None or peak <= -90):
            errors.append("First audio stream has no measurable signal above -90 dBFS")
    output.mkdir(parents=True)
    samples = []
    if not errors:
        select = "+".join(f"eq(n\\,{n})" for n in points)
        run("ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", path,
            "-map", "0:v:0", "-vf", "select=" + select, "-fps_mode", "passthrough",
            "-start_number", "1", str(output.resolve() / "still-%04d.png"))
        for i, (frame, info) in enumerate(points.items(), 1):
            still = output / f"still-{i:04d}.png"
            require(still.is_file() and still.stat().st_size, f"Missing sample {i}")
            samples.append(dict(info, frame=frame, seconds=times[frame], file=still.name))
    report = dict(technical_pass=not errors, errors=errors, video=movie.name,
                  width=video["width"], height=video["height"], fps=actual,
                  frames=len(times), seconds=duration, audio_tracks=len(tracks),
                  first_track_peak_dbfs=peak, samples=samples,
                  editorial_review="pending")
    (output / "report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("movie", nargs="?", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--step", type=int, help="Also sample every N frames within each shot")
    args = parser.parse_args()
    if bool(args.movie) != bool(args.out):
        parser.error("Supply both MOVIE and --out REPORT_DIR, or neither")
    try:
        plan = json.loads(args.plan.read_text(encoding="utf-8"))
        rate, length, points = timeline(plan, args.step)
        print(f"{length} frames, {float(length/rate):.3f}s, {len(points)} samples")
        if args.movie:
            report = inspect(args.movie, plan, args.out, args.step)
            print(args.out / "report.json")
            if report["errors"]:
                print("\n".join(report["errors"]), file=sys.stderr)
                return 1
            print("Technical checks passed. Editorial review pending.")
    except (OSError, ValueError, KeyError, ZeroDivisionError, TypeError) as exc:
        print(f"Review failed: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())

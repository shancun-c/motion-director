"""Pair nonblank script lines with regions between pauses in one dry take. No transcription."""
import argparse
from fractions import Fraction
import json
from math import log10
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import captions
from review import require, timeline
from sound import decode, number, save_json


RATE = 16000
MS = 10
HOP = RATE * MS // 1000
MIN_HOT = 6
MAX_SECONDS = 300


def energy(samples):
    """Measure stereo energy. An eight-sample average reduces hiss in the trigger."""
    require(samples and len(samples) % 2 == 0, "Expected nonempty stereo audio")
    levels = []
    for i in range(0, len(samples), HOP * 2):
        block = samples[i:i + HOP * 2]
        power = sum(x * x for x in block) / len(block)
        # Average each channel separately. Never cancel opposite-polarity speech.
        slow = sum(sum(block[j+side:j+16:2])**2 for j in range(0, len(block), 16) for side in (0, 1))
        smooth_power = slow / (8 * len(block))
        levels.append((10 * log10(max(1e-12, power)), 10 * log10(max(1e-12, smooth_power))))
    return levels


def detect(levels, pause_ms, threshold):
    """Reject brief activity before bridging small pauses between syllables."""
    raw = [value for value, _ in levels]
    # Keep noisy consonants at the edges. At onset, half the power must survive smoothing.
    trigger = [v if v - lower <= 3 else -120. for v, lower in levels] if threshold is None else raw
    # Use a sustained reference so a single loud click cannot set the gate.
    high = max((min(trigger[i:i+MIN_HOT]) for i in range(len(trigger)-MIN_HOT+1)), default=-120.)
    # Measure sustained quiet within the take. Ignore digital padding and short dips in hum.
    live = [i for i, v in enumerate(raw) if v > -96]
    inner = raw[live[0]:live[-1]+1] if live else raw
    floors = sorted(max(inner[i:i+MIN_HOT]) for i in range(max(1, len(inner)-MIN_HOT+1)))
    quiet = floors[min(20, len(floors) // 10)]
    # Isolated, nearly level phrases may have only digital silence as a reference.
    steady = sum(v > -96 for v in trigger) >= len(live) * 2 / 3
    if len(live) < len(raw) and steady and quiet - .5 <= high < quiet + 4:
        quiet = min(raw)
    gate = max(-70., quiet + 4, high - 16) if threshold is None else threshold
    edge = max(quiet + 2, gate - 5) if threshold is None else threshold - 5
    start = run = longest = rejected = 0
    spans = []
    for i, full in enumerate((*raw, -120.)):
        if full >= edge:
            run = run + 1 if trigger[i] >= gate else 0
            longest = max(longest, run)
            continue
        if longest >= MIN_HOT:
            if spans and (start - spans[-1][1]) * MS < pause_ms:
                spans[-1][1] = i
            else:
                spans.append([start, i])
        elif longest:
            rejected += 1
        start, run, longest = i + 1, 0, 0
    stats = dict(windowMs=MS, requiredMs=MS * MIN_HOT, pauseMs=pause_ms, automatic=threshold is None,
                 quietDbfs=round(quiet, 2), sustainedDbfs=round(high, 2),
                 thresholdDbfs=round(gate, 2), edgeDbfs=round(edge, 2), shortBursts=rejected)
    return spans, stats


def draft(samples, lines, rate, total, at=0, skip=0, pause_ms=320, threshold=None):
    spans, stats = detect(energy(samples), pause_ms, threshold)
    offset = skip / rate
    segments = []
    for first, last in spans:
        onset = Fraction(first * HOP, RATE)
        release = Fraction(min(last * HOP, len(samples)//2), RATE)
        start = at + captions.nearest(onset * rate)
        end = at + captions.nearest(release * rate)
        segments.append(dict(sourceStart=round(float(offset + onset), 6),
                             sourceEnd=round(float(offset + release), 6),
                             start=start, end=end, frames=end-start,
                             durationSeconds=round(float((end-start) / rate), 6)))
    status = "draft"
    if len(segments) != len(lines):
        status = "count_mismatch"
    elif any(s["start"] >= total or s["end"] > total for s in segments):
        status = "outside_edit"
    elif any(s["frames"] <= 0 for s in segments):
        status = "frame_collapse"
    report = dict(version=1, status=status, fps=str(rate), frames=total,
                  lineCount=len(lines), segmentCount=len(segments), at=at,
                  sourceSkipFrames=skip, detection=stats, segments=segments)
    if status != "draft":
        return report, None
    cues = [dict(start=s["start"], end=s["end"], text=line) for s, line in zip(segments, lines)]
    return report, dict(version=1, fps=str(rate), cues=cues)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("audio", type=Path, help="Local dry voice file, up to five minutes after trimming")
    parser.add_argument("script", type=Path, help="UTF-8 text, one line per phrase")
    parser.add_argument("--out", type=Path, required=True, help="New project subdirectory")
    parser.add_argument("--at", type=int, default=0, help="First frame on the edit timeline")
    parser.add_argument("--from", dest="skip", type=int, default=0, help="Skip this many source frames")
    parser.add_argument("--pause-ms", type=int, default=320, help="Minimum gap between phrases, default 320 ms")
    parser.add_argument("--threshold-db", type=float, help="Use a full-band RMS gate from -96 to 0 dBFS")
    args = parser.parse_args()
    try:
        require(not args.out.exists() and not args.out.is_symlink(), "Use a fresh output folder")
        rate, total, _ = timeline(json.loads(args.plan.read_text(encoding="utf-8")))
        require(0 <= args.at < total and args.skip >= 0, "Use --at inside the edit and nonnegative --from")
        require(args.pause_ms > 0, "Use a positive --pause-ms")
        if args.threshold_db is not None:
            number(args.threshold_db, -96, 0, "--threshold-db")
        script = args.script.read_text(encoding="utf-8-sig")
        lines = [captions.plain(line, f"line {i}")
                 for i, line in enumerate(script.split("\n"), 1) if line.strip()]
        require(lines, "Provide at least one nonblank script line")
        samples = decode(args.audio, RATE, 2, MAX_SECONDS + 1, args.skip / rate)
        require(len(samples) <= MAX_SECONDS * RATE * 2, "Use up to five minutes of audio after --from")
        report, cues = draft(samples, lines, rate, total, args.at, args.skip, args.pause_ms, args.threshold_db)
        args.out.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=args.out.parent, prefix=".takes-") as temp:
            folder = Path(temp) / "ready"
            save_json(folder / "report.json", report)
            if cues:
                save_json(folder / "captions.json", cues)
            require(not args.out.exists() and not args.out.is_symlink(), "Output path in use")
            folder.rename(args.out)
        print(f'{report["segmentCount"]} regions, {len(lines)} lines. See {args.out / "report.json"}')
        if not cues:
            hints = dict(count_mismatch="Check lines, --pause-ms and --threshold-db.",
                         outside_edit="Check --from, --at and the edit length.",
                         frame_collapse="A phrase rounded to zero frames. Check the plan fps.")
            reason = report["status"]
            print(f"No draft ({reason}). {hints[reason]}", file=sys.stderr)
            return 1
        print(f'Paired by order. Review text and timing in {args.out / "captions.json"}')
        return 0
    except (OSError, ValueError, TypeError, ZeroDivisionError, OverflowError) as exc:
        print(f"Take preparation failed: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())

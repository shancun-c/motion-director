"""Optional FFmpeg measurements for a CFR short. Findings are review cues."""
from collections import defaultdict
import math
import re
from statistics import median

from qc_input import movie_input
from qc_layout import require


def measurements(output, prefix, fields):
    """Parse FFmpeg metadata=print. Refuse partial or reordered measurements."""
    for index, block in enumerate(output.split("frame:")[1:]):
        header = re.match(r"\s*(\d+)\s+pts:\s*(-?\d+)\s", block)
        require(header and int(header[1]) == index,
                "FFmpeg returned nonsequential frame metadata")
        values = dict(line[len(prefix):].split("=", 1) for line in block.splitlines()[1:]
                      if line.startswith(prefix) and "=" in line)
        require(all(k in values for k in fields), f"Missing {prefix} metadata at {index}")
        yield int(header[2]), [float(values[k]) for k in fields]


def runs(flags):
    """Consecutive true values as half-open index ranges, including the tail."""
    start = None
    for i, flag in enumerate(flags):
        if flag and start is None:
            start = i
        elif not flag and start is not None:
            yield start, i
            start = None
    if start is not None:
        yield start, i + 1


def undeclared(start, end, allowed):
    """Subtract only the declared interval, even if the fault spans its edges."""
    for left, right in sorted(allowed):
        if start < left:
            yield start, min(left, end)
        start = max(start, right)
        if start >= end:
            return
    if start < end:
        yield start, end


def picture_stats(path, run, width, height, prefix=""):
    scale = min(1, 160 / max(width, height))
    w, h = max(2, round(width * scale)), max(2, round(height * scale))
    result = run("ffmpeg", "-nostdin", "-v", "error", "-xerror", *movie_input(path),
                 "-map", "0:v:0", "-vf", f"{prefix}scale={w}:{h}:flags=area:out_range=full,"
                 "format=yuv444p,signalstats,metadata=print:file=-",
                 "-fps_mode", "passthrough", "-f", "null", "-")
    dark, changes = [], []
    for _, (mean, high, y, u, v) in measurements(
            result.stdout, "lavfi.signalstats.", ("YAVG", "YMAX", "YDIF", "UDIF", "VDIF")):
        dark.append(mean <= 7 and high <= 24)
        changes.append(max(y, u, v))
    return [w, h], dark, changes


def cadence_groups(holds):
    """Find regular repeats without losing a separate stall in the same crop."""
    i = 0
    while i < len(holds):
        j = i + 1
        start, end = holds[i]
        period = holds[j][0] - start if j < len(holds) else 0
        while (j < len(holds) and holds[j][0] - holds[j - 1][0] == period
               and holds[j][1] - holds[j][0] == end - start):
            j += 1
        if j - i >= 4:
            yield holds[i:j], period
            i = j
        else:
            yield holds[i:i + 1], None
            i += 1


def region_analysis(path, run, audit, box):
    """Check a declared active region independently of moving background layers."""
    name, first, end = box["id"], box["start"], box["end"]
    x, y, w, h = (box[key] for key in ("x", "y", "w", "h"))
    prefix = f"trim=start_frame={first}:end_frame={end},crop={w}:{h}:{x}:{y}:exact=1,"
    size, _, deltas = picture_stats(path, run, w, h, prefix)
    require(len(deltas) == end - first, f"Missing measurements for region {name}")

    # Motion can be sparse and compression adds noise to a static UI. Compare
    # with strong changes in this crop, capped below one 8-bit code value.
    strong = sorted(deltas[1:])[math.ceil(.9 * (len(deltas) - 1)) - 1]
    threshold = max(.025, min(.75, .2 * strong))
    allowance = box["max_hold_frames"]
    exceptions = audit.qc.get("holds", []) + audit.qc.get("dark", [])
    found, eased = [], []
    for i, j in runs(d <= threshold for d in deltas[1:]):
        # A UI drag often moves a fraction of a pixel at either end. Keep a
        # nonzero single pair as evidence of easing if motion ramps up inward.
        # Never exempt exact repeats, longer stalls or interior pairs this way.
        if j == i + 1 and (i == 0 or j == len(deltas) - 1) and len(deltas) >= 4:
            edge, near, inner = deltas[1:4] if i == 0 else deltas[-3:][::-1]
            if .025 < edge <= threshold < near < inner:
                eased.append([first + i, first + j + 1])
                continue
        for a, b in undeclared(first + i, first + j + 1, exceptions):
            if b - a > allowance:
                found.append([a, b])

    # Report regular cadence once, retaining each observed range as evidence.
    # A periodic repeat is a symptom. It does not reveal the source fps.
    periods = set()
    for group, period in cadence_groups(found):
        if period:
            periods.add(period)
            audit.add("region_cadence", group[0][0], group[-1][1],
                      f"{name} holds every {period} frames ({len(group)} times). Check cadence",
                      subjects=(name,))
        else:
            a, b = group[0]
            audit.add("region_hold", a, b,
                      f"{name} barely changes for {b-a} frames (allowed {allowance})",
                      "minor" if b - a == 2 else "major", (name,))
    return dict(id=name, rect=[x, y, w, h], start=first, end=end,
                max_hold_frames=allowance, proxy_size=size, holds=found, eased_pairs=eased,
                p90_delta_8bit=round(strong, 5), threshold_8bit=round(threshold, 5),
                repeat_period_frames=next(iter(periods)) if len(periods) == 1 else None)


def box_differences(audit, frame, boxes, errors, mean):
    """Weight cell differences by overlap with a supplied box, without reading text."""
    w, h = audit.grid
    sx, sy = w / audit.plan["width"], h / audit.plan["height"]
    for box in boxes:
        left, top = box["x"] * sx, box["y"] * sy
        right, bottom = left + box["w"] * sx, top + box["h"] * sy
        area = weighted = changed = 0
        for y in range(max(0, math.floor(top)), min(h, math.ceil(bottom))):
            for x in range(max(0, math.floor(left)), min(w, math.ceil(right))):
                weight = (min(x + 1, right) - max(x, left)) * (min(y + 1, bottom) - max(y, top))
                i = (y * w + x) * 3
                error = sum(errors[i:i + 3]) / 3
                area += weight
                weighted += weight * error
                if weight > .1 and error > 16:
                    changed += 1
        if changed >= 2 and weighted / area >= max(16, 3 * mean):
            yield dict(frame=frame, id=box["id"], cells_over_16=changed,
                       mae_8bit=round(weighted / area, 3))


def reference_analysis(path, run, audit):
    """Compare sampled source cells with decoded RGB. No visual or semantic verdict."""
    if not audit.references:
        return None
    w, h = audit.grid
    size = w * h * 3
    raw = run("ffmpeg", "-nostdin", "-v", "error", "-xerror", *movie_input(path), "-map", "0:v:0",
              "-vf", f"scale={w}:{h}:flags=area+full_chroma_int,format=rgb24",
              "-fps_mode", "passthrough", "-f", "rawvideo", "pipe:1", binary=True).stdout
    require(len(raw) == audit.total * size, "Unexpected grid comparison frame count")
    means, outliers, local = {}, [], []
    anchors, by_shot = defaultdict(list), defaultdict(list)
    for frame, (reference, boxes) in audit.references.items():
        # Look one frame beyond the search radius. A monotone improvement at
        # the edge could be a much larger offset, so avoid reporting it as ±4.
        scores = []
        for other in range(max(0, frame - 5), min(audit.total, frame + 6)):
            actual = raw[other * size:(other + 1) * size]
            errors = [abs(a - b) for a, b in zip(reference, actual)]
            mean = sum(errors) / size
            scores.append((mean, other - frame))
            if other == frame:
                means[frame] = mean
                fraction = sum(e > 32 for e in errors) / size
                if mean >= 10 or fraction >= .025:
                    item = dict(frame=frame, mae_8bit=round(mean, 3),
                                fraction_over_32=round(fraction, 5))
                    outliers.append(item)
                    by_shot[audit.shot(frame)].append(item)
                else:
                    local.extend(box_differences(audit, frame, boxes, errors, mean))
        scores.sort()
        best, delta = scores[0]
        if (0 < abs(delta) < 5 and best <= 4 and means[frame] - best >= max(1, .3 * best)
                and scores[1][0] - best >= .15):
            anchors[delta].append(frame)

    # One prompt per shot, preserving every outlier in the machine report.
    for group in by_shot.values():
        worst = max(group, key=lambda item: item["mae_8bit"])
        frame = worst["frame"]
        tone_only = all(item["fraction_over_32"] < .025 for item in group)
        audit.add("source_tone" if tone_only else "source_mismatch", frame, frame + 1,
                  f"{len(group)} source grid(s) differ in this shot. Check edit, timing and color",
                  "minor" if tone_only else "major")

    offset, support = None, []
    if anchors:
        shift = max(anchors, key=lambda d: len(anchors[d]))
        votes = anchors[shift]
        if (len(votes) >= 3 and votes[-1] - votes[0] >= 5
                and len(votes) >= .7 * sum(map(len, anchors.values()))):
            offset, support = shift, votes
            audit.add("source_shift", votes[0], votes[0] + 1,
                      f"{len(votes)} source grids match better at master offset {shift:+d} frames")

    # Isolated differences may come from a moving edge. Surface a local warning
    # only for repeated evidence without a stronger edit-wide timing signal.
    if offset is None:
        by_box = defaultdict(list)
        for item in local:
            by_box[audit.shot(item["frame"]), item["id"]].append(item)
        for (_, name), group in by_box.items():
            if group[-1]["frame"] - group[0]["frame"] >= 5:
                worst = max(group, key=lambda item: item["mae_8bit"])
                frame = worst["frame"]
                audit.add("source_box", frame, frame + 1,
                          f"Grid near {name} differs on {len(group)} samples. Check layer visibility",
                          subjects=(name,))
    return dict(grid=audit.grid, frames=len(means), max_mae_8bit=round(max(means.values()), 3),
                median_mae_8bit=round(median(means.values()), 3), worst_frame=max(means, key=means.get),
                outliers=outliers, box_outliers=local, offset_frames=offset, offset_support=support)


def video_analysis(path, run, audit):
    size, dark, changes = picture_stats(path, run, audit.plan["width"], audit.plan["height"])
    require(len(changes) == audit.total, "Frame analysis count differs from the decoded master")

    black = [list(span) for span in runs(dark)]
    for start, end in black:
        for a, b in undeclared(start, end, audit.qc.get("dark", [])):
            audit.add("near_black", a, b, "Check for an unintended black frame or fade")

    # The first stationary pair at i includes frame i - 1. Do not count the
    # synthetic zero difference FFmpeg returns on the first frame.
    stationary = (i > 0 and not dark[i] and not dark[i - 1] and delta <= .025
                  for i, delta in enumerate(changes))
    minimum = max(2, math.ceil(.75 * audit.rate))
    holds = []
    for start, end in runs(stationary):
        if end - start + 1 >= minimum:
            holds.append([start - 1, end])
            for a, b in undeclared(start - 1, end, audit.qc.get("holds", [])):
                if b - a >= minimum:
                    audit.add("freeze", a, b, "Little change for at least 0.75 s. Check the hold")
        elif (start > 1 and end < audit.total and min(changes[start - 1], changes[end]) >= .5
              and max(changes[start:end]) == 0):
            for a, b in undeclared(start, end, audit.qc.get("holds", [])):
                audit.add("repeat", a, b, "Identical previews between moving frames", "minor")

    cuts = set(audit.ends[:-1])
    large = []
    for i, delta in enumerate(changes):
        if i and delta >= 32:
            large.append(i)
            if i not in cuts and not (dark[i] or dark[i - 1]):
                audit.add("abrupt_change", i, i + 1, "Large interframe change away from a cut")
    return dict(frames=len(changes), proxy_size=size, near_black_ranges=black,
                stationary_ranges=holds, identical_pairs=changes[1:].count(0),
                large_change_frames=large,
                reference=reference_analysis(path, run, audit),
                regions=[region_analysis(path, run, audit, b) for b in audit.qc.get("regions", [])],
                cuts=[dict(frame=i, mean_delta_8bit=round(changes[i], 4)) for i in sorted(cuts)])


def cue_matches(audit, windows):
    """Find nearby energy attacks. A coincident attack cannot identify its source."""
    if not audit.qc.get("cues"):
        return []
    attacks = {}
    levels = [max(row[3], row[2] - 6) for row in windows]
    rms = [max(row[3], -100) for row in windows]
    # Adjacent-sample differences reveal a bright click over a lower-pitched bed.
    edges = [20 * math.log10(row[4]) if row[4] > 0 else -math.inf for row in windows]
    for i, (time, *_) in enumerate(windows):
        if levels[i] < -50:
            continue
        start = max(0, i - 6)
        features = []
        if levels[i] >= max(levels[start:i], default=-100) + 4:
            features.append("burst")
        if edges[i] >= -55 and edges[i] >= max(edges[start:i], default=-100) + 7:
            features.append("bright")
        if i >= 6 and i + 2 < len(rms):
            before, after = median(rms[start:i]), median(rms[i:i + 3])
            if rms[i] >= max(before + 3, rms[i - 1] + 2) and after >= before + 4.5:
                features.append("sustained")
        if features and (not attacks or time - next(reversed(attacks)) >= .05):
            attacks[time] = features

    matches = []
    for cue in audit.qc.get("cues", []):
        frame, tolerance = cue["frame"], cue.get("tolerance", 2)
        target = float(frame / audit.rate)
        near = min(attacks, key=lambda t: abs(t - target), default=None)
        delta = None
        status = "none"
        if near is not None and abs(near - target) <= max(.5, (tolerance + .5) / audit.rate):
            delta = round(near * audit.rate) - frame
            status = "nearby" if abs(delta) <= tolerance else "outside"
        if status != "nearby":
            reason = "no clear attack" if delta is None else f"nearest attack {delta:+d} frames away"
            audit.add("cue_" + status, frame, frame + 1, f"{cue['id']} has {reason}", "minor", (cue["id"],))
        matches.append(dict(id=cue["id"], frame=frame, tolerance=tolerance, status=status,
                            detected_seconds=None if delta is None else round(near, 6),
                            delta_frames=delta, features=[] if delta is None else attacks[near]))
    return matches


def summary(stderr, pattern):
    match = re.search(pattern, stderr, re.MULTILINE)
    require(match, "Missing FFmpeg ebur128 summary. Check filter and true peak support")
    value = float(match[1])
    return round(value, 3) if math.isfinite(value) else None


def audio_analysis(path, run, audit, video_start, track):
    """Use original stream timestamps to retain edit-list and mux offsets."""
    sample_rate = int(track["sample_rate"])
    block = max(1, round(sample_rate / 100))
    result = run("ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-xerror", "-copyts",
                 *movie_input(path), "-map", "0:a:0", "-af",
                 f"aformat=sample_fmts=fltp,asetnsamples=n={block}:p=0,asettb=expr=1/{sample_rate},"
                 "astats=metadata=1:reset=1:measure_perchannel=none:"
                 "measure_overall=RMS_level+Peak_level+RMS_difference+Number_of_samples,"
                 "ametadata=print:file=-,ebur128=framelog=verbose:peak=true",
                 "-f", "null", "-")
    windows = []
    fields = ("Number_of_samples", "Peak_level", "RMS_level", "RMS_difference")
    for pts, (samples, peak, rms, diff) in measurements(result.stdout, "lavfi.astats.Overall.", fields):
        start = pts / sample_rate - video_start
        windows.append((start, start + samples / sample_rate, peak, rms, diff))
    require(windows, "No decoded windows on the first audio track")
    loudness = summary(result.stderr, r"^\s*I:\s+(\S+) LUFS")
    true_peak = summary(result.stderr, r"^\s*Peak:\s+(\S+) dB(?:FS|TP)")
    peak = max(row[2] for row in windows)
    duration = float(audit.total / audit.rate)
    offset, tail = windows[0][0], windows[-1][1] - duration
    if not math.isfinite(peak) or windows[-1][1] - offset < .4:
        loudness = None

    def frame_span(start, end):
        a = math.floor(start * audit.rate + 1e-6)
        b = math.ceil(end * audit.rate - 1e-6)
        return max(0, min(a, audit.total - 1)), min(audit.total, max(1, b))

    tolerance = max(.05, float(1 / audit.rate))
    if abs(offset) > tolerance:
        audit.add("audio_start", *frame_span(0, max(0, offset)),
                  f"First audio PTS is {offset:+.3f} s from video start")
    if abs(tail) > tolerance:
        audit.add("audio_end", *frame_span(duration + min(0, tail), duration),
                  f"Decoded audio ends {tail:+.3f} s from video end")
    for prev, current in zip(windows, windows[1:]):
        gap = current[0] - prev[1]
        if abs(gap) > tolerance:
            a, b = frame_span(*sorted((prev[1], current[0])))
            audit.add("audio_gap", a, b, f"Audio timestamps jump by {gap:+.3f} s")

    silent = []
    for first, end in runs(row[3] <= -60 for row in windows):
        start_time, end_time = windows[first][0], windows[end - 1][1]
        if end_time - start_time >= .5 - 1e-6:
            span = frame_span(start_time, end_time)
            silent.append(list(span))
            for a, b in undeclared(*span, audit.qc.get("silence", [])):
                if b - a >= audit.rate / 2:
                    audit.add("silence", a, b, "At least 0.5 s at or below -60 dBFS RMS")
    for first, end in runs(row[2] >= -.05 for row in windows):
        a, b = frame_span(windows[first][0], windows[end - 1][1])
        audit.add("full_scale", a, b, "Decoded samples approach full scale. Listen for clipping")

    # These are whole-track readings. The peak need not coincide with a sample peak.
    limit = audit.qc.get("max_true_peak_dbtp")
    if true_peak is not None and (true_peak >= 0 or (limit is not None and true_peak > limit)):
        audit.add("true_peak", 0, audit.total, f"Check headroom at {true_peak:g} dBTP")
    target = audit.qc.get("loudness_lufs")
    if target and loudness is None:
        audit.add("loudness_unavailable", 0, audit.total, "No integrated loudness reading", "minor")
    elif target and not target[0] <= loudness <= target[1]:
        audit.add("loudness", 0, audit.total, f"Integrated loudness outside {target} LUFS", "minor")

    return dict(start_offset_seconds=round(offset, 6), end_offset_seconds=round(tail, 6),
                integrated_lufs=loudness, true_peak_dbtp=true_peak,
                peak_dbfs=round(peak, 3) if math.isfinite(peak) else None,
                silence_ranges=silent, cues=cue_matches(audit, windows))

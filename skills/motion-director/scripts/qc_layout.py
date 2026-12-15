"""Frame-relative findings, optional plan rules and renderer-supplied geometry."""
from base64 import b64decode
from bisect import bisect_left, bisect_right
from itertools import accumulate, combinations
from math import isfinite
from operator import itemgetter

from qc_strokes import parse_pairs


def require(condition, message):
    if not condition:
        raise ValueError(message)


def number(value):
    return type(value) in (int, float) and isfinite(value)


def valid_id(value):
    return isinstance(value, str) and value.strip()


def validate_qc(plan, total):
    """Validate only the optional qc section, leaving project fields alone."""
    qc = plan.get("qc", {})
    require(isinstance(qc, dict), "qc must be an object")
    safe = qc.get("safe", [0.05] * 4)
    require(isinstance(safe, list) and len(safe) == 4
            and all(number(v) and v >= 0 for v in safe)
            and safe[0] + safe[2] < 1 and safe[1] + safe[3] < 1,
            "qc.safe must leave space inside [left, top, right, bottom] margins")
    size = qc.get("min_text_px", 0)
    require(number(size) and size >= 0, "qc.min_text_px must be nonnegative")
    if "loudness_lufs" in qc:
        limits = qc["loudness_lufs"]
        require(isinstance(limits, list) and len(limits) == 2 and all(map(number, limits))
                and limits[0] <= limits[1], "qc.loudness_lufs must be [lower, upper]")
    if "max_true_peak_dbtp" in qc:
        require(number(qc["max_true_peak_dbtp"]), "qc.max_true_peak_dbtp must be finite")
    for key in ("holds", "dark", "silence"):
        ranges = qc.get(key, [])
        require(isinstance(ranges, list), f"qc.{key} must be a list of frame ranges")
        for span in ranges:
            require(isinstance(span, list) and len(span) == 2
                    and all(type(n) is int for n in span) and 0 <= span[0] < span[1] <= total,
                    f"Expected [start, exclusive end] within the edit in qc.{key}")
    reads = qc.get("reads", [])
    require(isinstance(reads, list), "qc.reads must be a list")
    strokes = qc.get("strokes", False)
    require(type(strokes) is bool or strokes == "all", 'qc.strokes must be true, false or "all"')
    if strokes:
        require(reads, "Enable qc.strokes with one or more qc.reads windows")
        require(max(plan["width"], plan["height"]) <= 65536, "Stroke coordinates require 16-bit pixels")
    windows = {}
    for rule in reads:
        require(isinstance(rule, dict) and valid_id(rule.get("id"))
                and isinstance(rule.get("text"), str) and rule["text"].strip(),
                "Give each qc.reads entry a nonempty id and text")
        start, end = rule.get("start"), rule.get("end")
        require(type(start) is int and type(end) is int and 0 <= start < end <= total,
                f"Invalid qc.reads frame window for {rule['id']}")
        windows.setdefault(rule["id"], []).append((start, end))
    for name, ranges in windows.items():
        previous = 0
        for start, end in sorted(ranges):
            require(start >= previous, f"Overlapping qc.reads windows for {name}")
            previous = end
    cues = qc.get("cues", [])
    require(isinstance(cues, list), "qc.cues must be a list")
    require(not cues or plan["audio"] != "none", "Audio cues require an audio-enabled plan")
    seen = set()
    for cue in cues:
        require(isinstance(cue, dict) and valid_id(cue.get("id")) and cue["id"] not in seen,
                "Give each audio cue a unique nonempty id")
        seen.add(cue["id"])
        require(type(cue.get("frame")) is int and 0 <= cue["frame"] < total,
                f"Audio cue {cue['id']} outside the edit")
        tolerance = cue.get("tolerance", 2)
        require(type(tolerance) is int and tolerance >= 0, "Cue tolerance is in whole frames")
    regions = qc.get("regions", [])
    require(isinstance(regions, list), "qc.regions must be a list")
    seen = set()
    for box in regions:
        require(isinstance(box, dict) and valid_id(box.get("id")) and box["id"] not in seen,
                "Give each region a unique nonempty id")
        seen.add(box["id"])
        require(all(type(box.get(k)) is int
                    for k in ("x", "y", "w", "h", "start", "end", "max_hold_frames")),
                f"Use integer pixel coordinates and frame counts for region {box['id']}")
        for axis, length, edge in (("x", "w", "width"), ("y", "h", "height")):
            require(box[axis] >= 0 and box[length] >= 2
                    and box[axis] + box[length] <= plan[edge],
                    f"Region {box['id']} must fit the canvas and be at least 2 px on each axis")
        require(0 <= box["start"] < box["end"] <= total
                and 1 <= box["max_hold_frames"] < box["end"] - box["start"],
                f"Invalid active range or hold allowance for region {box['id']}")


class Audit:
    """Collect review candidates on the plan clock, beginning at video frame zero."""

    def __init__(self, plan, rate):
        self.plan = plan
        self.rate = rate
        self.qc = plan.get("qc", {})
        self.ends = list(accumulate(shot["frames"] for shot in plan["shots"]))
        self.total = self.ends[-1]
        self.warnings = []
        self.grid = None
        self.captions = None
        self.references = {}
        self.strokes = {}
        self._last = {}

    def shot(self, frame):
        return self.plan["shots"][bisect_right(self.ends, frame)]["id"]

    def add(self, code, frame, end, message, severity="major", subjects=()):
        # Merge overlapping 10 ms audio windows and adjacent observations.
        # Sparse reports must never imply coverage of unobserved frames.
        require(0 <= frame < end <= self.total, f"Invalid {code} warning range")
        shot = self.shot(frame)
        key = (code, severity, shot, subjects, message)
        item = self._last.get(key)
        if item is None or not item["frame"] <= frame <= item["end_frame"]:
            item = dict(code=code, severity=severity, frame=frame, shot=shot,
                        seconds=round(float(frame / self.rate), 6), message=message)
            if subjects:
                item["subjects"] = list(subjects)
            self._last[key] = item
            self.warnings.append(item)
        else:
            end = max(end, item["end_frame"])
        item.update(end_frame=end, end_seconds=round(float(end / self.rate), 6))
        return item


def check_ink(audit, frame, name, ink):
    """Review a renderer's sampled stroke counts independently of the registered string."""
    require(isinstance(ink, dict) and all(type(ink.get(k)) is int for k in ("pixels", "faint", "weak"))
            and 0 <= ink["faint"] <= ink["weak"] <= ink["pixels"],
            f"Invalid ink counts for {name} at frame {frame}. Use integers 0 ≤ faint ≤ weak ≤ pixels")
    pixels = ink["pixels"]
    if not pixels:
        code, severity = "ink_unknown", "minor"
        message = "has no measurable core stroke pixels. Inspect the source frame manually."
    elif 4 * ink["faint"] >= pixels:
        code, severity = "ink_obscured", "major"
        message = "has at least 25% very faint core pixels. Check for obstruction or low contrast."
    elif 2 * ink["weak"] >= pixels:
        code, severity = "ink_contrast", "minor"
        message = "has at least 50% weak core pixels. Check for obstruction or low contrast."
    else:
        return True
    issue = audit.add(code, frame, frame + 1, f"{name} {message}", severity, (name,))
    issue.setdefault("first_ink", dict(pixels=pixels, faint=ink["faint"], weak=ink["weak"]))
    return pixels > 0


def check_boxes(audit, frame, boxes, bounds, minimum):
    seen, solid = set(), []
    measured = unknown = 0
    width, height = audit.plan["width"], audit.plan["height"]
    left, top, right, bottom = bounds
    for box in boxes:
        require(isinstance(box, dict) and valid_id(box.get("id")) and box["id"] not in seen,
                f"Give each box a unique id at frame {frame}")
        name = box["id"]
        seen.add(name)
        require(all(number(box.get(k)) for k in ("x", "y", "w", "h"))
                and box["w"] > 0 and box["h"] > 0,
                f"Invalid rectangle for {name} at frame {frame}")
        require("size" not in box or (number(box["size"]) and box["size"] > 0),
                f"Invalid size for {name} at frame {frame}")
        require(all(type(box.get(k, False)) is bool for k in ("safe", "allow_overlap", "clipped")),
                f"Use boolean box flags for {name} at frame {frame}")
        if "ink" in box:
            if check_ink(audit, frame, name, box["ink"]):
                measured += 1
            else:
                unknown += 1
        x, y = box["x"], box["y"]
        r, b = x + box["w"], y + box["h"]
        if not box.get("allow_overlap", False):
            solid.append((name, x, y, r, b))
        if box.get("clipped") or x < 0 or y < 0 or r > width or b > height:
            audit.add("clipped", frame, frame + 1,
                      f"{name} is marked clipped or extends beyond the canvas", subjects=(name,))
        elif box.get("safe", True) and (x < left or y < top or r > right or b > bottom):
            audit.add("unsafe", frame, frame + 1,
                      f"{name} crosses a safe margin", "minor", (name,))
        if "size" in box and box["size"] < minimum:
            audit.add("small_text", frame, frame + 1,
                      f"{name} is below {minimum:g} px", "minor", (name,))

    for a, b in combinations(solid, 2):
        if (min(a[3], b[3]) - max(a[1], b[1]) > 1
                and min(a[4], b[4]) - max(a[2], b[2]) > 1):
            one, two = sorted((a[0], b[0]))
            audit.add("overlap", frame, frame + 1, f"{one} and {two} boxes intersect",
                      subjects=(one, two))
    return measured, unknown


def text_difference(expected, actual):
    """Name the first divergent code point, including invisible spaces and unequal lengths."""
    offset = next((i for i, (a, b) in enumerate(zip(expected, actual)) if a != b),
                  min(len(expected), len(actual)))

    def point(text):
        return f"U+{ord(text[offset]):04X}" if offset < len(text) else "end of text"

    return f"character {offset + 1} ({point(expected)} → {point(actual)})"


def check_reads(audit, records=()):
    """Compare exact strings only on recorded frames. Keep gaps distinct from missing boxes."""
    results = []
    for rule in audit.qc.get("reads", []):
        name, expected = rule["id"], rule["text"]
        start, end = rule["start"], rule["end"]
        # Seek into sparse layouts without expanding a potentially long edit into frame numbers.
        first = bisect_left(records, start, key=itemgetter("frame"))
        stop = bisect_left(records, end, lo=first, key=itemgetter("frame"))
        cursor, missing, mismatched = start, 0, 0
        gaps, faults = [], []
        for index in range(first, stop):
            row = records[index]
            frame = row["frame"]
            if cursor < frame:
                gaps.append([cursor, frame])
            cursor = frame + 1
            target = next((b for b in row["boxes"] if b["id"] == name), {})
            if audit.qc.get("strokes") and "pairs" in target.get("ink", {}):
                audit.strokes.setdefault(frame, {})[name] = parse_pairs(target, frame, audit.plan)
            value = target.get("text")
            if value == expected:
                continue
            if not isinstance(value, str) or not value.strip():
                code = "read_missing"
                missing += 1
            else:
                code = "read_mismatch"
                mismatched += 1
            # A changing counter can disagree on every frame of a single uninterrupted run.
            if faults and faults[-1][0] == code and faults[-1][2] == frame:
                faults[-1][2] = cursor
            else:
                faults.append([code, frame, cursor, value])
        if cursor < end:
            gaps.append([cursor, end])
        for code, first_bad, limit, value in faults:
            if code == "read_missing":
                message = f"{name} has no registered text at F{first_bad}. Expected {expected!r}."
            else:
                message = (f"{name} differs at {text_difference(expected, value)}. "
                           f"Expected {expected!r}, found {value!r} at F{first_bad}.")
            issue = audit.add(code, first_bad, limit, message, subjects=(name,))
            issue.update(expected=expected, first_text=value if isinstance(value, str) else None)
        checked = stop - first
        status = "unchecked" if not checked else "partial" if gaps else "matched"
        results.append(dict(id=name, text=expected, start=start, end=end,
                            status="failed" if faults else status, checked=checked,
                            matched=checked - missing - mismatched, missing=missing,
                            mismatched=mismatched, unchecked=gaps))
    return results


def font_coverage(audit, records):
    """Summarize the Unicode mappings consulted by Stage.measure in each observed frame."""
    faces=audit.plan.get("fonts",[])
    require(isinstance(faces,list) and all(isinstance(face,dict) and valid_id(face.get("id"))
                                          for face in faces),"Use named local font entries")
    summary={face["id"]:dict(measured_frames=0,missing=set()) for face in faces}
    require(len(summary)==len(faces),"Use distinct font IDs")
    for record in records:
        n=record["frame"]
        if "fonts" not in record:
            audit.add("font_coverage",n,n+1,"No font coverage data. Regenerate the layout.","minor")
            continue
        rows=record["fonts"]
        require(isinstance(rows,list),f"Expected a font list at frame {n}")
        seen=set()
        for item in rows:
            require(isinstance(item,dict) and valid_id(item.get("id")) and item["id"] in summary
                    and item["id"] not in seen,f"Unknown or repeated font at frame {n}")
            name=item["id"]
            seen.add(name)
            stats=summary[name]
            missing=item.get("missing")
            require(type(item.get("points")) is int and isinstance(missing,list)
                    and all(type(k) is int and 0<=k<=0x10ffff for k in missing)
                    and len(set(missing))==len(missing)<=item["points"]<=0x110000,
                    f"Invalid font observations for {name} at frame {n}")
            if item["points"]:
                stats["measured_frames"]+=1
            if missing:
                stats["missing"].update(missing)
                codes=" ".join(f"U+{k:04X}" for k in sorted(missing)[:6])
                audit.add("font_fallback",n,n+1,
                          f"{name} has no mapping for {codes}. Check the fallback glyphs.",subjects=(name,))
    return {k:dict(v,missing=sorted(v["missing"])) for k,v in summary.items()}


def check_layout(layout, audit):
    """Review supplied boxes in export pixels. No OCR or pixel visibility claim."""
    width, height = audit.plan["width"], audit.plan["height"]
    require(isinstance(layout, dict) and type(layout.get("width")) is int
            and type(layout.get("height")) is int
            and (layout["width"], layout["height"]) == (width, height),
            "Layout must use the plan's width and height in export pixels")
    records = layout.get("frames")
    require(isinstance(records, list) and records, "Provide at least one layout frame")
    if "grid" in layout:
        grid = layout["grid"]
        require(isinstance(grid, list) and len(grid) == 2
                and all(type(n) is int and 2 <= n <= 64 for n in grid)
                and grid[0] <= width and grid[1] <= height,
                "Layout grid must be [columns, rows] within the canvas, 2 to 64 each")
        audit.grid = grid
    safe = audit.qc.get("safe", [0.05] * 4)
    bounds = (width * safe[0], height * safe[1], width * (1 - safe[2]), height * (1 - safe[3]))
    minimum = audit.qc.get("min_text_px", min(width, height) / 45)
    last, count, sizes, identified = -1, 0, 0, 0
    measured = unknown = 0
    shots = {shot["id"]: 0 for shot in audit.plan["shots"]}
    for record in records:
        require(isinstance(record, dict) and type(record.get("frame")) is int
                and last < record["frame"] < audit.total and isinstance(record.get("boxes"), list),
                "Provide ordered unique layout frames with boxes inside the edit")
        last = record["frame"]
        if "rgb" in record:
            encoded = record["rgb"]
            require(audit.grid and isinstance(encoded, str)
                    and len(encoded) == 4 * audit.grid[0] * audit.grid[1],
                    f"Expected a base64 RGB grid at frame {last}")
            raw = b64decode(encoded, validate=True)
            require(len(raw) == 3 * audit.grid[0] * audit.grid[1],
                    f"Incomplete RGB grid at frame {last}")
            audit.references[last] = (raw, record["boxes"])
        expected = audit.shot(last)
        shots[expected] += 1
        if "shot" in record:
            require(valid_id(record["shot"]), f"Invalid shot id at frame {last}")
            identified += 1
            if record["shot"] != expected:
                audit.add("shot_mismatch", last, last + 1,
                          f"Layout reports {record['shot']}, expected {expected}")
        boxes = record["boxes"]
        samples, skipped = check_boxes(audit, last, boxes, bounds, minimum)
        measured += samples
        unknown += skipped
        count += len(boxes)
        sizes += sum("size" in box for box in boxes)
    require(not audit.grid or audit.references, "A declared grid needs at least one rgb sample")
    coverage = dict(frames=len(records), total_frames=audit.total, boxes=count,
                    sized_boxes=sizes, identified_frames=identified, shot_samples=shots,
                    safe=safe, min_text_px=minimum, reference_frames=len(audit.references))
    if measured or unknown:
        coverage.update(ink_boxes=measured, ink_unknown_boxes=unknown)
    if "caption_track" in layout:
        from qc_captions import check_track
        coverage["captions"] = check_track(layout["caption_track"], records, audit)
        audit.warnings.sort(key=itemgetter("frame"))
    if audit.plan.get("fonts"):
        coverage["fonts"]=font_coverage(audit,records)
    if audit.qc.get("reads"):
        coverage["reads"] = check_reads(audit, records)
        audit.warnings.sort(key=itemgetter("frame"))
    if audit.qc.get("strokes"):
        coverage["stroke_reference_boxes"] = sum(len(items) for items in audit.strokes.values())
        coverage["stroke_reference_frames"] = len(audit.strokes)
    return coverage

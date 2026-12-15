"""Frame-relative findings, optional plan rules and renderer-supplied geometry."""
from base64 import b64decode
from bisect import bisect_right
from itertools import accumulate, combinations
from math import isfinite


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
        self.references = {}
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


def check_boxes(audit, frame, boxes, bounds, minimum):
    seen, solid = set(), []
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
        check_boxes(audit, last, boxes, bounds, minimum)
        count += len(boxes)
        sizes += sum("size" in box for box in boxes)
    require(not audit.grid or audit.references, "A declared grid needs at least one rgb sample")
    return dict(frames=len(records), total_frames=audit.total, boxes=count,
                sized_boxes=sizes, identified_frames=identified, shot_samples=shots,
                safe=safe, min_text_px=minimum, reference_frames=len(audit.references))

"""Compare selected source stroke/background pairs to the same pixels in a CFR master."""
from base64 import b64decode
from math import ceil, sqrt
from statistics import median
from struct import Struct
from subprocess import PIPE, Popen
from tempfile import TemporaryFile

from qc_input import movie_input


PAIR = Struct("<HHbbBB")
MINIMUM = 3


def parse_pairs(box, frame, plan):
    """Inline bytes only. All coordinates are in export pixels and inside the named box."""
    message = f"Invalid ink.pairs for {box['id']} at frame {frame}"
    text = box["ink"]["pairs"]
    if not isinstance(text, str) or len(text) > 2048:
        raise ValueError(message)
    try:
        raw = b64decode(text, validate=True)
    except ValueError as exc:
        raise ValueError(message) from exc
    if len(raw) % PAIR.size or len(raw) // PAIR.size > box["ink"]["pixels"]:
        raise ValueError(message)
    width, height = plan["width"], plan["height"]

    def inside(x, y):
        return (0 <= x < width and 0 <= y < height and -1 < x - box["x"] < box["w"]
                and -1 < y - box["y"] < box["h"])

    seen = set()
    for x, y, dx, dy, ink, paper in PAIR.iter_unpack(raw):
        if (not inside(x, y) or not inside(x + dx, y + dy) or (x, y) in seen
                or not 2 <= max(abs(dx), abs(dy)) <= 32 or abs(ink - paper) < 64):
            raise ValueError(message)
        seen.add((x, y))
    # Bound a neighbourhood to about three source cells in either direction.
    area = min(width, box["w"]) * min(height, box["h"])
    return raw, max(12, min(80, ceil(3 * sqrt(area / 160))))


def usable(raw, radius):
    """A few isolated points can never meet the local support threshold."""
    if len(raw) < MINIMUM * PAIR.size:
        return False
    points = [pair[:2] for pair in PAIR.iter_unpack(raw)]
    for x, y in points:
        count = 0
        for a, b in points:
            if (x-a)**2 + (y-b)**2 <= radius*radius:
                count += 1
                if count == MINIMUM:
                    return True
    return False


def planes(path, width, height, total, frames, selection):
    """Stream native-size grey frames. Keep only the current frame in memory."""
    args = ["ffmpeg", "-nostdin", "-v", "error", "-xerror", *movie_input(path), "-map", "0:v:0"]
    # Avoid unbounded filter strings for very long or dense sample lists.
    if len(frames) < total and len(frames) <= 2000:
        args += ["-vf", selection(frames)]
        order = frames
    else:
        order = range(total)
    args += ["-fps_mode", "passthrough", "-pix_fmt", "gray", "-f", "rawvideo", "pipe:1"]
    with TemporaryFile() as errors, Popen(args, stdout=PIPE, stderr=errors) as process:
        try:
            for number in order:
                pixels = process.stdout.read(width * height)
                if len(pixels) != width * height:
                    errors.seek(0)
                    detail = errors.read(600).decode("utf-8", "replace")
                    raise ValueError(f"Missing stroke comparison frame {number}. {detail}")
                if number in frames:
                    yield number, pixels
            if process.stdout.read(1) or process.wait():
                raise ValueError("Unexpected frame count or decode error during stroke comparison")
        finally:
            if process.poll() is None:
                process.kill()


def compare_box(plane, width, height, raw, radius):
    """Require several nearby pairs to lose contrast together, with one pixel of registration slack."""
    points, lost = [], set()
    for x, y, dx, dy, ink, paper in PAIR.iter_unpack(raw):
        source = abs(ink - paper)
        sign = 1 if ink > paper else -1
        p = y * width + x
        q = p + dy * width + dx
        actual = sign * (plane[p] - plane[q])
        # The source gap is at least 64 levels. A 60% drop therefore loses at least 39 levels.
        if 5 * actual <= 2 * source:
            # Move the whole pair together, never the foreground and background independently.
            for j in (-1, 0, 1):
                if not (0 <= y+j < height and 0 <= y+dy+j < height):
                    continue
                for i in (-1, 0, 1):
                    if 0 <= x+i < width and 0 <= x+dx+i < width:
                        shift = j * width + i
                        actual = max(actual, sign * (plane[p+shift] - plane[q+shift]))
            if 5 * actual <= 2 * source:
                lost.add(len(points))
        points.append((x, y, source, actual))
    if len(lost) < MINIMUM:
        return len(lost), None

    # A covered character may occupy very little of a long label or even a single grid cell.
    best = None
    for index in sorted(lost):
        x, y = points[index][:2]
        distances = sorted(((a-x)**2 + (b-y)**2, i) for i, (a, b, _, _) in enumerate(points))
        nearby = [i for distance, i in distances[:5] if distance <= radius*radius]
        count = sum(i in lost for i in nearby)
        if count < MINIMUM:
            continue
        group = [points[i] for i in nearby]
        retained = median(max(0, v) / u for _, _, u, v in group)
        if best is None or retained < best["retained"]:
            xs, ys, sources, values = zip(*group)
            rect = [min(xs), min(ys), max(xs)-min(xs)+1, max(ys)-min(ys)+1]
            best = dict(rect=rect, lost=count, nearby=len(group), retained=round(retained, 4),
                        source_delta_8bit=median(sources), master_delta_8bit=median(values))
            if not retained:
                break
    return len(lost), best


def ranges(frames):
    spans = []
    for frame in frames:
        if spans and spans[-1][1] == frame:
            spans[-1][1] += 1
        else:
            spans.append([frame, frame+1])
    return spans


def stroke_analysis(path, audit, selection):
    """Report exact sampled coverage. A source text record alone cannot verify the master."""
    full = audit.qc["strokes"] == "all"
    frames = {}
    for frame in sorted(audit.strokes):
        for name, (raw, radius) in audit.strokes[frame].items():
            if usable(raw, radius):
                frames.setdefault(frame, {})[name] = raw, radius
    anchors = set(audit.references)
    for rule in audit.qc["reads"]:
        start, end = rule["start"], rule["end"]
        anchors.update((start, (start + end)//2, end - 1))
    windows = []
    for rule in audit.qc["reads"]:
        name, start, end = rule["id"], rule["start"], rule["end"]
        indices = [n for n in frames if start <= n < end and name in frames[n]]
        spans = ranges(indices)
        if full:
            unchecked, cursor = [], start
            for a, b in spans:
                if a > cursor:
                    unchecked.append([cursor, a])
                cursor = b
            if cursor < end:
                unchecked.append([cursor, end])
        else:
            unchecked = ranges(sorted(f for f in anchors.difference(indices) if start <= f < end))
        windows.append(dict(id=name, start=start, end=end, checked=len(indices),
                            ranges=spans, unchecked=unchecked))
        if unchecked:
            first, stop = unchecked[0]
            audit.add("stroke_coverage", first, stop,
                      f"Missing usable stroke pairs for {name} in [{start}, {end}). First gap shown. "
                      "Rebuild the source layout or inspect these frames manually.", "minor", (name,))

    width, height = audit.plan["width"], audit.plan["height"]
    boxes = pairs = weak = 0
    outliers = []
    if frames:
        for frame, plane in planes(path, width, height, audit.total, frames, selection):
            for name, (raw, radius) in frames[frame].items():
                boxes += 1
                pairs += len(raw) // PAIR.size
                lost, issue = compare_box(plane, width, height, raw, radius)
                weak += lost
                if issue:
                    outliers.append(dict(id=name, frame=frame, **issue))
                    audit.add("stroke_loss", frame, frame+1,
                              f"Local stroke contrast falls in the encoded picture near {name}. "
                              "Check for a missing layer, a shift or heavy compression.", subjects=(name,))
    return dict(mode="all" if full else "sampled", frames=len(frames), boxes=boxes, pairs=pairs,
                lost_pairs=weak, windows=windows, outliers=outliers)

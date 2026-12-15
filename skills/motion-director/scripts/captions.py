"""Prepare editable frame cues and optional UTF-8 sidecars for a local edit."""
import argparse
from bisect import bisect_right
from fractions import Fraction
from html import escape
import json
import math
from pathlib import Path
import re
import sys
import unicodedata

from review import require, timeline


DEFAULTS = dict(mode="both", size=48, position="bottom", maxLines=2, maxCps=18)
ENTITIES = {"&lt;": "<", "&gt;": ">", "&amp;": "&", "&nbsp;": "\u00a0"}
OPENING = "（《【“‘〈「『([{$¥￥"
CLOSING = "，。、：；？！…）》】”’〉」』,.!?:;%％)]}"


def options(spec):
    require(isinstance(spec, dict), "captions must be an object")
    unknown = set(spec) - set(DEFAULTS) - {"file"}
    require(not unknown, f"Unknown captions fields {sorted(unknown)}")
    settings = {**DEFAULTS, **spec}
    require(settings["mode"] in ("sidecar", "burn", "both"), "Use sidecar, burn or both")
    require(settings["position"] in ("top", "bottom"), "Set captions.position to top or bottom")
    for key in ("size", "maxCps", "maxLines"):
        value = settings[key]
        require(type(value) in (int, float) and math.isfinite(value) and value > 0,
                f"Use a positive number for captions.{key}")
    require(type(settings["maxLines"]) is int, "captions.maxLines must be an integer")
    name = settings.pop("file", None)
    require(isinstance(name, str) and name.strip() and not Path(name).is_absolute()
            and ".." not in Path(name).parts, "Use a project-relative captions.file")
    return name, settings


def timestamp(value, vtt, where):
    pattern = (r"(?:(\d{2,}):)?([0-5]\d):([0-5]\d)\.(\d{3})" if vtt else
               r"(\d{2,}):([0-5]\d):([0-5]\d),(\d{3})")
    match = re.fullmatch(pattern, value, re.ASCII)
    require(match, f"{where} has an invalid timestamp {value!r}")
    h, m, s, ms = map(int, match.groups("0"))
    return ((h * 60 + m) * 60 + s) * 1000 + ms


def plain(text, where, vtt=False):
    require(isinstance(text, str) and text.strip(), f"Missing caption text at {where}")
    text = text.replace("\r\n", "\n")
    require(all(c in "\n\t" or unicodedata.category(c) not in ("Cc", "Cs") for c in text),
            f"Control character or invalid Unicode at {where}")
    require("-->" not in text, f"Separate cues with a blank line at {where}")
    if vtt:
        require("<" not in text, f"WebVTT tags and inline timing are unsupported at {where}")

        def decode(match):
            entity = match[0]
            require(entity in ENTITIES, f"Unsupported WebVTT entity {entity} at {where}")
            return ENTITIES[entity]

        text = re.sub(r"&(?:[a-zA-Z]+|#\w+);", decode, text)
    require("-->" not in text and not re.search(r"</?[a-zA-Z][^>\n]*>|<\d\d:|\{\\[^}]*\}", text),
            f"Use plain captions without tags or style overrides at {where}")
    lines = [line.strip().replace("\t", " ") for line in text.split("\n")]
    require(all(lines), f"Empty line inside caption at {where}")
    return "\n".join(lines)


def blocks(text):
    lines = []
    for number, line in enumerate(text.split("\n") + [""], 1):
        if line.strip():
            lines.append(line)
        elif lines:
            yield number - len(lines), lines
            lines = []


def read_timed(text, rate, vtt):
    """Read a strict plain-text subset. Retain exact times until the frame conversion."""
    chunks = blocks(text)
    if vtt:
        number, header = next(chunks, (0, []))
        require(number == 1 and len(header) == 1 and re.fullmatch(r"WEBVTT(?:[ \t].*)?", header[0])
                and "-->" not in header[0],
                "Expected WEBVTT and a blank line. Header metadata is unsupported")
    for number, lines in chunks:
        where = f"line {number}"
        if "-->" not in lines[0]:
            label = lines.pop(0).strip()
            if vtt:
                require(not re.match(r"^(NOTE|STYLE|REGION|X-TIMESTAMP-MAP)\b", label),
                        f"Unsupported WebVTT block {label!r} at {where}")
            else:
                require(label.isdecimal(), f"Expected an SRT number or timing at {where}")
        require(lines, f"Missing timing at {where}")
        parts = lines.pop(0).split()
        require(len(parts) == 3 and parts[1] == "-->",
                f"Expected start --> end at {where}. Cue settings and positioning are unsupported")
        start, end = (timestamp(s, vtt, where) * rate / 1000 for s in (parts[0], parts[2]))
        yield start, end, plain("\n".join(lines), where, vtt), where, None


def read_draft(text, rate):
    """Recompute line breaks and diagnostics from the authored fields."""
    data = json.loads(text)
    require(isinstance(data, dict) and type(data.get("version")) is int and data["version"] == 1
            and isinstance(data.get("cues"), list),
            "Expected a version 1 captions.json draft with cues")
    try:
        fps = Fraction(data["fps"]) if type(data.get("fps")) in (str, int) else None
    except (ValueError, ZeroDivisionError) as exc:
        raise ValueError("Invalid fps in the caption draft") from exc
    require(fps == rate, "Caption draft fps differs from plan fps. Retime the source first")
    for i, cue in enumerate(data["cues"], 1):
        where = f"cue {i}"
        require(isinstance(cue, dict) and all(type(cue.get(k)) is int for k in ("start", "end")),
                f"Use integer frame boundaries for {where}")
        require("position" not in cue or cue["position"] in ("top", "bottom"),
                f"Use top or bottom for the position of {where}")
        yield (Fraction(cue["start"]), Fraction(cue["end"]), plain(cue.get("text"), where),
               where, cue.get("position"))


def clusters(text):
    """Keep combining marks, joined emoji and paired flags together for width estimates."""
    result = []
    for char in text:
        if result and (unicodedata.category(char).startswith("M") or char == "\u200d"
                       or result[-1].endswith("\u200d") or "🏻" <= char <= "🏿"
                       or ("🇦" <= char <= "🇿" and len(result[-1]) == 1 and "🇦" <= result[-1] <= "🇿")):
            result[-1] += char
        else:
            result.append(char)
    return result


def advance(cluster):
    # Approximate em units for portable sidecars. Canvas checks the actual font separately.
    first = cluster[0]
    if first.isspace():
        return .34
    if unicodedata.east_asian_width(first) in "WF" or ord(first) > 0xffff:
        return 1.
    if first in "ilI'.,:;!|":
        return .32
    if first in "mwMW@":
        return .95
    return .72 if first.isupper() else .60


def wrap(text, limit):
    """Honor authored breaks, balance short lines and split a long token only as a fallback."""
    lines, hard, too_wide = [], False, False
    for paragraph in text.split("\n"):
        units = clusters(paragraph)
        sums = [0.]
        for unit in units:
            width = advance(unit)
            too_wide |= width > limit
            sums.append(sums[-1] + width)
        start = 0
        while start < len(units):
            end = max(start + 1, bisect_right(sums, sums[start] + limit + 1e-8) - 1)
            if end < len(units):
                candidates, fallback = [], []
                for k in range(start + 1, end + 1):
                    a, b = units[k - 1], units[k]
                    if a in OPENING or b in CLOSING:
                        continue
                    fallback.append(k)
                    if (a != "\u00a0" and b != "\u00a0"
                            and (a.isspace() or b.isspace() or a in "-/" or max(advance(a), advance(b)) >= 1)):
                        candidates.append(k)
                if not candidates:
                    hard = True
                if fallback:
                    remaining = sums[-1] - sums[start]
                    rows = math.ceil(remaining / limit)
                    goal = sums[start] + remaining / rows

                    def penalty(k):
                        # Prefer a nearby phrase boundary over an exactly even split.
                        pause = units[k-1] in "，。！？、；：,!?;"
                        return sums[-1] - sums[k] > (rows-1)*limit, abs(sums[k] - goal) - 2*pause

                    end = min(candidates or fallback, key=penalty)
            lines.append("".join(units[start:end]).strip())
            start = end
            while start < len(units) and units[start].isspace():
                start += 1
    return lines, hard, too_wide


def nearest(value):
    """Resolve a tie toward the later frame, without floating-point time drift."""
    return math.floor(value + Fraction(1, 2))


def compile_cues(records, plan, rate, total, settings):
    width, height = plan["width"], plan["height"]
    scale = min(width, height) / 1080
    safe = plan.get("qc", {}).get("safe", [.05] * 4)
    size = settings["size"]
    measure = (width * (1 - safe[0] - safe[2]) - 2) / scale / size - .84
    available = (height * (1 - safe[1] - safe[3]) - 2) / scale / size
    minimum = plan.get("qc", {}).get("min_text_px", min(width, height) / 45)
    cues, warnings = [], []
    previous = far_time = far_frame = 0
    for index, (a, b, text, where, position) in enumerate(records, 1):
        require(0 <= a < b and a < total and nearest(b) <= total,
                f"Caption at {where} needs positive duration inside the edit")
        require(a >= previous, f"Put caption starts in time order at {where}")
        previous = a
        start, end = nearest(a), nearest(b)
        narrow = end <= start
        start = min(start, total - 1)
        end = max(start + 1, end)
        lines, hard, wide = wrap(text, max(measure, .0001))
        count = sum(not unit.isspace() for unit in clusters(text))
        cps = float(count * rate / (end - start))
        cue = dict(id=index, start=start, end=end, text=text, lines=lines, cps=round(cps, 2))
        if position:
            cue["position"] = position
        cues.append(cue)

        def warn(code, message, severity="minor"):
            label = f"Cue {index}" if where == f"cue {index}" else f"Cue {index} at {where}"
            warnings.append(dict(code=code, severity=severity, frame=start, end_frame=end,
                                 cue=index, message=f"{label}. {message}"))

        if narrow:
            warn("caption_quantized", "Expanded to one frame after rounding")
        if a < far_time or start < far_frame:
            warn("caption_overlap", "Overlaps an earlier cue. Check both speakers and placement", "major")
        far_time, far_frame = max(far_time, b), max(far_frame, end)
        if cps > settings["maxCps"]:
            warn("caption_fast", f"Estimated {cps:.1f} characters/s exceeds {settings['maxCps']:g}")
        if (end - start) / rate < Fraction(1, 2):
            warn("caption_short", "Visible for less than half a second")
        if hard:
            warn("caption_word", "Forced a break inside a long token. Check the spelling")
        if len(lines) > settings["maxLines"]:
            warn("caption_lines", f"Estimated {len(lines)} lines exceeds the reading target")
        if wide or len(lines) * 1.28 + .48 > available:
            warn("caption_safe", "Estimated caption exceeds the safe area. Inspect the overlay", "major")
        if size * scale < minimum:
            warn("caption_small", f"Estimated type below {minimum:g} export pixels")
    require(cues, "Provide at least one timed caption")
    return cues, warnings


def sidecar(cues, rate, vtt):
    def clock(frame):
        seconds, ms = divmod(nearest(frame * 1000 / rate), 1000)
        minutes, seconds = divmod(seconds, 60)
        hours, minutes = divmod(minutes, 60)
        return f"{hours:02}:{minutes:02}:{seconds:02}{'.' if vtt else ','}{ms:03}"

    blocks = ["WEBVTT"] if vtt else []
    for cue in cues:
        timing = f"{clock(cue['start'])} --> {clock(cue['end'])}"
        text = "\n".join(cue["lines"])
        blocks.append(f"{timing}\n{escape(text, quote=False)}" if vtt else f"{cue['id']}\n{timing}\n{text}")
    return "\n\n".join(blocks) + "\n"


def prepare(plan, source, output):
    """Return serializable drawing data. A project without captions writes nothing."""
    if "captions" not in plan:
        return None
    rate, total, _ = timeline(plan)
    name, settings = options(plan["captions"])
    path = (source / name).resolve()
    require(path.is_relative_to(source.resolve()), "Caption file must stay inside the project")
    kind = path.suffix.lower()
    require(kind in (".srt", ".vtt", ".json"), "Use an SRT, WebVTT or captions.json draft")
    require(path.is_file(), f"Missing caption file {name}")
    text = path.read_text(encoding="utf-8-sig")
    records = read_draft(text, rate) if kind == ".json" else read_timed(text, rate, kind == ".vtt")
    cues, warnings = compile_cues(records, plan, rate, total, settings)
    files = ["captions.json"]
    if settings["mode"] != "burn":
        files.extend(["captions.srt", "captions.vtt"])
    data = dict(version=1, fps=str(rate), frames=total, **settings,
                files=files, cues=cues, warnings=warnings)
    output.mkdir(parents=True, exist_ok=True)
    require(all(not (output / f).exists() and not (output / f).is_symlink() for f in files),
            "Use fresh output paths for captions")
    for filename in files:
        content = (json.dumps(data, ensure_ascii=False, allow_nan=False, indent=2) + "\n"
                   if filename.endswith(".json") else sidecar(cues, rate, filename.endswith(".vtt")))
        with (output / filename).open("x", encoding="utf-8", newline="\n") as stream:
            stream.write(content)
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("--out", type=Path, required=True, help="Fresh directory for caption files")
    args = parser.parse_args()
    try:
        plan = json.loads(args.plan.read_text(encoding="utf-8"))
        require(isinstance(plan, dict) and "captions" in plan, "Set captions.file in the plan")
        require(not args.out.exists() and not args.out.is_symlink(), "Use a fresh output folder")
        data = prepare(plan, args.plan.parent, args.out)
        print(f"{len(data['cues'])} cues, {data['fps']} fps, {len(data['warnings'])} review candidates")
        for warning in data["warnings"]:
            print(f"F{warning['frame']} {warning['code']} — {warning['message']}")
        for filename in data["files"]:
            print(args.out / filename)
    except (OSError, ValueError, TypeError, ZeroDivisionError, OverflowError) as exc:
        print(f"Caption preparation failed: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""Compare a prepared caption track with registered rows on the edit clock."""
import re

from qc_layout import require


ROW = re.compile(r"md-caption-([1-9][0-9]*)-([1-9][0-9]*)")
WARNINGS = {
    "caption_quantized", "caption_overlap", "caption_fast", "caption_short",
    "caption_word", "caption_lines", "caption_safe", "caption_small",
}


def same_copy(text, lines):
    """Allow a line break between glyphs or in place of whitespace."""
    remaining = text
    for line in lines:
        if not isinstance(line, str) or not line.strip() or not remaining.startswith(line):
            return False
        remaining = remaining[len(line):].lstrip()
    return not remaining


def check_track(track, records, audit):
    # Import lazily. captions.py uses review.timeline to prepare the original cues.
    from captions import options

    _, settings = options(audit.plan.get("captions"))
    require(isinstance(track, dict) and type(track.get("version")) is int and track["version"] == 1
            and track.get("fps") == str(audit.rate) and track.get("frames") == audit.total
            and all(track.get(k) == v for k, v in settings.items()),
            "Prepared caption settings or timeline differ from this plan")
    cues = track.get("cues")
    warnings = track.get("warnings")
    require(isinstance(cues, list) and cues and isinstance(warnings, list),
            "Provide a prepared caption track with cues and warnings")
    burn = settings["mode"] != "sidecar"
    previous, result = -1, []
    for i, cue in enumerate(cues, 1):
        require(isinstance(cue, dict) and type(cue.get("id")) is int and cue["id"] == i
                and all(type(cue.get(k)) is int for k in ("start", "end"))
                and 0 <= cue["start"] < cue["end"] <= audit.total
                and cue["start"] >= previous
                and isinstance(cue.get("text"), str) and cue["text"].strip(),
                f"Invalid caption {i} in layout")
        previous = cue["start"]
        result.append(dict(id=i, start=previous, end=cue["end"], text=cue["text"], checked=0, matched=0))
    for warning in warnings:
        require(isinstance(warning, dict) and isinstance(warning.get("code"), str) and warning["code"] in WARNINGS
                and warning.get("severity") in ("major", "minor")
                and isinstance(warning.get("message"), str)
                and type(warning.get("cue")) is int and 1 <= warning["cue"] <= len(cues),
                "Invalid preparation warning in layout")
        cue = result[warning["cue"]-1]
        require(cue["start"] == warning.get("frame") and cue["end"] == warning.get("end_frame"),
                "Caption warning disagrees with its cue")
        targets = (f'md-caption-{cue["id"]}-1',) if burn else ()
        audit.add(warning["code"], cue["start"], cue["end"], warning["message"],
                  warning["severity"], targets)

    cursor, active, unexpected = 0, {}, 0
    for row in records:
        frame, rows = row["frame"], {}
        if burn:
            while cursor < len(result) and result[cursor]["start"] <= frame:
                active[cursor+1] = result[cursor]
                cursor += 1
            active = {i: cue for i, cue in active.items() if frame < cue["end"]}
        for box in row["boxes"]:
            match = ROW.fullmatch(box["id"])
            if match:
                i, line = map(int, match.groups())
                rows.setdefault(i, {})[line] = box.get("text")
        unexpected += int(any(i not in active for i in rows))
        for i, lines in rows.items():
            if i not in active:
                audit.add("caption_extra", frame, frame+1, f"Unexpected burned caption {i}",
                          subjects=tuple(f"md-caption-{i}-{j}" for j in sorted(lines)))
        for i, cue in active.items():
            cue["checked"] += 1
            lines = rows.get(i, {})
            keys = sorted(lines)
            subjects = tuple(f"md-caption-{i}-{j}" for j in keys or [1])
            if not lines:
                audit.add("caption_missing", frame, frame+1, f"No registered rows for caption {i}",
                          subjects=subjects)
            elif keys != list(range(1, len(lines)+1)) or not same_copy(cue["text"], [lines[j] for j in keys]):
                audit.add("caption_mismatch", frame, frame+1, f"Caption {i} differs from prepared copy",
                          subjects=subjects)
            else:
                cue["matched"] += 1
                if len(lines) > settings["maxLines"]:
                    audit.add("caption_reflow", frame, frame+1,
                              f"Caption {i} uses {len(lines)} rows in the browser", "minor", subjects)

    for cue in result:
        if not burn:
            cue["status"] = "sidecar"
        elif cue["checked"] != cue["matched"]:
            cue["status"] = "failed"
        elif cue["checked"] < cue["end"]-cue["start"]:
            cue["status"] = "partial" if cue["checked"] else "unchecked"
        else:
            cue["status"] = "matched"
    summary = dict(mode=settings["mode"], cues=result, preparation_warnings=len(warnings),
                   unexpected=unexpected)
    audit.captions = summary
    return summary

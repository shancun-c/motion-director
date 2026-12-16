"""Collect a screening-only edition of a local gallery, without the working files."""
from pathlib import Path
import shutil

import studio


def select(item, fields):
    if not isinstance(item, dict):
        raise ValueError("Expected a screening record")
    return {key:item[key] for key in fields if key in item}


def rows(item, field):
    items = item.get(field, [])
    if not isinstance(items, list):
        raise ValueError(f"{field} must be a list")
    return items


def validate_header(header, extension, movie):
    """Catch accidental file mix-ups. These are not decode or content checks."""
    if movie:
        return extension == ".mp4" and header[4:8] == b"ftyp"
    if extension in (".jpeg", ".jpg"):
        return header.startswith(b"\xff\xd8\xff")
    if extension == ".png":
        return header.startswith(b"\x89PNG\r\n\x1a\n")
    return extension == ".webp" and header[:4] == b"RIFF" and header[8:12] == b"WEBP"


def collect(path, root, with_notes=False):
    """Project fields explicitly, then validate this new list with gallery.prepare_media."""
    data = select(studio.read(path), ("films", "looks"))
    base = path.parent.resolve()
    clips = root/"clips"
    clips.mkdir()
    copies = {}

    def copy(name, movie=False):
        if not isinstance(name, str) or not name.strip():
            raise ValueError("Expected a local MP4 or image path")
        local = Path(name)
        if local.anchor or ".." in local.parts:
            raise ValueError("Use files inside the collection folder")
        source = base
        for part in local.parts:
            source /= part
            if source.is_symlink():
                raise ValueError("Portable media cannot use symlinks")
        if not source.is_file() or not source.resolve().is_relative_to(base):
            raise ValueError(f"Missing local screening file {name}")
        key = source, movie
        if key not in copies:
            suffix = source.suffix.lower()
            target = clips/f"{len(copies)+1:04d}{suffix}"
            with source.open("rb") as src:
                header = src.read(32)
                if not validate_header(header, suffix, movie):
                    raise ValueError(f"Use an MP4 movie or JPEG, PNG or WebP image in its proper field: {name}")
                with target.open("xb") as dst:
                    dst.write(header)
                    shutil.copyfileobj(src, dst)
            copies[key] = target.relative_to(root).as_posix()
        return copies[key]

    names = ("name", "zh")
    texts = (*names, "description", "detail")
    result = {"films":[], "looks":{}}
    for film in rows(data, "films"):
        entry = select(film, (*texts, "id", "category", "genre", "components", "titleFonts"))
        result["films"].append(entry)
        entry["versions"] = []
        for view in rows(film, "versions"):
            cut = select(view, (*names, "width", "height", "fps", "frames"))
            entry["versions"].append(cut)
            cut["movie"] = copy(view.get("movie"), True)
            cut["poster"] = copy(view.get("poster"))
            cut["chapters"] = [select(c, (*names, "frame")) for c in rows(view, "chapters")]
            if with_notes:
                cut["notes"] = []
                for note in rows(view, "notes"):
                    item = select(note, (*texts, "frame"))
                    item["image"] = copy(note.get("image"))
                    cut["notes"].append(item)
    looks = data.get("looks", {})
    if not isinstance(looks, dict):
        raise ValueError("looks must be an object")
    for key, variants in looks.items():
        if not isinstance(variants, dict):
            raise ValueError("Expected a map of style movies")
        result["looks"][key] = {
            shape:copy(clip.get("movie") if isinstance(clip, dict) else clip, True)
            for shape, clip in variants.items()
        }
    if not copies:
        raise ValueError("A portable screening needs movies")
    output = root/"collection.json"
    studio.write(output, studio.dump(result))
    return output

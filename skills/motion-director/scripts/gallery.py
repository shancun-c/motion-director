"""Build a bilingual, file://-ready browser for the installed Motion Library."""
import argparse
from array import array
from base64 import b64encode
import json
import os
from pathlib import Path
import re
import shutil
import sys
from tempfile import TemporaryDirectory
from urllib.parse import quote
import wave

import library
import screening
import sound
import studio
import typebook

FRONT = library.ASSETS / "gallery"


def peaks(path, bins=116):
    """Full-width display envelope, independent of stereo phase."""
    with wave.open(str(path), "rb") as wav:
        data = array("h", wav.readframes(wav.getnframes()))
    if sys.byteorder != "little":
        data.byteswap()
    scale = max(map(abs, data)) or 1
    result = []
    for i in range(bins):
        a = 2 * ((len(data)//2)*i//bins)
        b = 2 * ((len(data)//2)*(i+1)//bins)
        result.append(round(max(map(abs, data[a:b]), default=0)/scale, 3))
    return result


def add_track(root, name, score, frames):
    plan = {"width":1920, "height":1080, "fps":30, "audio":"required",
            "shots":[{"id":name, "frames":frames, "expect":"Audition"}]}
    mix, report = sound.compose(plan, score, root)
    file = f"scores/{name}.wav"
    sound.save_wav(root/file, sound.master(mix, score, report))
    return {"src":file, "peaks":report["framePeaks"]}


def prepare_media(path, dest):
    """Validate a local screening list and link media in place, relative to index.html."""
    if path is None:
        return {"films":[], "looks":{}, "resources":[]}
    data = studio.read(path)
    if not isinstance(data, dict):
        raise ValueError("A screening list must be an object")

    def local(filename):
        if not isinstance(filename, str) or not filename:
            raise ValueError("Use local media filenames")
        source = (path.parent/filename).resolve()
        if not source.is_file():
            raise ValueError(f"Missing screening asset {filename}")
        return quote(Path(os.path.relpath(source, dest.resolve())).as_posix(), safe="/-._~")

    def bilingual(record, fields=("name","zh")):
        if not isinstance(record,dict) or not all(isinstance(record.get(k),str) and record[k].strip()
                                                  for k in fields):
            raise ValueError(f"Supply bilingual text for {', '.join(fields)}")

    def sequence(view, key):
        entries = view.get(key, [])
        if not isinstance(entries, list):
            raise ValueError(f"{key} must be a list")
        previous = -1
        for item in entries:
            bilingual(item)
            frame = item.get("frame")
            if type(frame) is not int or not previous < frame < view["frames"]:
                raise ValueError(f"Use increasing {key} frame numbers inside the film")
            previous = frame
            if key == "notes":
                bilingual(item, ("detail","description"))
                item["image"] = local(item.get("image"))

    ids = set()
    components = {entry["id"] for entry in library.catalog()["components"]}
    films = data.get("films", [])
    if not isinstance(films, list):
        raise ValueError("films must be a list")
    for film in films:
        bilingual(film, ("name","zh","description","detail","genre","category"))
        if "titleFonts" in film:
            fonts = film["titleFonts"]
            if not isinstance(fonts, dict) or not fonts or set(fonts) - {"zh","en"}:
                raise ValueError("Use zh or en font IDs in titleFonts")
            for lang, identifier in fonts.items():
                face = typebook.read("faces").get(identifier) if isinstance(identifier, str) else None
                if not face or not typebook.covers(face, film["zh" if lang=="zh" else "name"]):
                    raise ValueError(f"Choose a bundled title font covering the {lang} film name")
        key = film.get("id")
        if not isinstance(key,str) or not re.fullmatch("[a-z][a-z0-9_-]*", key) or key in ids:
            raise ValueError(f"Invalid or duplicate screening ID {key}")
        ids.add(key)
        used = film.get("components", [])
        if not isinstance(used, list) or not all(isinstance(k,str) and k in components for k in used):
            raise ValueError("Use a list of installed component IDs in components")
        variants = film.get("versions")
        if not isinstance(variants, list) or not variants:
            raise ValueError("Provide at least one version of each film")
        for view in variants:
            if not isinstance(view, dict):
                raise ValueError("Each version must be an object")
            for field in ("width","height","frames","fps"):
                if type(view.get(field)) is not int or view[field]<1:
                    raise ValueError(f"Invalid film {field}")
            if "zh" in view or "name" in view:
                bilingual(view)
            for field in ("movie","poster","review","sheet","source","log","preview","compare","recheck","audition"):
                if field in view or field in ("movie","poster"):
                    view[field] = local(view.get(field))
            sequence(view, "chapters")
            sequence(view, "notes")
    looks = data.get("looks", {})
    if not isinstance(looks, dict):
        raise ValueError("looks must be an object")
    presets = studio.read(studio.LOOKS/"index.json")
    for key, clips in looks.items():
        if key not in presets or not isinstance(clips,dict) or not clips or set(clips)-{"wide","tall"}:
            raise ValueError("Use a style ID and wide or tall clips in looks")
        for shape, clip in clips.items():
            if isinstance(clip,dict):
                if "movie" not in clip or set(clip) - {"movie","source","review"}:
                    raise ValueError("Give a style its movie and optional source and review files")
                clips[shape] = {k:local(v) for k,v in clip.items()}
            else:
                clips[shape] = local(clip)
    resources = data.get("resources", [])
    if not isinstance(resources, list):
        raise ValueError("resources must be a list")
    for item in resources:
        bilingual(item, ("name","zh","description","detail"))
        item["file"] = local(item.get("file"))
    return {"films":films, "resources":resources, "looks":looks}


def font_program(root, runtime, *, css_fonts=False):
    """Ship notices next to the local catalogue. Only the reviewed fonts include bytes."""
    folder = root/"type"
    folder.mkdir()
    shutil.copyfile(typebook.ROOT/"free-font-MIT.txt", folder/"free-font-MIT.txt")
    faces, files = {}, []
    for key, face in typebook.read("faces").items():
        data, notice = typebook.bundled(key)
        (folder/face["notice"]).write_bytes(notice)
        entry = dict(id=key, roles=[], strict=True,
                     **{k:face[k] for k in ("weight", "style", "ranges")})
        if css_fonts:
            (folder/face["file"]).write_bytes(data)
            entry["css"] = True
        else:
            entry["data"] = b64encode(data).decode("ascii")
        files.append(entry)
        faces[key] = {k:face[k] for k in ("source", "weight", "notice", "subset")}
    runtime.append("globalThis.MD_FONT_FILES=" + json.dumps(files, separators=(",", ":")) + ";")
    runtime.append((studio.STUDIO/"fonts.js").read_text(encoding="utf-8"))
    return dict(catalog=typebook.read("catalog"), pairs=typebook.read("pairs"), faces=faces)


def program(root, media, *, css_fonts=False):
    """Use the exact drawing functions, score envelopes and titles used by studio.py."""
    catalog = library.catalog()
    styles = studio.read(studio.LOOKS/"index.json")
    scores = studio.read(library.LIBRARY/"scores.json")
    tracks = {k:add_track(root, k, score, catalog["timing"]["frames"]) for k,score in scores.items()}
    runtime = [(studio.STUDIO/p).read_text(encoding="utf-8") for p in studio.RUNTIME]
    for key, preset in styles.items():
        tracks["look-"+key] = add_track(root, "look-"+key, preset.pop("score"), 120)
        runtime.append((studio.LOOKS/(key+".js")).read_text(encoding="utf-8"))
    runtime.append("globalThis.MD_DEMOS = new Map();")
    for item in catalog["components"]:
        code = (library.ASSETS/item["example"]).read_text(encoding="utf-8")
        item["code"] = code
        runtime.append(code)
        runtime.append("MD_DEMOS.set("+json.dumps(item["id"])+", globalThis.drawFrame);")
    runtime.append("delete globalThis.drawFrame;")
    sound.library(root/"sounds")
    sounds = studio.read(root/"sounds/index.json")["sounds"]
    for item in sounds:
        item["src"] = "sounds/"+item["file"]
        item["peaks"] = peaks(root/item["src"])
    bundle = dict(catalog=catalog, styles=styles, tracks=tracks, sounds=sounds, media=media)
    bundle["typebook"] = font_program(root, runtime, css_fonts=css_fonts)
    runtime.append("globalThis.MD_LIBRARY = " + json.dumps(bundle, ensure_ascii=False, allow_nan=False) + ";")
    studio.write(root/"program.js", "\n".join(runtime))


def write_site(root, media, *, css_fonts=False):
    """Write the browser front end inside a newly staged collection."""
    program(root, media, css_fonts=css_fonts)
    for filename in ("index.html", "gallery.css", "site.js", "player.js", "typography.js"):
        shutil.copyfile(FRONT/filename, root/filename)
    shutil.copyfile(studio.HERE.parent/"LICENSE",root/"LICENSE.txt")


def build(dest, collection=None, *, portable=False, with_notes=False):
    if dest.exists() or dest.is_symlink():
        raise ValueError("Use a new output directory")
    if portable and collection is None:
        raise ValueError("Use --collection with --portable")
    if with_notes and not portable:
        raise ValueError("Use --with-notes only with --portable")
    dest.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".motion-gallery-", dir=dest.parent) as temp:
        root = Path(temp)/"gallery"
        root.mkdir()
        if portable:
            collection = screening.collect(collection, root, with_notes)
        media = prepare_media(collection, root if portable else dest)
        write_site(root, media)
        if dest.exists() or dest.is_symlink():
            raise ValueError("The output path is in use")
        root.rename(dest)
    return dest/"index.html"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True, help="New folder for HTML, scripts and audio")
    parser.add_argument("--collection", type=Path, help="Optional local screening-list JSON")
    parser.add_argument("--portable", action="store_true",
                        help="Copy full MP4s and posters, omitting linked projects and review materials")
    parser.add_argument("--with-notes", action="store_true",
                        help="Also include director's notes and their images in a portable gallery")
    args = parser.parse_args()
    try:
        print(build(args.out, args.collection, portable=args.portable, with_notes=args.with_notes))
    except (OSError, ValueError, KeyError, TypeError, AttributeError, wave.Error) as exc:
        print(f"Gallery failed: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""Build a bilingual, file://-ready browser for the installed Motion Library."""
import argparse
from array import array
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
import sound
import studio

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
        return {"films":[], "looks":{}}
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

    ids = set()
    films = data.get("films", [])
    if not isinstance(films, list):
        raise ValueError("films must be a list")
    for film in films:
        key = film["id"]
        if not re.fullmatch("[a-z][a-z0-9_-]*", key) or key in ids:
            raise ValueError(f"Invalid or duplicate screening ID {key}")
        ids.add(key)
        if not all(isinstance(film.get(name), str) and film[name].strip()
                   for name in ("name","zh","description","detail","genre","category")):
            raise ValueError("Give every film bilingual titles, descriptions and categories")
        variants = film["versions"]
        if not isinstance(variants, list) or not variants:
            raise ValueError("Provide at least one version of each film")
        for view in variants:
            for field in ("width","height","frames","fps"):
                if type(view.get(field)) is not int or view[field]<1:
                    raise ValueError(f"Invalid film {field}")
            for field in ("movie","poster","review","sheet","source","log"):
                if field in view or field in ("movie","poster"):
                    view[field] = local(view[field])
            for chapter in view.get("chapters", []):
                if type(chapter["frame"]) is not int or not 0 <= chapter["frame"] < view["frames"]:
                    raise ValueError("Chapter starts outside film")
                if not all(isinstance(chapter[k], str) for k in ("zh","name")):
                    raise ValueError("Provide bilingual chapter names")
    looks = data.get("looks", {})
    if not isinstance(looks, dict):
        raise ValueError("looks must be an object")
    return {"films":films, "looks":{k:{shape:local(link) for shape,link in clips.items()}
                                    for k,clips in looks.items()}}


def program(root, media):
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
    runtime.append("globalThis.MD_LIBRARY = " + json.dumps(bundle, ensure_ascii=False, allow_nan=False) + ";")
    studio.write(root/"program.js", "\n".join(runtime))


def build(dest, collection=None):
    if dest.exists() or dest.is_symlink():
        raise ValueError("Use a new output directory")
    media = prepare_media(collection, dest)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".motion-gallery-", dir=dest.parent) as temp:
        root = Path(temp)/"gallery"
        root.mkdir()
        program(root, media)
        for filename in ("index.html", "gallery.css", "site.js", "player.js"):
            shutil.copyfile(FRONT/filename, root/filename)
        if dest.exists() or dest.is_symlink():
            raise ValueError("The output path is in use")
        root.rename(dest)
    return dest/"index.html"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True, help="New folder for HTML, scripts and audio")
    parser.add_argument("--collection", type=Path, help="Optional local screening-list JSON")
    args = parser.parse_args()
    try:
        print(build(args.out, args.collection))
    except (OSError, ValueError, KeyError, TypeError, AttributeError, wave.Error) as exc:
        print(f"Gallery failed: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())

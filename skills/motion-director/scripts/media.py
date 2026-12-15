"""Prepare short, cleared local clips and stills for deterministic file:// playback."""
from base64 import b64encode
import hashlib
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

from review import timeline

# Pin demuxers. In particular, a mislabeled playlist must not open arbitrary URLs.
KINDS = {
    "image": {".png":"png_pipe", ".jpg":"jpeg_pipe", ".jpeg":"jpeg_pipe", ".webp":"webp_pipe"},
    "video": {".mov":"mov", ".mp4":"mov", ".m4v":"mov", ".mkv":"matroska", ".webm":"matroska"},
}


def digest(path):
    hasher = hashlib.sha256()
    with path.open("rb") as reader:
        for chunk in iter(lambda:reader.read(1024*1024), b""):
            hasher.update(chunk)
    return hasher.hexdigest()


def integer(value, label, minimum=0):
    if type(value) is not int or value < minimum:
        raise ValueError(f"Use an integer >= {minimum} for {label}")
    return value


def variants(item, width, height):
    """Keep one timeline and asset ID while using alternate, native portrait media."""
    if not isinstance(item, dict):
        raise ValueError("Each asset must be an object")
    if "portrait" not in item:
        return (item,)
    base = {k: v for k, v in item.items() if k != "portrait"}
    alternate = item["portrait"]
    if width <= height:
        raise ValueError("Declare an asset's portrait alternative on a horizontal plan")
    if (not isinstance(alternate, dict) or set(alternate) - {"file","from","format","maxSide","credit"}
            or not isinstance(alternate.get("file"), str) or not alternate["file"].strip()):
        raise ValueError("Set a portrait file with optional from, format, maxSide and credit")
    # The alternate file may have different rights. Never inherit the original credit.
    return base, {**base, "credit": "", **alternate}


def resolve(item, source, total, edge):
    if not isinstance(item, dict):
        raise ValueError("An asset must be an object")
    unknown = set(item) - {"id","file","kind","start","frames","from","credit","format","maxSide"}
    if unknown:
        raise ValueError("Unrecognized asset options: " + ", ".join(sorted(unknown)))
    key, kind, file = item.get("id"), item.get("kind"), item.get("file")
    if not isinstance(key, str) or not re.fullmatch(r"[a-z][a-z0-9_-]*", key):
        raise ValueError("Use a lowercase asset id starting with a letter")
    if not isinstance(file, str) or not file or Path(file).is_absolute() or ".." in Path(file).parts:
        raise ValueError(f"{key}: use a relative media file in the project")
    path = (source/file).resolve()
    if not path.is_relative_to(source.resolve()) or not path.is_file():
        raise ValueError(f"{key}: expected a file inside the project")
    if kind not in ("image","video") or path.suffix.lower() not in KINDS[kind]:
        raise ValueError(f"{key}: use image (PNG/JPG/WebP) or video (MOV/MP4/MKV/WebM)")
    start = integer(item.get("start",0), key+".start")
    if kind == "video" and "frames" not in item:
        raise ValueError(f"{key}: set frames to the clip duration at project fps")
    count = integer(item.get("frames",total-start), key+".frames", 1)
    offset = integer(item.get("from",0), key+".from")
    if start+count > total or (kind == "image" and offset):
        raise ValueError(f"{key}: check the asset range, stills start at source frame zero")
    fmt = item.get("format","png")
    if fmt not in ("png","jpeg"):
        raise ValueError(f"{key}: use png for alpha or jpeg for opaque footage")
    label = item.get("credit","")
    if not isinstance(label, str):
        raise ValueError(f"{key}: credit must be a short source and rights note")
    return path, {"id":key, "kind":kind, "start":start, "frames":count, "from":offset,
                  "format":fmt, "maxSide":integer(item.get("maxSide",edge),key+".maxSide",1),
                  "credit":label.strip()}


def transcode(path, info, rate, folder):
    """Source in-points count frames after fps normalization, starting at first video PTS."""
    key, kind = info["id"], info["kind"]
    count = 1 if kind == "image" else info["frames"]
    first, edge = info["from"], info["maxSide"]
    filters = []
    if kind == "video":
        filters.extend(["setpts=PTS-STARTPTS", f"fps={rate}:round=near",
                        f"trim=start_frame={first}:end_frame={first+count}", "setpts=PTS-STARTPTS"])
    # Convert anamorphic sources to square pixels and limit resolution without upscaling.
    aspect = "if(gt(sar,0),dar,iw/ih)"
    height = f"min(ih,{edge}/max(1,{aspect}))"
    filters.extend([f"scale=w='max(1,round({height}*{aspect}))':h='max(1,round({height}))':flags=lanczos",
                    "setsar=1"])
    png = info["format"] == "png"
    codec = ["-c:v","png","-pix_fmt","rgba","-compression_level","2"] if png else [
        "-c:v","mjpeg","-pix_fmt","yuvj444p","-q:v","2"]
    cmd = ["ffmpeg","-nostdin","-v","error","-xerror","-protocol_whitelist","file",
           "-f",KINDS[kind][path.suffix.lower()],"-i",str(path),
           "-map","0:v:0","-an","-sn","-dn","-map_metadata","-1","-vf",",".join(filters),
           "-frames:v",str(count),"-fps_mode","passthrough",*codec,
           "-f","image2","-start_number","0","%d.frame"]
    folder.mkdir()
    # Each file is an external classic script holding one data URL. This lets file:// previews
    # decode on demand without a server, cross-origin canvas tainting or a whole-film JS bundle.
    with TemporaryDirectory(dir=folder) as tmp:
        result = subprocess.run(cmd, cwd=tmp, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        if result.returncode:
            details = result.stderr.decode("utf-8","replace").strip().splitlines()
            cause = details[0].replace(str(path),path.name) if details else "FFmpeg error"
            raise ValueError(f"Could not decode {key}: {cause}")
        amount = 0
        for index in range(count):
            file = Path(tmp)/f"{index}.frame"
            if not file.is_file():
                raise ValueError(f"{key}: expected {count} frames at {rate} fps, found {index} after the in-point")
            image = b64encode(file.read_bytes()).decode("ascii")
            file.unlink()
            payload = f'data:image/{info["format"]};base64,{image}'
            with (folder/f"{index}.js").open("x",encoding="ascii") as stream:
                amount += stream.write(f'globalThis.MD_FRAME("{key}",{index},"{payload}");\n')
        return amount


def prepare(plan, source, root):
    if "assets" not in plan:
        return None
    rate, total, _ = timeline(plan)
    if not isinstance(plan["assets"], list):
        raise ValueError("plan.assets must list local images or clips")
    if not plan["assets"]:
        return None
    entries = [resolve(item,source,total,max(plan["width"],plan["height"])) for item in plan["assets"]]
    if len({info["id"] for _,info in entries}) != len(entries):
        raise ValueError("Each asset needs a different id")
    result = {"version":1, "fps":str(rate), "assets":[], "warnings":[]}
    folder = root/"media"
    folder.mkdir()
    for path, info in entries:
        key = info["id"]
        if not info["credit"]:
            result["warnings"].append(f"{key}: confirm source and redistribution rights before sharing")
        info["sha256"] = digest(path)
        info["bytes"] = transcode(path,info,rate,folder/key)
        result["assets"].append(info)
    with (root/"media.json").open("x",encoding="utf-8") as stream:
        json.dump(result,stream,ensure_ascii=False,indent=2)
        stream.write("\n")
    return result

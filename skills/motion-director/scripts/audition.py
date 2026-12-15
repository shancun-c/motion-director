"""Make a local A/B listening room from a film score and an optional Studio picture."""
import argparse
from base64 import b64encode
from fractions import Fraction
import json
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory

from handoff import member
from md_notice import include_notice
from media import digest
from qc_input import movie_input
from review import require, run, timeline
import sound
import studio

ASSETS = Path(__file__).resolve().parents[1] / "assets" / "audition"


def markers(plan):
    cuts, start = [], 0
    for shot in plan["shots"]:
        stop = start + shot["frames"]
        cuts.append(dict(name=shot["id"], start=start, end=stop))
        start = stop
    cues = [dict(name=c["id"], frame=c["frame"]) for c in plan.get("qc", {}).get("cues", [])]
    return dict(shots=cuts, cues=sorted(cues, key=lambda c: c["frame"]))


def picture(render, plan, master, dest):
    """Pair only the matching clock, rendered score and film. Discard all original sound."""
    receipt = studio.read(member(render, "receipt.json"))
    require(isinstance(receipt, dict) and receipt.get("format") == "motion-director-render/1"
            and isinstance(receipt.get("composition"), dict), "Expected a Studio render receipt")
    file = member(render, "composition/plan.json")
    require(receipt["composition"].get("plan.json") == digest(file), "Render plan changed")
    rendered = studio.read(file)
    timeline(rendered)
    require(Fraction(rendered["fps"]) == Fraction(plan["fps"]) and markers(rendered) == markers(plan),
            "Edit timing differs from the rendered picture")
    require(receipt["composition"].get("score.wav") == master,
            "The score differs from this render. Use the matching project or omit --render.")
    movie = member(render, "master.mp4")
    require(receipt.get("master") == digest(movie), "Master differs from the render receipt")
    run("ffmpeg", "-nostdin", "-n", "-v", "error", "-xerror",
        *movie_input(str(movie.resolve()), mp4=True), "-map", "0:V:0",
        "-map_metadata", "-1", "-map_chapters", "-1", "-c:v", "copy", "-an",
        "-movflags", "+faststart", str(dest/"picture.mp4"))
    require(digest(movie) == receipt["master"], "Master changed during export")
    return dict(width=rendered["width"], height=rendered["height"], sha256=receipt["master"])


def pack_audio(folder, dest, report):
    """Embed little-endian interleaved samples in manageable blocks for file:// use."""
    count = report["samples"]
    files = report["stems"]["files"]
    sources = {"master": folder/"master.wav", **{key: folder/v["file"] for key, v in files.items()}}
    with (dest/"audio.js").open("x", encoding="ascii") as output:
        for key, file in sources.items():
            # Both headers and all channel layouts are fixed by sound.py.
            skip, stride = (44, 4) if key == "master" else (58, 8)
            with file.open("rb") as wav:
                header = wav.read(skip)
                require(header[:4] == b"RIFF" and header[-8:-4] == b"data"
                        and int.from_bytes(header[-4:], "little") == count * stride,
                        f"Unexpected {key} stem header")
                cursor = 0
                while block := wav.read(65536 * stride):
                    payload = b64encode(block).decode("ascii")
                    output.write(f'MD_CHUNK("{key}",{cursor},"{payload}");\n')
                    cursor += len(block) // stride
                require(cursor == count, f"Incomplete {key} stem")
        output.write("MD_READY();\n")
    return list(files)


def build(project, dest, render=None):
    require(not dest.exists() and not dest.is_symlink(), "Use a fresh audition directory")
    plan = studio.read(member(project, "plan.json"))
    rate, total, _ = timeline(plan)
    if "sequence" in plan or "sequence_sha256" in plan:
        studio.plan_for(project)
    score = studio.read(member(project, "score.json"))
    require(isinstance(score, dict) and isinstance(score.get("tracks", []), list),
            "Expected a score and optional track list")
    for track in score.get("tracks", []):
        require(isinstance(track, dict), "Expected an audio track")
        member(project, track.get("file"))
    dest.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=dest.parent, prefix=".audition-") as temp:
        work = Path(temp)
        folder, stage = work/"stems", work/"desk"
        stage.mkdir()
        report = sound.stems(plan, score, project, folder)
        master = digest(folder/"master.wav")
        view = picture(render, plan, master, stage) if render else None
        roles = pack_audio(folder, stage, report)
        data = dict(title=str(plan.get("title") or score.get("title") or "Motion Director"),
                    rate=sound.RATE, frames=total, samples=report["samples"], fps=str(rate),
                    picture=view, roles=roles, sha256=master, **markers(plan),
                    errorLsb=report["stems"]["maxErrorLsb"])
        studio.write(stage/"session.js", "globalThis.MD_LISTEN = " +
                     json.dumps(data, ensure_ascii=True, allow_nan=False) + ";")
        for name in ("index.html", "desk.css", "desk.js"):
            shutil.copyfile(ASSETS/name, stage/name)
        include_notice(stage)
        require(not dest.exists() and not dest.is_symlink(), "Audition directory in use")
        stage.rename(dest)
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path, help="Trusted folder with plan.json and score.json")
    parser.add_argument("--render", type=Path, help="Matching Studio export with receipt.json")
    parser.add_argument("--out", type=Path, required=True, help="Fresh listening room folder")
    args = parser.parse_args()
    try:
        data = build(args.project, args.out, args.render)
        print(args.out/"index.html")
        print(f"{data['frames']} frames. Roles: {', '.join(data['roles'])}. "
              f"Float remix deviation {data['errorLsb']:.3f} PCM units.")
        print("The folder contains full audio stems and any supplied picture. Check rights before sharing.")
        return 0
    except (ValueError, OSError, TypeError, OverflowError, ZeroDivisionError) as exc:
        print(f"Could not build audition: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())

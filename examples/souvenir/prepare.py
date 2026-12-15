"""Recreate the Souvenir edit from four masters and the shared recorder model."""
from argparse import ArgumentParser
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "skills/motion-director/scripts"))
import media
import sequence
import sound
import studio


def build(args):
    inputs = {"recorder.mp4": args.recorder, "recorder-tall.mp4": args.portrait,
              "rings.mp4": args.rings, "letter.mp4": args.letter}
    for name, path in inputs.items():
        if not path.is_file() or path.suffix.lower() != ".mp4":
            raise ValueError(f"Supply the original local MP4 for {name}")
    out = args.out
    out.mkdir(parents=True, exist_ok=False)
    cache = out/"takes"
    cache.mkdir()
    panel = HERE.parent/"timbre/product.js"
    for key in ("key", "device"):
        project = out/key
        project.mkdir()
        for name in ("scene.js", "plan.json"):
            shutil.copyfile(HERE/key/name, project/name)
        shutil.copyfile(panel, project/panel.name)
        for portrait in ([False, True] if key == "device" else [False]):
            ident = key if key == "key" else "device-" + ("tall" if portrait else "wide")
            output = cache/ident
            studio.render_project(SimpleNamespace(source=project, out=output, tools=args.tools,
                                                  portrait=portrait, silent=True, short_side=None,
                                                  workers=2))
            inputs[ident+".mp4"] = output/"master.mp4"

    night = HERE.parent/"night-post"
    sound.stems(studio.read(night/"plan.json"), studio.read(night/"score.json"), night, cache/"stems")
    inputs["fx.wav"] = cache/"stems/effect.wav"
    with TemporaryDirectory(prefix=".inputs-", dir=out) as directory:
        assembly = Path(directory)
        (assembly/"media").mkdir()
        for name, file in inputs.items():
            destination = assembly/"media"/name
            shutil.copyfile(file, destination)
            if media.digest(file) != media.digest(destination):
                raise ValueError(f"Input changed during copy: {name}")
        sequence.snapshot(studio.read(HERE/"edit.json"), assembly, out/"project")
    print(f"Review the three new camera takes under {cache} before exporting {out/'project'}.")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    for key in ("recorder", "portrait", "letter", "rings", "tools", "out"):
        parser.add_argument("--"+key, type=Path, required=True)
    try:
        build(parser.parse_args())
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        parser.exit(2, f"Souvenir preparation failed: {exc}\n")

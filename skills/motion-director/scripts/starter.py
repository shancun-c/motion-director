"""Create a local HyperFrames study in a fresh directory, using an installed GSAP."""
import argparse
from array import array
import json
import math
from pathlib import Path
import shutil
import sys
import wave

from md_notice import include_notice

ASSETS = Path(__file__).resolve().parents[1] / "assets"


def score(path):
    rate = 48000
    notes = [(0, 146.83), (0.5, 440), (1, 587.33), (1.5, 659.25),
             (2, 196), (2.5, 493.88), (3, 659.25), (3.5, 740),
             (4, 220), (4, 440), (4.25, 554.37), (4.5, 880)]
    samples = [0.0] * (6 * rate)
    for start, hz in notes:
        offset = round(start * rate)
        for i in range(min(2 * rate, len(samples) - offset)):
            t = i / rate
            env = min(1, t * 170) * math.exp(-t * (2.4 if hz < 300 else 4))
            phase = math.tau * hz * t
            samples[offset+i] += env * (math.sin(phase) + .22 * math.sin(2.01 * phase))
    gain = 21000 / max(map(abs, samples))
    pcm = array("h", (round(x * gain) for x in samples))
    if sys.byteorder == "big":
        pcm.byteswap()
    with wave.open(str(path), "wb") as out:
        out.setparams((1, 2, rate, 0, "NONE", "NONE"))
        out.writeframes(pcm.tobytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--portrait", action="store_true")
    parser.add_argument("--gsap", type=Path, default=Path("node_modules/gsap/dist/gsap.min.js"))
    args = parser.parse_args()
    if not args.gsap.is_file():
        parser.error("Supply --gsap PATH or install gsap in this workspace first.")
    root = args.directory
    if root.exists():
        parser.error("Choose a new directory to preserve existing edits.")
    w, h = (720, 1280) if args.portrait else (1280, 720)
    html = (ASSETS / "index.html").read_text(encoding="utf-8")
    if args.portrait:
        html = html.replace('width="1280" height="720"', 'width="720" height="1280"')
        html = html.replace('data-width="1280" data-height="720"',
                            'data-width="720" data-height="1280"')
    plan = {
        "width": w, "height": h, "fps": 30, "audio": "required",
        "shots": [
            {"id": "orbit", "frames": 60, "expect": "Orbit title, open loop, D bass on entry"},
            {"id": "twist", "frames": 60, "expect": "Twist title, deep folds, G bass"},
            {"id": "knot", "frames": 60, "expect": "Motion Director lockup, knot, A with C# accent"},
        ],
    }
    root.mkdir(parents=True)
    include_notice(root)
    (root / "index.html").write_text(html, encoding="utf-8")
    (root / "plan.json").write_text(json.dumps(plan, indent=2) + "\n", encoding="utf-8")
    shutil.copyfile(args.gsap, root / "gsap.min.js")
    score(root / "score.wav")
    print(root)


if __name__ == "__main__":
    main()

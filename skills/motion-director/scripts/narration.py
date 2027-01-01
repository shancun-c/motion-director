"""Place recorded speech clips into authored caption intervals, without retiming."""
import argparse
import hashlib
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import wave

import captions
from review import timeline, require

RATE = 48000
MAX_SECONDS = 300


def assemble(plan_path, clips, output):
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    fps, frames, _ = timeline(plan)
    length = round(frames * RATE / fps)
    require(0 < length <= RATE * MAX_SECONDS, "Narration supports edits up to five minutes")
    require(not output.exists() and not output.is_symlink(), "Use a fresh narration output")
    require("captions" in plan, "Author the caption cue intervals first")
    with TemporaryDirectory() as tmp:
        track = captions.prepare(plan, plan_path.parent, Path(tmp))
    # Validate everything before creating an output directory.
    mix = bytearray(length * 2)
    rows, last_end = [], 0
    for cue in track["cues"]:
        start, end = (round(cue[k] * RATE / fps) for k in ("start", "end"))
        require(start >= last_end, "Narration requires non-overlapping caption cues")
        last_end = end
        clip = clips / f"cue-{cue['id']}.wav"
        require(clip.is_file() and not clip.is_symlink(), f"Missing local narration clip {clip.name}")
        with wave.open(str(clip), "rb") as audio:
            require(audio.getparams()[:3] == (1, 2, RATE), "Use mono PCM16 WAV at 48000 Hz")
            n = audio.getnframes()
            require(0 < n <= end - start, f"{clip.name} does not fit its cue; rerecord or edit timing")
            data = audio.readframes(n)
        require(len(data) == n * 2 and any(data), f"Invalid or silent clip {clip.name}")
        mix[start*2:(start+n)*2] = data
        rows.append(dict(cue=cue["id"], text=cue["text"], startFrame=cue["start"],
                         endFrame=cue["end"], startSample=start, clipSamples=n,
                         paddingSamples=end-start-n, pcmSha256=hashlib.sha256(data).hexdigest()))
    output.mkdir()
    with wave.open(str(output / "narration.wav"), "wb") as audio:
        audio.setparams((1, 2, RATE, length, "NONE", "not compressed"))
        audio.writeframes(mix)
    receipt = dict(fps=str(fps), frames=frames, sampleRate=RATE, samples=length,
                   clips=rows, pcmSha256=hashlib.sha256(mix).hexdigest(),
                   scope="placement only; speech content and pronunciation not verified")
    (output / "narration-receipt.json").write_text(json.dumps(receipt, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    (output / "score.json").write_text(json.dumps({"version":1,"tracks":[{"file":"narration.wav","at":0,
        "frames":frames,"role":"voice"}]}, indent=2)+"\n", encoding="utf-8")
    return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("--clips", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    try:
        result = assemble(args.plan, args.clips, args.out)
        print(f"{len(result['clips'])} narration clips placed, {result['samples']} samples")
    except (OSError, ValueError, TypeError, wave.Error, EOFError) as exc:
        print(f"Narration preparation failed: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())

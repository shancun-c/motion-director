"""Decode the exported stem files independently and compare to the regular mix."""
from array import array
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import wave

SOUND = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts/sound.py"
sys.path.insert(0, str(SOUND.parent))
import sound


def native_array(code, data):
    result = array(code, data)
    if sys.byteorder != "little":
        result.byteswap()
    return result


class StemTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name) / "画 外"
        self.root.mkdir()
        self.out = self.root / "parts"
        self.plan = dict(fps=30, width=320, height=180, audio="required",
                         shots=[dict(id="a", frames=72, expect="Two edits")])

    def source(self, name, left, right):
        with wave.open(str(self.root / name), "wb") as wav:
            wav.setparams((2, 2, 48000, 0, "NONE", "NONE"))
            wav.writeframes((native_array("h", [left, right]) * (72 * 1600)).tobytes())

    def cli(self, score, command="stems", code=0, path=None):
        (self.root / "plan.json").write_text(json.dumps(self.plan))
        (self.root / "score.json").write_text(json.dumps({"version": 1, **score}))
        output = ["--out", "parts"] if command == "stems" else ["--out", "ref.wav", "--report", "ref.json"]
        env = os.environ.copy()
        if path is not None:
            env["PATH"] = path
        run = subprocess.run([sys.executable, SOUND, command, "plan.json", "score.json", *output],
                             cwd=self.root, capture_output=True, text=True, env=env)
        self.assertEqual(run.returncode, code, run.stderr)
        self.assertNotIn("Traceback", run.stderr)
        if code:
            return run.stderr
        return run.stdout

    def verify(self, score):
        self.cli(score, "render")
        self.stdout = self.cli(score)
        report = json.loads((self.out / "mix.json").read_text())
        info = report.pop("stems")
        self.assertEqual(report, json.loads((self.root / "ref.json").read_text()))
        self.assertEqual(info["format"], "pcm_f32le")
        master = self.out / info["master"]
        self.assertEqual(master.read_bytes(), (self.root / "ref.wav").read_bytes())
        with wave.open(str(master)) as wav:
            reference = native_array("h", wav.readframes(wav.getnframes()))
        tracks = {}
        for role, item in info["files"].items():
            path = self.out / item["file"]
            self.assertEqual(path, self.out / (role + ".wav"))
            probe = subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-of", "json", path])
            stream = json.loads(probe)["streams"][0]
            self.assertEqual((stream["codec_name"], stream["sample_rate"], stream["channels"]),
                             ("pcm_f32le", "48000", 2))
            raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "pipe:1"])
            data = tracks[role] = native_array("f", raw)
            self.assertEqual(len(data), len(reference))
            peak = max(map(abs, data))
            self.assertAlmostEqual(item["peakDbfs"], 20 * math.log10(peak), places=3)
            self.assertEqual(item["aboveFullScale"], peak > 1)
        error = max(abs(sample - 32768 * sum(values)) for sample, *values in zip(reference, *tracks.values()))
        self.assertEqual(info["maxErrorLsb"], error)
        self.assertLessEqual(error, 1)
        return report, tracks

    def test_fractional_rate_and_independent_room_tails(self):
        self.plan["fps"] = "30000/1001"
        score = dict(room=.85, fadeOut=5, targetLufs=-21, events=[
            dict(at=2, sound="click", frames=2, role="music", pan=-1),
            dict(at=34, sound="felt", frames=6, role="effect", pan=1)])
        report, tracks = self.verify(score)
        self.assertEqual(report["samples"], round(72 * 48000 * 1001 / 30000))
        self.assertEqual(set(tracks), {"music", "effect"})
        self.assertTrue(any(tracks["music"][6*3200:10*3200]))
        self.assertFalse(any(tracks["effect"][:34*3200]))
        self.assertTrue(any(tracks["effect"][43*3200:47*3200]))

    def test_regular_mix_keeps_a_single_synthesis_and_room_pass(self):
        score = dict(version=1, events=[dict(at=0, sound="ink"), dict(at=8, sound="felt", frames=12)])
        with patch.object(sound, "synth", wraps=sound.synth) as synth, \
                patch.object(sound, "ambience", wraps=sound.ambience) as room:
            mix, report = sound.compose(self.plan, score, self.root)
            sound.master(mix, score, report)
        self.assertEqual(synth.call_count, 2)
        self.assertEqual(room.call_count, 1)
        self.assertNotIn("stems", report)

    def test_edited_voice_ducks_music_only_and_keeps_fades(self):
        self.source("bed.wav", 6000, 0)
        self.source("read.wav", 4096, -4096)
        self.source("fx.wav", 0, 1800)
        score = dict(fadeIn=6, fadeOut=6, ceilingDb=-18,
                     ducking=dict(depthDb=20*math.log10(2), attack=3, hold=2, release=5),
                     tracks=[dict(file="bed.wav"), dict(file="fx.wav", role="effect"),
                             dict(file="read.wav", role="voice", at=15, frames=10),
                             dict(file="read.wav", role="voice", at=48, frames=10, **{"from":8})])
        report, tracks = self.verify(score)
        self.assertTrue(report["peakLimited"])
        self.assertEqual(len(report["ducking"]["fullReductionSeconds"]), 2)
        bed, dry, fx = (tracks[key] for key in ("music", "voice", "effect"))
        full = bed[8 * 3200]
        for frame in (19, 26, 51):
            self.assertAlmostEqual(bed[frame * 3200], full / 2)
        for frame in (14, 29):
            self.assertTrue(full / 2 < bed[frame * 3200] < full)
        self.assertEqual(bed[40 * 3200], full)
        self.assertAlmostEqual(dry[18 * 3200+1] / full, -4096 / 6000, places=6)
        self.assertEqual(dry[40 * 3200], 0)
        self.assertEqual(fx[8 * 3200+1], fx[51 * 3200+1])
        for frame in (3, 69):
            self.assertAlmostEqual(bed[frame * 3200], full / 2, delta=.0001)

    def test_above_full_scale_survives_cancellation(self):
        self.source("up.wav", 16384, -16384)
        self.source("down.wav", -16000, 16000)
        score = dict(tracks=[dict(file="up.wav", gainDb=18),
                             dict(file="down.wav", gainDb=18, role="effect")])
        report, tracks = self.verify(score)
        self.assertFalse(report["peakLimited"])
        self.assertGreater(tracks["music"][3200], 3.9)
        self.assertLess(tracks["effect"][3200], -3.8)
        self.assertIn("0 dBFS", self.stdout)

    def test_silence_omitted_and_single_role_without_codec_tools(self):
        self.source("zero.wav", 0, 0)
        self.source("reader.wav", 3200, -3200)
        _, tracks = self.verify(dict(tracks=[dict(file="zero.wav"), dict(file="reader.wav", role="voice")]))
        self.assertEqual(set(tracks), {"voice"})
        self.assertEqual(set(p.name for p in self.out.iterdir()), {"master.wav", "voice.wav", "mix.json"})
        self.out.rename(self.root / "spoken")
        self.cli(dict(events=[dict(at=1, sound="ink")]), path="")
        self.assertEqual(set(p.name for p in self.out.iterdir()), {"master.wav", "effect.wav", "mix.json"})

    def test_bad_edits_leave_no_output(self):
        self.source("up.wav", 1800, 0)
        self.source("down.wav", -1800, 0)
        for problem, score in (
                ("frames", dict(events=[dict(at=71, frames=2, sound="ink")])),
                ("track.frames", dict(tracks=[dict(file="up.wav", at=30, frames=43)])),
                ("outside", dict(tracks=[dict(file="../outside.wav")])),
                ("voice", dict(tracks=[dict(file="up.wav")], ducking={})),
                ("Empty", dict(tracks=[dict(file="up.wav"), dict(file="down.wav", role="voice")]))):
            with self.subTest(score=score):
                self.assertIn(problem, self.cli(score, code=2))
                self.assertFalse(self.out.exists())

    def test_existing_paths_are_untouched(self):
        score = dict(events=[dict(at=0, sound="rail")])
        self.out.mkdir()
        master = self.out / "master.wav"
        master.write_bytes(b"keep")
        self.cli(score, code=2)
        self.assertEqual(master.read_bytes(), b"keep")
        self.out.rename(self.root / "old")
        self.out.symlink_to(self.root / "missing")
        self.cli(score, code=2)
        self.assertTrue(self.out.is_symlink())
        self.assertFalse((self.root / "missing").exists())

    def test_write_failure_leaves_no_partial_mix(self):
        score = dict(version=1, events=[dict(at=0, sound="click")])
        with patch.object(sound, "save_json", side_effect=OSError("full")):
            with self.assertRaisesRegex(OSError, "full"):
                sound.stems(self.plan, score, self.root, self.out)
        self.assertFalse(list(self.root.iterdir()))


if __name__ == "__main__":
    unittest.main()

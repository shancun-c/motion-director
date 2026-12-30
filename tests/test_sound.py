"""Local synth, timeline, imported track, metering and tempo regression tests."""
from array import array
from fractions import Fraction
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import wave

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import sound
import sound_tempo


def plan(frames=30, fps=30):
    return dict(width=320, height=180, fps=fps, audio="required",
                shots=[dict(id="test", frames=frames, expect="Hear an accent")])


def pcm(samples):
    data = array("h", samples)
    if sys.byteorder != "little":
        data.byteswap()
    return data


class SynthesisTests(unittest.TestCase):
    def mix(self, score, edit=None):
        mix, report = sound.compose(edit or plan(), score, Path.cwd())
        audio = sound.master(mix, score, report)
        if sys.byteorder != "little":
            audio.byteswap()
        return audio, report

    def test_pitch_and_enharmonic_chords(self):
        self.assertAlmostEqual(sound.frequency("A4"), 440)
        self.assertAlmostEqual(sound.frequency("C4"), 261.625565, places=5)
        self.assertAlmostEqual(sound.frequency("A#2"), sound.frequency("Bb2"))
        self.assertEqual(sound.frequency(200), 200)
        for pitch in ("4", "G10", "H3", 0, True, float("nan"), float("inf"), 1e7):
            with self.subTest(pitch=pitch), self.assertRaises(ValueError):
                sound.frequency(pitch)

    def test_fractional_rate_absolute_boundaries(self):
        starts = [0, 2, 7, 16, 17, 20, 28]
        score = dict(version=1, room=0, events=[dict(at=starts, frames=1, sound="click", pan=-1)])
        for count in (29, 30, 31):
            audio, report = self.mix(score, plan(count, "30000/1001"))

            def boundary(f):
                return round(Fraction(f * 48000 * 1001, 30000))

            self.assertEqual(len(audio), 2 * boundary(count))
            self.assertEqual(len(report["framePeaks"]), count)
            self.assertEqual([i for i, val in enumerate(report["framePeaks"]) if val], starts)
            self.assertEqual(max(map(abs, audio[1::2])), 0)
            for mark, frame in zip(report["events"], starts):
                self.assertEqual(mark["sample"], boundary(frame))
                self.assertEqual(mark["samples"], boundary(frame + 1) - boundary(frame))
                self.assertFalse(mark["truncated"])

    def test_cropped_release_and_reverse(self):
        event = dict(at=0, frames=5, sound="paper", seed=91)
        forward, _ = self.mix(dict(version=1, room=0, events=[event]))
        reverse, _ = self.mix(dict(version=1, room=0, events=[{**event, "reverse": True}]))
        self.assertEqual(forward[:16000:2], reverse[:16000:2][::-1])
        changed, _ = self.mix(dict(version=1, room=0, events=[{**event, "seed": 92}]))
        self.assertNotEqual(forward, changed)
        end, report = self.mix(dict(version=1, events=[dict(at=29, sound="ceramic")]))
        self.assertTrue(report["events"][0]["truncated"])
        self.assertEqual(end[-1], 0)
        self.assertTrue(any(end[-3200:]))

    def test_moving_pan_and_room(self):
        dry = dict(version=1, room=0, events=[dict(at=0, sound="pad", frames=26, pan=-1, toPan=1)])
        data, _ = self.mix(dry)
        half = 13 * 3200
        self.assertGreater(sum(map(abs, data[:half:2])), sum(map(abs, data[1:half:2])))
        self.assertLess(sum(map(abs, data[half::2])), sum(map(abs, data[half+1::2])))
        self.assertFalse(any(data[half*2:]))
        wet, _ = self.mix({**dry, "room": 1})
        self.assertTrue(any(wet[half*2:]))
        self.assertNotEqual(wet[half*2::2], wet[half*2+1::2])

    def test_ceiling_applies_after_sum(self):
        loud = dict(at=0, sound="felt", pitch=["A3", "E4"], gainDb=18)
        data, report = self.mix(dict(version=1, events=[loud] * 4, ceilingDb=-6))
        self.assertTrue(report["peakLimited"])
        self.assertAlmostEqual(report["peakDbfs"], -6, places=2)
        self.assertLess(max(map(abs, data)), 32767)

    def test_invalid_recipe(self):
        base = dict(at=0, sound="click")
        for change in ({"at":-1}, {"at":[0, 30]}, {"at":True}, {"at":[]}, {"at":0.5},
                       {"sound":"missing"}, {"frames":32}, {"frames":False}, {"pan":1.1},
                       {"pitch":[]}, {"pitch":[110]*9}, {"seed":-1}, {"reverse":"yes"},
                       {"volume":4}, {"gainDb":float("nan")}, {"room":-1}, {"id":""}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                self.mix(dict(version=1, events=[{**base, **change}]))
        for change in ({"version":True}, {"version":2}, {"events":[]}, {"fadeOut":31},
                       {"tracks":{}}, {"room":2}, {"targetLufs":2}, {"ceilingDb":0}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                self.mix({**dict(version=1, events=[base]), **change})
        with self.assertRaises(ValueError):
            self.mix(dict(version=1, events=[base]), {**plan(), "audio":"none"})


class SoundWorkflowTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name) / "配 乐"
        self.folder.mkdir()
        self.movie = self.folder / "plan.json"
        self.score = self.folder / "score.json"
        self.output = self.folder / "mix.wav"
        self.report = self.folder / "mix.json"

    def cli(self, *args, code=0):
        call = subprocess.run([sys.executable, SCRIPTS / "sound.py", *args],
                              cwd=self.folder, capture_output=True, text=True)
        self.assertEqual(call.returncode, code, call.stderr)
        self.assertNotIn("Traceback", call.stderr)
        return call

    def test_own_bank_renders_all_distinct_voices(self):
        target = self.folder / "audio"
        self.cli("library", "--out", target)
        manifest = json.loads((target / "index.json").read_text(encoding="utf-8"))
        self.assertEqual({s["id"] for s in manifest["sounds"]}, set(sound.BANK))
        hashes = set()
        for item in manifest["sounds"]:
            # The bank contains non-ASCII metadata; preserve it exactly, not just IDs.
            for key, value in sound.BANK[item["id"]]._asdict().items():
                self.assertEqual(item["bodySeconds" if key == "seconds" else key], value)
            with wave.open(str(target / item["file"])) as stream:
                self.assertEqual((stream.getnchannels(), stream.getframerate(), stream.getsampwidth()),
                                 (2, 48000, 2))
                self.assertAlmostEqual(stream.getnframes() / 48000, item["seconds"])
                data = stream.readframes(stream.getnframes())
                peak = max(map(abs, pcm(data)))
                self.assertGreater(peak, 0)
                self.assertLess(peak, 32767)
                self.assertAlmostEqual(20 * math.log10(peak / 32768), item["peakDbfs"], places=3)
                hashes.add(hashlib.sha256(data).digest())
        self.assertEqual(len(hashes), len(sound.BANK))
        self.cli("library", "--out", target, code=2)

    def test_relative_track_trim_fades_gain_and_effect(self):
        source = self.folder / "素材 1.wav"
        # The first five frames are silence, the next ten only play on the left.
        sound.save_wav(source, pcm([0, 0] * 8000 + [8192, 0] * 16000))
        before = source.read_bytes()
        track = dict(file=source.name, at=8, frames=10, **{"from": 5}, gainDb=-6,
                     fadeIn=2, fadeOut=2, credit="Local test signal")
        event = dict(sound="click", at=12, pan=1)
        self.movie.write_text(json.dumps(plan()), encoding="utf-8")
        self.score.write_text(json.dumps(dict(version=1, room=0, tracks=[track], events=[event])), encoding="utf-8")
        self.cli("render", self.movie, self.score, "--out", self.output, "--report", self.report)
        report = json.loads(self.report.read_text(encoding="utf-8"))
        self.assertEqual(report["tracks"][0]["sample"], 12800)
        with wave.open(str(self.output)) as wav:
            data = pcm(wav.readframes(wav.getnframes()))
        self.assertFalse(any(data[:8 * 3200]))
        self.assertFalse(any(data[18 * 3200:]))
        self.assertAlmostEqual(data[11 * 3200], 8192 * 10 ** (-6 / 20), delta=1)
        self.assertAlmostEqual(data[9 * 3200], data[11 * 3200] / 2, delta=1)
        self.assertAlmostEqual(data[17 * 3200], data[11 * 3200] / 2, delta=3)
        self.assertTrue(any(data[12 * 3200 + 1:13 * 3200:2]))
        self.assertEqual(source.read_bytes(), before)

    def test_local_inputs_and_invalid_paths(self):
        path = self.folder / "tiny.wav"
        sound.save_wav(path, pcm([300, 100] * 480))
        for name in ("../outside.wav", str(path), "missing.wav", "https://example.invalid/demo.wav"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                sound.compose(plan(), dict(version=1, tracks=[dict(file=name)]), self.folder)
        for change in ({"frames":2}, {"from":5}, {"gainDb":120}, {"fadeIn":3}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                sound.compose(plan(), dict(version=1, tracks=[dict(file=path.name, **change)]), self.folder)
        self.cli("analyze", path, "--fps", "0/1", "--out", self.report, code=2)
        self.assertFalse(self.report.exists())

    def test_render_meter_and_analysis_agree(self):
        self.movie.write_text(json.dumps(plan(120)), encoding="utf-8")
        score = dict(version=1, targetLufs=-24, ceilingDb=-2,
                     events=[dict(at=list(range(0, 120, 15)), sound="mallet", frames=13)])
        self.score.write_text(json.dumps(score), encoding="utf-8")
        render = ("render", self.movie, self.score, "--out", self.output)
        self.cli(*render, "--report", self.output, code=2)
        self.assertFalse(self.output.exists())
        self.cli(*render, "--report", self.report)
        report = json.loads(self.report.read_text(encoding="utf-8"))
        self.assertAlmostEqual(report["integratedLufs"], -24, delta=.2)
        self.assertLessEqual(report["truePeakDbtp"], -2)
        self.assertEqual(len(report["framePeaks"]), 120)
        original = self.output.read_bytes()
        self.cli(*render, code=2)
        self.assertEqual(self.output.read_bytes(), original)
        second = self.folder / "again.wav"
        self.cli("render", self.movie, self.score, "--out", second, "--report", self.report, code=2)
        self.assertFalse(second.exists())
        self.cli("render", self.movie, self.score, "--out", second)
        self.assertEqual(second.read_bytes(), original)
        analysis = self.folder / "tempo.json"
        self.cli("analyze", self.output, "--fps", "30", "--peaks", "--out", analysis)
        grid = json.loads(analysis.read_text(encoding="utf-8"))
        self.assertEqual(grid["framePeaks"], report["framePeaks"])
        self.assertAlmostEqual(grid["bpm"], 120, delta=.2)
        self.assertEqual([b["frame"] for b in grid["beats"]], list(range(0, 120, 15)))

    def test_unmeterable_cue_and_broken_source(self):
        self.movie.write_text(json.dumps(plan(frames=3)), encoding="utf-8")
        self.score.write_text(json.dumps(dict(version=1, targetLufs=-18,
                                               events=[dict(at=0, sound="click")])), encoding="utf-8")
        self.cli("render", self.movie, self.score, "--out", self.output, code=2)
        self.assertFalse(self.output.exists())
        broken = self.folder / "invalid.wav"
        broken.write_bytes(b"incomplete")
        self.cli("analyze", broken, "--out", self.report, code=2)
        self.assertFalse(self.report.exists())

    def test_frame_peaks_account_for_phase_and_partial_tail(self):
        source = self.folder / "side.wav"
        data = [2000, -2000] * 1600 + [8192, 8192] * 1600 + [32767, 0] * 300
        sound.save_wav(source, pcm(data))
        self.cli("analyze", source, "--peaks", "--out", self.report)
        analysis = json.loads(self.report.read_text(encoding="utf-8"))
        self.assertEqual(analysis["framePeaks"][:2], [0, .25])
        self.assertAlmostEqual(analysis["framePeaks"][2], .5, places=4)
        self.assertEqual(len(analysis["framePeaks"]), 3)


class TempoTests(unittest.TestCase):
    def clicks(self, seconds, times):
        rate = sound_tempo.RATE
        track = array("f", [0]) * round(seconds * rate)
        for t in times:
            i = round(t * rate)
            for j in range(35):
                track[i+j] = .7 * math.sin(j)
        return track

    def test_off_grid_pickup_and_missing_beat(self):
        times = [.237 + 60 * i / 97.5 + .006 * math.sin(3.2 * i) for i in range(16) if i != 7]
        result = sound_tempo.analyze_audio(self.clicks(10, times), Fraction(30000, 1001))
        self.assertAlmostEqual(result["bpm"], 97.5, delta=.24)
        self.assertEqual(len(result["onsets"]), 15)
        self.assertEqual(len(result["beats"]), 16)
        self.assertAlmostEqual(result["beats"][0]["seconds"], .237, delta=.015)
        self.assertEqual(result["beats"][0]["frame"], 7)

    def test_burst_across_twenty_seconds(self):
        times = [18.6 + i / 2 for i in range(7)]
        result = sound_tempo.analyze_audio(self.clicks(22, times), Fraction(30))
        self.assertAlmostEqual(result["bpm"], 120, delta=.2)
        self.assertEqual(result["beats"][0]["frame"], 558)

    def test_silence_constant_and_irregular(self):
        rate = sound_tempo.RATE
        for data in (self.clicks(3, []), self.clicks(5, [.05, .42, 1.7, 2.28, 3.23, 4.82]),
                     array("f", (math.sin(41 * math.tau * i / rate) for i in range(rate * 5)))):
            result = sound_tempo.analyze_audio(data, Fraction(24))
            self.assertIsNone(result["bpm"])
            self.assertFalse(result["beats"])


if __name__ == "__main__":
    unittest.main()

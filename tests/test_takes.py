"""Synthetic takes only. Exercise pause decisions and the actual caption handoff."""
from array import array
from fractions import Fraction
import json
import math
from pathlib import Path
import random
import subprocess
import sys
import tempfile
import unittest
import wave

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import captions
import takes


def signal(blocks, notes, room=0, air=()):
    """10 ms units. Opposite-polarity stereo would disappear after a mono fold."""
    rng = random.Random(5)
    data = array("f")
    for b in range(blocks):
        amp = sum(level for a, z, level in notes if a <= b < z)
        noise = room if 12 <= b < blocks - 12 else 0
        for j in range(takes.HOP):
            x = amp * math.sin(2 * math.tau * j / takes.HOP)
            x += rng.uniform(-1, 1) * (noise + (.012 if b in air else 0))
            data.extend((x, -x))
    return data


def ranges(items):
    return [(s["start"], s["end"]) for s in items]


class DetectionTests(unittest.TestCase):
    def test_padded_room_tone_breath_and_click_do_not_bridge_the_gap(self):
        notes = [(20, 72, .19), (91, 92, .77), (110, 119, .12)]
        levels = takes.energy(signal(150, notes, .03, range(77, 88)))
        spans, measures = takes.detect(levels, 320, None)
        self.assertEqual(spans, [[20, 72], [110, 119]])
        self.assertEqual(measures["shortBursts"], 1)
        self.assertTrue(-38 < measures["quietDbfs"] < -34)
        empty = signal(150, [notes[1]], .001, range(30, 59))
        self.assertEqual(takes.detect(takes.energy(empty), 320, None)[0], [])

    def test_exact_pause_start_and_partial_last_block(self):
        notes = [(0, 9, .4), (40, 49, .4), (81, 90, .4)]
        samples = signal(90, notes)[:-takes.HOP]
        report, draft = takes.draft(samples, ["a", "b"], Fraction(100), 90)
        self.assertEqual(ranges(draft["cues"]), [(0, 49), (81, 90)])
        self.assertEqual(report["segments"][-1]["sourceEnd"], .895)
        self.assertEqual(takes.detect(takes.energy(samples), 300, None)[0],
                         [[0, 9], [40, 49], [81, 90]])

    def test_no_contrast_and_manual_threshold(self):
        for amp in (0, .08):
            take = signal(120, [(0, 120, amp)])
            report, draft = takes.draft(take, ["a"], Fraction(25), 30)
            self.assertEqual(report["status"], "count_mismatch")
            self.assertIsNone(draft)
        report, draft = takes.draft(take, ["a"], Fraction(25), 30, threshold=-32)
        self.assertEqual(ranges(draft["cues"]), [(0, 30)])
        self.assertFalse(report["detection"]["automatic"])

    def test_single_phrase_in_digital_silence_and_minimum_activity(self):
        for ticks, expected in ((5, []), (6, [[15, 21]]), (40, [[15, 55]])):
            samples = signal(70, [(15, 15 + ticks, .12)])
            self.assertEqual(takes.detect(takes.energy(samples), 320, None)[0], expected)

    def test_fractional_fps_and_quiet_take(self):
        samples = signal(555, [(13, 142, .002), (330, 555, .0008)], .0001)
        report, draft = takes.draft(samples, ["a", "b"], Fraction(30000, 1001), 200, at=5)
        self.assertEqual(draft["fps"], "30000/1001")
        self.assertEqual(ranges(draft["cues"]), [(9, 48), (104, 171)])
        self.assertAlmostEqual(report["segments"][1]["durationSeconds"], 67 * 1001 / 30000, places=5)


class TakeCliTests(unittest.TestCase):
    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        self.folder = Path(root.name) / "一 段"
        self.folder.mkdir()
        self.plan = dict(width=1280, height=720, fps=25, audio="required",
                         shots=[dict(id="a", frames=80, expect="Two phrases")],
                         captions=dict(file="draft/captions.json"))
        self.lines = self.folder / "lines.txt"
        self.lines.write_text("  甲 & 乙\n\n短句。\n", encoding="utf-8-sig")
        samples = signal(300, [(0, 12, .3), (50, 150, .25), (195, 245, .2)])
        pcm = array("h", (round(x * 32767) for x in samples))
        if sys.byteorder != "little":
            pcm.byteswap()
        with wave.open(str(self.folder / "dry.wav"), "wb") as wav:
            wav.setparams((2, 2, takes.RATE, 0, "NONE", "NONE"))
            wav.writeframes(pcm.tobytes())

    def cli(self, target, status, *extra, reason=""):
        (self.folder / "plan.json").write_text(json.dumps(self.plan), encoding="utf-8")
        cmd = [sys.executable, SCRIPTS / "takes.py", "plan.json", "dry.wav",
               "lines.txt", "--out", target, *extra]
        result = subprocess.run(cmd, cwd=self.folder, capture_output=True, text=True)
        self.assertEqual(result.returncode, status, result.stderr)
        self.assertIn(reason, result.stderr)
        self.assertNotIn("Traceback", result.stderr)
        path = self.folder / target
        if status == 1:
            self.assertEqual(list(path.iterdir()), [path / "report.json"])
        if status != 2:
            return json.loads((path / "report.json").read_text(encoding="utf-8"))

    def test_trim_place_and_round_ties_forward_then_export(self):
        report = self.cli("draft", 0, "--from", "5", "--at", "4")
        self.assertEqual(ranges(report["segments"]), [(12, 37), (48, 60)])
        self.assertEqual([s["sourceStart"] for s in report["segments"]], [.5, 1.95])
        self.assertEqual([s["frames"] for s in report["segments"]], [25, 12])
        out = self.folder / "sidecars"
        result = captions.prepare(self.plan, self.folder, out)
        self.assertEqual(ranges(result["cues"]), ranges(report["segments"]))
        self.assertIn("甲 &amp; 乙", (out / "captions.vtt").read_text(encoding="utf-8"))
        self.assertIn("00:00:00,480 --> 00:00:01,480", (out / "captions.srt").read_text())
        self.assertIn("caption_short", {w["code"] for w in result["warnings"]})

    def test_mismatch_in_either_direction_writes_only_times(self):
        for count in (1, 4):
            self.lines.write_text("private\n" * count)
            report = self.cli(str(count), 1, reason="count_mismatch")
            self.assertEqual((report["lineCount"], report["segmentCount"]), (count, 3))
            self.assertNotIn("private", json.dumps(report))

    def test_retry_with_a_longer_pause_and_manual_gate(self):
        self.cli("first", 1, reason="count_mismatch")
        self.cli("first", 2, "--pause-ms", "400", reason="fresh output")
        self.assertFalse((self.folder / "first/captions.json").exists())
        report = self.cli("retry", 0, "--pause-ms", "400", "--threshold-db", "-35")
        self.assertEqual(ranges(report["segments"]), [(0, 38), (49, 61)])
        self.assertEqual(report["detection"]["thresholdDbfs"], -35)

    def test_outside_edit_and_zero_frames_do_not_guess(self):
        self.cli("over", 1, "--from", "5", "--at", "40", reason="outside_edit")
        self.plan["fps"] = 1
        self.lines.write_text("one\ntwo\nthree")
        self.cli("empty", 1, reason="frame_collapse")

    def test_bad_arguments_files_and_protected_paths(self):
        for flag, value in (("--at", "80"), ("--from", "-1"), ("--threshold-db", "NaN"),
                            ("--pause-ms", "0"), ("--threshold-db", "-99")):
            with self.subTest(flag=flag, value=value):
                self.cli("bad", 2, flag, value, reason=flag)
        self.cli("bad", 2, "--from", "90", reason="No valid audio")
        (self.folder / "link").symlink_to("missing")
        for name in ("lines.txt", "link", "."):
            self.cli(name, 2, reason="fresh output")
        self.assertIn("短句", self.lines.read_text(encoding="utf-8"))
        for invalid in ("\n ", "<b>bold</b>", "null\x00"):
            self.lines.write_text(invalid)
            self.cli("bad", 2)
        self.lines.write_text("one")
        (self.folder / "dry.wav").write_bytes(b"corrupt")
        self.cli("bad", 2, reason="ffmpeg failed")
        (self.folder / "dry.wav").rename(self.folder / "invalid")
        self.cli("bad", 2, reason="Missing local audio")
        self.plan["fps"] = "1/0"
        self.cli("bad", 2)
        self.assertFalse((self.folder / "bad").exists())


if __name__ == "__main__":
    unittest.main()

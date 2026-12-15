"""Exercise narration cues, overlapping edits, stereo routing and legacy mixes."""
from array import array
from fractions import Fraction
import math
from pathlib import Path
import sys
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import sound


HOP = sound.RATE // 100
HALF = 20 * math.log10(2)


def signal(blocks, windows, pulse=(0., .2), idle=(0., 0.)):
    data = array("f", idle) * (blocks * HOP)
    for start, end in windows:
        data[start*HOP*2:end*HOP*2] = array("f", pulse) * ((end - start) * HOP)
    return data


class CurveTests(unittest.TestCase):
    def test_hold_between_words_and_release_during_pause(self):
        music = array("f", (1, .5)) * (40 * HOP)
        voice = signal(40, [(10, 12), (14, 16), (30, 31)], idle=(0., .001))
        settings = dict(attack=2, hold=2, release=4, depthDb=HALF)
        report = sound.duck_music(music, voice, Fraction(100), settings)
        self.assertEqual(report["fullReductionSeconds"], [[.1, .18], [.3, .33]])
        for block, level in ((8, 1), (9, .75), (10, .5), (13, .5), (18, .5), (20, .75),
                             (22, 1), (27, 1), (29, .75), (30, .5), (37, 1)):
            i = block * HOP * 2
            self.assertAlmostEqual(music[i], level)
            self.assertAlmostEqual(music[i+1], voice[i+1] + .5 * level)

    def test_short_gap_crosses_smoothly(self):
        music = array("f", (1, .5)) * (20 * HOP)
        voice = signal(20, [(4, 6), (9, 12)])
        settings = dict(attack=4, hold=0, release=4, depthDb=HALF)
        sound.duck_music(music, voice, Fraction(100), settings)
        left = music[::2]
        self.assertGreater(max(left[6 * HOP:9 * HOP]), .6)
        self.assertLess(max(left[6 * HOP:9 * HOP]), .7)
        self.assertLess(max(abs(a-b) for a, b in zip(left, left[1:])), .001)

    def test_zero_ramps_and_phase_cancellation(self):
        music = array("f", (1, 1)) * (8 * HOP)
        voice = signal(8, [(0, 2), (7, 8)], pulse=(.25, -.25))
        sound.duck_music(music, voice, Fraction(30), dict(attack=0, hold=0, release=0, depthDb=HALF))
        self.assertEqual(music[:2].tolist(), [.75, .25])
        self.assertEqual(music[4*HOP:4*HOP+2].tolist(), [1, 1])
        self.assertEqual(music[-2:].tolist(), [.75, .25])

    def test_frame_lengths_at_fractional_rate(self):
        rate = Fraction(30000, 1001)
        music = array("f", (1, 1)) * (100 * HOP)
        voice = signal(100, [(50, 54)])
        report = sound.duck_music(music, voice, rate, dict(attack=4, hold=3, release=2, depthDb=HALF))
        end = 54 * HOP + round(3 * sound.RATE / rate)
        self.assertAlmostEqual(report["fullReductionSeconds"][0][1], end / sound.RATE)
        self.assertAlmostEqual(music[(50 * HOP - 3203)*2], .75, delta=.001)
        self.assertAlmostEqual(music[(end + 1602)*2], .75, delta=.001)

    def test_gate_and_settings_errors(self):
        music = array("f", (.5, .5)) * HOP
        voice = signal(1, [(0, 1)])
        for settings in (None, True, {"depthDb":-2}, {"thresholdDb":1}, {"depth":12},
                         {"hold":-1}, {"release":True}, {"attack":.2}, {"attack":float("nan")}):
            with self.subTest(settings=settings), self.assertRaises(ValueError):
                sound.duck_music(music, voice, Fraction(30), settings)
        with self.assertRaisesRegex(ValueError, "thresholdDb"):
            sound.duck_music(music, voice, Fraction(30), {"thresholdDb":-10})


class NarrationTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.plan = dict(width=320, height=180, fps=30, audio="required",
                         shots=[dict(id="a", frames=72, expect="Two voice edits")])
        self.bed = dict(file="bed.wav")
        self.reader = dict(file="voice.wav", role="voice")

    def source(self, name, sequence):
        audio = array("h")
        for frames, left, right in sequence:
            audio.extend(array("h", [left, right]) * (1600 * frames))
        if sys.byteorder != "little":
            audio.byteswap()
        sound.save_wav(self.root / name, audio)

    def mix(self, **options):
        return sound.compose(self.plan, dict(version=1, **options), self.root)

    def test_separate_edits_and_effects_bypass(self):
        self.source("bed.wav", [(72, 6000, 0)])
        self.source("voice.wav", [(5, 0, 0), (25, 0, 4000)])
        self.source("click.wav", [(2, 0, 1000)])
        tracks = [self.bed, dict(self.reader, at=10, frames=15),
                  dict(self.reader, at=50, frames=10, **{"from": 15}),
                  dict(file="click.wav", at=18, role="effect")]
        events = [dict(sound="click", at=52, pan=1)]
        fixed, report = self.mix(tracks=tracks, events=events, room=0)
        self.assertNotIn("ducking", report)
        legacy = [{k:v for k, v in t.items() if k != "role"} for t in tracks]
        old, _ = self.mix(tracks=legacy, events=events, room=0)
        self.assertEqual(old, fixed)
        dipped, report = self.mix(tracks=tracks, events=events, room=0, ducking={})
        self.assertEqual(dipped[1::2], fixed[1::2])
        self.assertEqual(len(report["ducking"]["fullReductionSeconds"]), 2)
        self.assertLess(dipped[35 * 3200], dipped[39 * 3200])
        self.assertLess(dipped[39 * 3200], dipped[44 * 3200])
        for f in (4, 44, 46):
            self.assertEqual(dipped[f * 3200], fixed[f * 3200])
        for f in (17, 22, 51, 56):
            self.assertAlmostEqual(dipped[f * 3200] / fixed[f * 3200], 10 ** (-10 / 20))

    def test_synth_music_and_room_tails_are_separate(self):
        self.source("voice.wav", [(72, 0, 4000)])
        music = [dict(sound="pad", at=0, frames=50), dict(sound="paper", at=36, role="music")]
        effects = [dict(sound="click", at=13), dict(sound="felt", at=20, frames=26, role="effect")]
        bed, _ = self.mix(events=music, room=.8)
        dry, _ = self.mix(tracks=[self.reader], events=effects, room=.8)
        combined, _ = self.mix(tracks=[self.reader], events=music+effects,
                               room=.8, ducking={"depthDb":HALF})
        error = max(abs(a * .5 + b - c) for a, b, c in zip(bed, dry, combined))
        self.assertLess(error, 1e-6)

    def test_reject_missing_or_silent_sources_and_bad_roles(self):
        self.source("bed.wav", [(72, 6000, 0)])
        self.source("silent.wav", [(72, 0, 0)])
        with self.assertRaisesRegex(ValueError, "voice"):
            self.mix(tracks=[self.bed], ducking={})
        with self.assertRaisesRegex(ValueError, "music"):
            self.mix(tracks=[self.reader], events=[dict(sound="click", at=2)], ducking={})
        with self.assertRaisesRegex(ValueError, "Missing local audio"):
            self.mix(tracks=[self.reader, self.bed], ducking={})
        with self.assertRaisesRegex(ValueError, "thresholdDb"):
            self.mix(tracks=[dict(file="silent.wav", role="voice"), self.bed], ducking={})
        for role in ("speech", [], False):
            with self.subTest(role=role), self.assertRaises(ValueError):
                self.mix(tracks=[dict(self.bed, role=role)], ducking={})
        with self.assertRaises(ValueError):
            self.mix(events=[dict(at=0, sound="ink", role="voice")])


if __name__ == "__main__":
    unittest.main()

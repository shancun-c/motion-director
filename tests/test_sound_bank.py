"""Musical and timing checks for the free reed, wheel pair and gust."""
import math
from pathlib import Path
import sys
import unittest

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import sound
from sound_bank import RATE, synth


class VoiceTests(unittest.TestCase):
    def test_previous_score_ids_stay_available(self):
        keys = "click latch swipe rise pivot room paper ink kick brush mallet ceramic felt bass pluck pad bow"
        self.assertTrue(set(keys.split()).issubset(sound.BANK))

    def test_short_extreme_and_repeatable_notes(self):
        for key in ("wind", "rail", "reed", "drop"):
            for hz, count in ((20, RATE // 240), (3200, RATE // 4)):
                with self.subTest(key=key, hz=hz, count=count):
                    signal = synth(key, hz, count, 19)
                    self.assertEqual(len(signal), count)
                    self.assertEqual((signal[0], signal[-1]), (0, 0))
                    self.assertTrue(all(map(math.isfinite, signal)))
                    self.assertAlmostEqual(max(map(abs, signal)), 1)
                    self.assertEqual(signal, synth(key, hz, count, 19))
                    self.assertNotEqual(signal, synth(key, hz, count, 20))

    def test_drop_has_a_main_impact_followed_by_smaller_returns(self):
        samples = synth("drop", 932, int(.42*RATE), 19)
        def peak(a,b):
            return max(map(abs, samples[int(a*RATE):int(b*RATE)]))
        self.assertAlmostEqual(peak(0,.05),1)
        self.assertGreater(peak(.07,.107),peak(.14,.18))
        self.assertGreater(peak(.14,.18),peak(.24,.38))
        self.assertLess(peak(.24,.38),.001)

    def test_both_axles_fit_the_selected_speed(self):
        for seconds in (.5, .9):
            count = int(seconds * RATE)
            data = synth("rail", 102, count, 24)
            # Each wheel produces a short bright strike over the lower rolling sound.
            edge = [abs(b-a) for a, b in zip(data, data[1:])]
            for start, stop in ((0, .05), (.18, .24)):
                peak = max(edge[int(start*count):int(stop*count)])
                self.assertGreater(peak, 3 * max(edge[int(.4*count):]))

    def test_air_and_pressure_swell(self):
        for key in ("wind", "reed"):
            data = synth(key, 220, RATE, 31)
            self.assertGreater(max(map(abs, data[RATE//4:3*RATE//4])),
                               2 * max(map(abs, data[:RATE//30])))

    def test_reed_holds_pitch(self):
        data = synth("reed", 220, RATE, 31)

        # A held reed should retain its fundamental between neighbouring semitones.
        def projection(hz):
            step = math.tau * hz / RATE
            return abs(sum(sample * complex(math.cos(i*step), math.sin(i*step))
                           for i, sample in enumerate(data[RATE//4:3*RATE//4])))

        self.assertGreater(projection(220), 5 * max(projection(207.65), projection(233.08)))

    def test_cues_keep_their_roles_under_speech(self):
        events = [dict(at=0, sound=key) for key in ("reed", "wind", "rail", "drop")]
        _, roles = sound.source_groups([], events)
        self.assertEqual(roles["music"], events[:1])
        self.assertEqual(roles["effect"], events[1:])


if __name__ == "__main__":
    unittest.main()

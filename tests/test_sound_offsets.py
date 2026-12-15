"""A track in a movie may start before or after the first picture."""
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"))
import sound
import study


class TrackClock(unittest.TestCase):
    def source(self, early=False):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        movie = Path(temp.name)/"pulses.mov"
        # Relative to video F0 the audible pulses are at .75 and 1.75 seconds.
        # The early track has one extra pulse before the first picture.
        pulses = "between(t,0.25,0.32)+between(t,1.25,1.32)"
        if early:
            pulses += "+between(t,2.25,2.32)"
        tones = f"aevalsrc='if({pulses},0.6*sin(2*PI*440*t),0)':s=48000:d={2.5 if early else 1.5}"
        delay = ["-itsoffset", "0.5"]
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", *(delay if early else []),
                        "-f", "lavfi", "-i", "color=blue:s=128x72:r=24:d=2",
                        *([] if early else delay), "-f", "lavfi", "-i", tones,
                        "-fps_mode:v", "passthrough", "-c:v", "mpeg4", "-c:a", "pcm_s16le", movie],
                       check=True)
        return movie

    def test_score_uses_audio_sample_zero_including_trim_and_last_pulse(self):
        movie = self.source()
        plan = dict(width=128, height=72, fps=24, audio="required",
                    shots=[dict(id="s", frames=48, expect="Keep both pulses")])
        for extra, count in (({}, 72000), ({"frames": 36}, 72000), ({"from": 12, "frames": 24}, 48000)):
            with self.subTest(extra=extra):
                track = dict(file=movie.name, role="voice", at=12, **extra)
                mix, report = sound.compose(plan, dict(version=1, tracks=[track]), movie.parent)
                self.assertEqual(report["tracks"][0]["samples"], count)
                expected = [18, 42] if "from" not in extra else [30]
                for frame in expected:
                    self.assertGreater(max(mix[frame*4000:(frame+1)*4000]), .1)

    def test_study_restores_the_offset_once_relative_to_video(self):
        for early in (False, True):
            with self.subTest(early=early):
                movie = self.source(early)
                info = study.probe(movie, 160)
                self.assertEqual(info["audioOffsetSeconds"], -.5 if early else .5)
                result = study.analyze_sound(movie, info, 24, 48)
                self.assertEqual([hit["frame"] for hit in result["onsets"]], [18, 42])


if __name__ == "__main__":
    unittest.main()

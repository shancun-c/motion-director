import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import wave

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import review


def plan():
    return dict(width=160, height=90, audio="required", fps=24, shots=[
        dict(id="a", frames=5, expect="Title"),
        dict(id="b", frames=7, expect="Hold"),
    ])


class PlanTests(unittest.TestCase):
    def test_cut_boundaries(self):
        _, total, points = review.timeline(plan())
        self.assertEqual(total, 12)
        self.assertEqual(list(points), [0, 2, 4, 5, 8, 11])

    def test_short_shots(self):
        p = plan()
        p["shots"][0]["frames"] = 1
        p["shots"][1]["frames"] = 2
        self.assertEqual(list(review.timeline(p)[2]), [0, 1, 2])

    def test_sampling_step_and_limit(self):
        self.assertEqual(list(review.timeline(plan(), 3)[2]), [0, 2, 3, 4, 5, 8, 11])
        p = plan()
        p["shots"][0]["frames"] = 1000000
        for step in (0, 1):
            with self.assertRaises(ValueError):
                review.timeline(p, step)

    def test_invalid_counts(self):
        for count in (True, 0, -1, 2.5, "five"):
            p = plan()
            p["shots"][0]["frames"] = count
            with self.subTest(count=count), self.assertRaises(ValueError):
                review.timeline(p)

    def test_invalid_settings(self):
        for change in ({"fps": 29.97}, {"width": 0}, {"audio": "mute"}, {"shots": []}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                review.timeline({**plan(), **change})

    def test_duplicate_ids(self):
        p = plan()
        p["shots"][1]["id"] = "a"
        with self.assertRaises(ValueError):
            review.timeline(p)


class WorkspaceTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / "片 段"
        self.root.mkdir()
        self.movie = self.root / "clip.mp4"
        self.output = self.root / "report"

    def make_movie(self, audio="sine", rate="24"):
        args = ["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                f"testsrc2=size=160x90:rate={rate}:duration=0.5"]
        if audio:
            args.extend(["-f", "lavfi", "-i", audio + "=duration=0.5", "-c:a", "aac"])
        subprocess.run([*args, "-c:v", "mpeg4", str(self.movie)], check=True)

    def check(self, p=None):
        return review.inspect(self.movie, p or plan(), self.output)

    def test_master_and_extracted_frames(self):
        self.make_movie()
        result = self.check()
        self.assertTrue(result["technical_pass"], result)
        self.assertEqual(result["editorial_review"], "pending")
        self.assertEqual(len(result["samples"]), 6)
        for sample in result["samples"]:
            self.assertAlmostEqual(sample["seconds"], sample["frame"]/24, places=5)
            self.assertTrue((self.output / sample["file"]).read_bytes().startswith(b"\x89PNG"))
        with self.assertRaises(ValueError):
            self.check()

    def test_fractional_rate(self):
        self.make_movie(audio=None, rate="24000/1001")
        result = self.check({**plan(), "fps": "24000/1001", "audio": "none"})
        self.assertTrue(result["technical_pass"], result)

    def test_wrong_layout_rate_and_length(self):
        self.make_movie()
        p = {**plan(), "fps": 30, "width": 90, "height": 160}
        p["shots"][1]["frames"] += 8
        result = self.check(p)
        self.assertFalse(result["technical_pass"])
        self.assertGreaterEqual(len(result["errors"]), 4)
        self.assertFalse(result["samples"])

    def test_missing_audio(self):
        self.make_movie(audio=None)
        self.assertFalse(self.check()["technical_pass"])

    def test_silent_audio(self):
        self.make_movie(audio="anullsrc")
        self.assertFalse(self.check()["technical_pass"])

    def test_unexpected_audio(self):
        self.make_movie()
        self.assertFalse(self.check({**plan(), "audio": "none"})["technical_pass"])

    def test_corrupt_input(self):
        self.movie.write_bytes(b"broken")
        with self.assertRaises(ValueError):
            self.check()

    def test_portrait_and_overwrite_protection(self):
        gsap = self.root / "fixture.js"
        gsap.write_text("// copy fixture")
        project = self.root / "study"
        args = [sys.executable, str(SCRIPTS / "starter.py"), str(project),
                "--portrait", "--gsap", str(gsap)]
        subprocess.run(args, check=True, capture_output=True)
        p = json.loads((project / "plan.json").read_text())
        self.assertEqual((p["width"], p["height"]), (720, 1280))
        with wave.open(str(project / "score.wav")) as wav:
            self.assertEqual(wav.getnframes(), 6*wav.getframerate())
        html = project / "index.html"
        html.write_text("saved changes")
        self.assertNotEqual(subprocess.run(args, capture_output=True).returncode, 0)
        self.assertEqual(html.read_text(), "saved changes")


if __name__ == "__main__":
    unittest.main()

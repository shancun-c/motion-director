"""Ensure the gallery, actual edit clocks and type files tell the same story."""
from itertools import accumulate
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/"tools"))
import premiere
from premiere import gallery, handoff, studio
import typebook


class PremiereTests(unittest.TestCase):
    def test_feature_shots_posters_and_credits(self):
        specs = studio.read(ROOT/"tools/premiere.json")
        self.assertEqual([s["id"] for s in specs],["upwind","homeward","signal"])
        installed = {c["id"] for c in gallery.library.catalog()["components"]}
        for spec in specs:
            folder = ROOT/"examples"/spec["id"]
            with self.subTest(film=spec["id"]):
                plan = studio.read(folder/"plan.json")
                self.assertTrue(handoff.bundled_type(folder,plan))
                self.assertEqual(handoff.plan_inputs(folder)[0],"studio")
                self.assertEqual(plan["fps"],30)
                clock = list(accumulate((s["frames"] for s in plan["shots"]),initial=0))
                self.assertEqual(clock[:-1],[n for n,zh,en in spec["chapters"] if zh and en])
                self.assertEqual(len(spec["stills"]),12)
                self.assertEqual(spec["stills"],sorted(set(spec["stills"])))
                self.assertTrue(0 <= spec["stills"][0] <= spec["stills"][-1] < clock[-1])
                self.assertIn(spec["poster"],spec["stills"])
                frames = [cue["frame"] for cue in spec["notes"]]
                self.assertEqual(len(frames),3)
                self.assertEqual(frames,sorted(set(frames)))
                self.assertTrue(set(frames)<=set(spec["stills"]))
                for note in spec["notes"]:
                    self.assertTrue(all(note[k].strip() for k in ("zh","name","detail","description")))
                self.assertTrue(set(spec["components"])<=installed)
                for lang,key in (("zh","zh"),("en","name")):
                    row = typebook.read("faces")[spec["titleFonts"][lang]]
                    self.assertTrue(typebook.covers(row,spec[key]))
                for face in plan["fonts"]:
                    meta,_=studio.font_assets.examine(face,(folder/face["file"]).read_bytes())
                    self.assertEqual(meta["sha256"],typebook.read("faces")[face["id"]]["sha256"])

    def test_cache_is_never_silently_reused_or_overwritten(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            with self.assertRaisesRegex(ValueError,"fresh"):
                premiere.build(root/"cache",root)
            with self.assertRaisesRegex(ValueError,"Missing"):
                premiere.build(root/"cache",root/"output")
            with self.assertRaisesRegex(ValueError,"positive worker"):
                premiere.build(root/"cache",root/"output",workers=0)
            self.assertFalse((root/"output").exists())


if __name__=="__main__":
    unittest.main()

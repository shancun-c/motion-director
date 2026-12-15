"""Review should keep timed-text diagnostics, even for a single bad frame."""
import copy
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"))
import captions
import qc_captions
import review


def box(i, text, row=1):
    return dict(id=f"md-caption-{i}-{row}", text=text, x=58, y=75+row*14, w=145, h=13, allow_overlap=True)


class CaptionReview(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.plan = dict(width=320, height=180, fps=24, audio="none",
                         shots=[dict(id="a", frames=24, expect="Read a bilingual label")],
                         captions=dict(file="words.json", size=42, maxCps=25))
        src = dict(version=1, fps="24", cues=[
            dict(start=1, end=15, text="回声 Echo"),
            dict(start=17, end=21, text="嗯。")])
        (self.root/"words.json").write_text(json.dumps(src), encoding="utf8")
        self.layout = dict(width=320, height=180, frames=[])
        self.track = self.layout["caption_track"] = captions.prepare(self.plan, self.root, self.root/"draft")
        for f in range(24):
            rows = [box(1, "回声"), box(1, "Echo", 2)] if 1 <= f < 15 else []
            if 17 <= f < 21:
                rows.append(box(2, "嗯。"))
            self.layout["frames"].append(dict(frame=f, boxes=rows))

    def scan(self):
        self.audit = review.Audit(self.plan, 24)
        return review.check_layout(self.layout, self.audit)["captions"]

    def test_reflow_and_short_window(self):
        result = self.scan()
        self.assertEqual([r["matched"] for r in result["cues"]], [14, 4])
        self.assertEqual(result["preparation_warnings"], 1)
        warning, = self.audit.warnings
        self.assertEqual((warning["code"], warning["frame"], warning["end_frame"]), ("caption_short", 17, 21))
        self.assertEqual(warning["subjects"], ["md-caption-2-1"])
        self.assertFalse(qc_captions.same_copy("black bird", ["blackbird"]))
        self.assertTrue(qc_captions.same_copy("white bird", ["white", "bird"]))
        self.assertTrue(qc_captions.same_copy("云开雨霁", ["云开", "雨霁"]))

    def test_one_wrong_missing_and_lingering_row(self):
        frames = self.layout["frames"]
        frames[4]["boxes"][0]["text"] = "无声"
        frames[6]["boxes"] = []
        frames[7]["boxes"] = []
        frames[12]["boxes"][1]["id"] = "md-caption-1-3"
        frames[15]["boxes"] = [box(1, "回声 Echo"), box(2, "嗯。")]
        data = self.scan()
        self.assertEqual(data["unexpected"], 1)
        self.assertEqual(data["cues"][0]["status"], "failed")
        self.assertEqual(data["cues"][0]["matched"], 10)
        found = [(item["code"], item["frame"], item["end_frame"]) for item in self.audit.warnings]
        self.assertIn(("caption_missing", 6, 8), found)
        self.assertIn(("caption_mismatch", 4, 5), found)
        self.assertIn(("caption_mismatch", 12, 13), found)
        self.assertIn(("caption_extra", 15, 16), found)

    def test_browser_reflow_above_the_limit(self):
        self.plan["captions"]["maxLines"] = self.track["maxLines"] = 1
        self.scan()
        over = [w for w in self.audit.warnings if w["code"] == "caption_reflow"]
        self.assertEqual([(w["frame"], w["end_frame"]) for w in over], [(1, 15)])

    def test_sidecar_does_not_expect_onscreen_text(self):
        self.plan["captions"]["mode"] = "sidecar"
        self.layout["caption_track"] = captions.prepare(self.plan, self.root, self.root/"subs")
        for row in self.layout["frames"]:
            row["boxes"] = []
        data = self.scan()
        self.assertEqual([c["status"] for c in data["cues"]], ["sidecar", "sidecar"])
        self.assertEqual([w["code"] for w in self.audit.warnings], ["caption_short"])
        self.layout["frames"][20]["boxes"].append(box(2, "嗯。"))
        self.assertEqual(self.scan()["unexpected"], 1)

    def test_bad_settings_warning_and_ranges(self):
        for bad in [dict(mode="burn"), dict(version=True), dict(fps="30"), dict(frames=22),
                    dict(cues=self.track["cues"][::-1]), dict(cues=None), dict(warnings=[{}]),
                    dict(warnings=[dict(self.track["warnings"][0], frame=4)]),
                    dict(warnings=[dict(self.track["warnings"][0], code="custom")])]:
            with self.subTest(bad=bad):
                self.layout["caption_track"] = {**self.track, **bad}
                with self.assertRaises(ValueError):
                    self.scan()

    def test_sparse_layout_does_not_imply_all_frames_were_checked(self):
        self.layout["frames"] = self.layout["frames"][0:10:2]
        data = self.scan()
        self.assertEqual([c["status"] for c in data["cues"]], ["partial", "unchecked"])
        self.assertEqual([w["code"] for w in self.audit.warnings], ["caption_short"])

    def test_master_evidence_includes_boundaries_and_shows_coverage(self):
        file = self.root/"slate.mp4"
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-f", "lavfi", "-i",
                        "color=orange:s=320x180:r=24:d=1", "-c:v", "libx264", file], check=True)
        report = review.inspect(file, self.plan, self.root/"full", layout=self.layout, evidence=True)
        self.assertTrue({1, 14, 16, 17, 18, 19, 20, 21} <= {s["frame"] for s in report["samples"]})
        self.assertEqual(report["layout"]["captions"]["cues"][1]["matched"], 4)
        self.assertIn("caption_short", (self.root/"full"/"notes.md").read_text(encoding="utf-8"))
        short = copy.deepcopy(self.layout)
        short["frames"].pop(18)
        for directory, layout in [("gap", short), ("legacy", None)]:
            report = review.inspect(file, self.plan, self.root/directory, layout=layout)
            self.assertIn("caption_coverage", {w["code"] for w in report["warnings"]})

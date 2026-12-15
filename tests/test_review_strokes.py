"""Conservative local stroke checks on real, deliberately altered CFR masters."""
from base64 import b64encode
from fractions import Fraction
from pathlib import Path
from struct import pack
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import review
from qc_layout import Audit, check_layout
from qc_strokes import compare_box, parse_pairs, planes, stroke_analysis, usable


def plan(mode="all"):
    return dict(width=320, height=180, fps=30, audio="none",
                shots=[dict(id="hold", frames=18, expect="Keep 三 readable")],
                qc=dict(strokes=mode, reads=[dict(id="copy", text="三", start=0, end=18)]))


def pair(x=90, y=54, dx=0, dy=3, ink=30, paper=230):
    return pack("<HHbbBB", x, y, dx, dy, ink, paper)


def label(raw):
    ink = dict(pixels=162, faint=0, weak=0)
    if raw is not None:
        ink["pairs"] = b64encode(raw).decode("ascii")
    return dict(id="copy", text="三", x=86, y=50, w=24, h=24, ink=ink)


def layout(indices, grid=()):
    # Three 18 × 3 bars in a single 40 × 45 source cell.
    raw = b"".join(pair(x, y) for y in (54, 61, 68) for x in range(90, 103, 3))
    rgb = bytearray([230]*8*4*3)
    rgb[30:33] = bytes([230 - round(200*162/1800)]*3)
    doc = dict(width=320, height=180, frames=[])
    if grid:
        doc["grid"] = [8, 4]
    for n in range(18):
        row = dict(frame=n, boxes=[label(raw if n in indices else None)])
        if n in grid:
            row["rgb"] = b64encode(rgb).decode("ascii")
        doc["frames"].append(row)
    return doc


class StrokeRules(unittest.TestCase):
    def test_opt_in_needs_approved_windows_and_absolute_pixel_coordinates(self):
        for mode in (None, "", "sampled", 0, 1, {}, []):
            with self.subTest(mode=mode), self.assertRaisesRegex(ValueError, "qc.strokes"):
                review.timeline(plan(mode))
        with self.assertRaisesRegex(ValueError, "qc.reads"):
            review.timeline(dict(plan(), qc={"strokes": True}))
        with self.assertRaisesRegex(ValueError, "16-bit"):
            review.timeline(dict(plan(), width=65537))
        for mode in (False, True, "all"):
            self.assertEqual(review.timeline(plan(mode))[1], 18)
        audit = Audit(plan(False), Fraction(30))
        self.assertNotIn("stroke_reference_frames", check_layout(layout(range(18)), audit))
        self.assertFalse(audit.strokes)

    def test_inline_points_reject_paths_duplicates_invalid_luma_and_out_of_bounds(self):
        good = pair(90, 54, -2, 0, 94, 30)
        self.assertEqual(parse_pairs(label(good), 0, plan())[0], good)
        for value in ("../some-file", "data:binary;base64,AA==", "_", "测", "A"*2049, [], None):
            box = label(None)
            box["ink"]["pairs"] = value
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "ink.pairs"):
                parse_pairs(box, 8, plan())
        for raw in (b"?", good+good, pair(x=85), pair(x=110), pair(y=72), pair(dx=-5),
                    pair(dy=1), pair(paper=93), pair(0, 0), pair(319, 179)):
            with self.subTest(raw=raw), self.assertRaisesRegex(ValueError, "ink.pairs"):
                parse_pairs(label(raw), 5, plan())
        self.assertFalse(usable(pair()+pair(95), 12))
        self.assertFalse(usable(pair()+pair(110)+pair(130), 12))

    def test_local_contrast_threshold_polarity_jitter_and_isolated_points(self):
        raw = b"".join(pair(x, 3) for x in range(3, 18, 3))

        def loss(levels, shift=0):
            grey = bytearray([230]*240)
            for x, delta in zip(range(3, 18, 3), levels):
                grey[3*20+x+shift] = 230-delta
            return compare_box(grey, 20, 12, raw, 12)

        self.assertEqual(loss([81]*5), (0, None))
        self.assertEqual(loss([200]*5, 1), (0, None))
        self.assertEqual(loss([0, 200, 0, 200, 200]), (2, None))
        lost, issue = loss([80, 80, 80, 200, 200])
        self.assertEqual((lost, issue["nearby"], issue["retained"]), (3, 5, .4))
        # A bright stroke on dark paper also survives. Reverse polarity still loses.
        light = b"".join(pair(x, 3, ink=230, paper=30) for x in (3, 6, 9))
        plane = bytearray([30]*240)
        plane[60:80] = bytes([230]*20)
        self.assertEqual(compare_box(plane, 20, 12, light, 12), (0, None))
        self.assertEqual(compare_box(plane, 20, 12, raw, 12)[0], 5)

    def test_missing_or_too_sparse_origin_never_counts_as_master_coverage(self):
        for mode, gaps in ((True, [[0, 1], [9, 10], [17, 18]]), ("all", [[0, 18]])):
            audit = Audit(plan(mode), Fraction(30))
            doc = layout([])
            doc["frames"][9]["boxes"] = [label(pair())]
            source = check_layout(doc, audit)
            self.assertEqual(source["reads"][0]["status"], "matched")
            self.assertEqual(source["stroke_reference_boxes"], 1)
            self.assertEqual(audit.warnings, [])
            with patch("qc_strokes.Popen") as launch:
                report = stroke_analysis(None, audit, review.selection)
                launch.assert_not_called()
            self.assertEqual((report["frames"], report["boxes"], report["pairs"]), (0, 0, 0))
            self.assertEqual(report["windows"][0]["unchecked"], gaps)
            warning, = audit.warnings
            self.assertEqual((warning["code"], warning["severity"]), ("stroke_coverage", "minor"))


class LocalMaster(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def encode(self, altered):
        result = self.root / ("altered.mp4" if altered else "master.mp4")
        planes = bytearray()
        for frame in range(18):
            picture = bytearray([230]*(320*180))
            for y in (54, 61, 68):
                shade = 30
                if altered and frame == 5:
                    shade = 230
                elif altered and y == 61 and 8 <= frame < 12:
                    shade = 195
                for row in (y-1, y, y+1):
                    start = row*320+88
                    picture[start:start+18] = bytes([shade]*18)
            planes.extend(picture)
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-f", "rawvideo",
                        "-s", "320x180", "-r", "30", "-pix_fmt", "gray", "-i", "pipe:0",
                        "-c:v", "mpeg4", "-q:v", "2", "-pix_fmt", "yuv420p", result],
                       check=True, input=planes)
        return result

    def test_real_erasure_and_faded_bar_escape_grid_but_leave_a_local_warning(self):
        source = layout(range(18), range(18))
        for altered in (False, True):
            out = self.root / ("altered" if altered else "clean")
            result = review.inspect(self.encode(altered), plan(), out, layout=source, evidence=True)
            self.assertTrue(result["technical_pass"])
            self.assertEqual(result["editorial_review"], "pending")
            self.assertEqual(result["reads"][0]["status"], "matched")
            grid = result["video_analysis"]["reference"]
            self.assertEqual(grid["outliers"] + grid["box_outliers"], [])
            probes = result["video_analysis"]["strokes"]
            self.assertEqual((probes["boxes"], probes["frames"], probes["pairs"]), (18, 18, 270))
            self.assertEqual(probes["windows"][0]["ranges"], [[0, 18]])
            expected = [5, 8, 9, 10, 11] if altered else []
            self.assertEqual([item["frame"] for item in probes["outliers"]], expected)
            flags = [(w["code"], w["frame"], w["end_frame"]) for w in result["warnings"]]
            self.assertEqual(flags, [("stroke_loss", 5, 6), ("stroke_loss", 8, 12)] if altered else [])
            if altered:
                self.assertTrue({5, 8, 9, 11} <= {s["frame"] for s in result["samples"]})
                self.assertIn("5 suspect boxes", (out/"notes.md").read_text(encoding="utf-8"))
                self.assertIn("yellow outline", (out/"index.html").read_text(encoding="utf-8"))

    def test_sampled_mode_preserves_gaps_and_reports_absent_grid_anchor(self):
        movie = self.encode(True)
        doc = layout([0, 9, 17], [0, 5, 9, 17])
        result = review.inspect(movie, plan(True), self.root/"sampled", layout=doc, deep=True)
        probe = result["video_analysis"]["strokes"]
        self.assertEqual(probe["mode"], "sampled")
        window, = probe["windows"]
        self.assertEqual(window["ranges"], [[0, 1], [9, 10], [17, 18]])
        self.assertEqual(window["unchecked"], [[5, 6]])
        self.assertEqual([item["frame"] for item in probe["outliers"]], [9])
        self.assertEqual([(w["code"], w["frame"], w["end_frame"]) for w in result["warnings"]],
                         [("stroke_coverage", 5, 6), ("stroke_loss", 9, 10)])
        with self.assertRaisesRegex(ValueError, "Missing stroke comparison frame"):
            list(planes(movie, 320, 180, 19, {18}, review.selection))

    def test_media_failure_and_shallow_scan_skip_the_master_comparison(self):
        movie = self.encode(True)
        with patch("review.stroke_analysis") as scan:
            shallow = review.inspect(movie, plan(), self.root/"shallow", layout=layout(range(18)))
            bad = review.inspect(movie, dict(plan(), fps=24), self.root/"bad", evidence=True)
            self.assertFalse(bad["technical_pass"])
            self.assertFalse(bad["samples"])
            self.assertIsNone(shallow["video_analysis"])
            self.assertIsNone(bad["video_analysis"])
            scan.assert_not_called()


if __name__ == "__main__":
    unittest.main()

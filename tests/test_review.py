"""Review regressions with locally generated, explicitly timed faults."""
from base64 import b64encode
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import shutil
from types import SimpleNamespace
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import review
from qc_layout import Audit, check_layout
from qc_media import cue_matches, measurements, undeclared
from qc_report import prepare, page


def plan(*lengths, **fields):
    base = dict(width=160, height=90, fps=30, audio="none", shots=[
        dict(id=f"shot-{i}", frames=length, expect=f"Frame marker {i}")
        for i, length in enumerate(lengths)
    ])
    return {**base, **fields}


def frame(number, *boxes, **extra):
    return dict(frame=number, boxes=list(boxes), **extra)


def layout(*records):
    return dict(width=160, height=90, frames=list(records))


def box(name, **extra):
    return dict(id=name, **{"x": 12, "y": 10, "w": 40, "h": 16, **extra})


def region(name, start, end, maximum=1):
    return dict(id=name, x=104, y=64, w=104, h=52, start=start, end=end,
                max_hold_frames=maximum)


class ReviewPlanTests(unittest.TestCase):
    def test_desk_escapes_custom_title_and_untrusted_strings_once(self):
        title='</script><script>PROJECT_JSON REPORT_JSON REVIEW_SCRIPT</script>'
        report={"video":title,"samples":[],"technical_pass":False}
        result=page(report,{},title)
        for name,expected in [("project",title),("report",dict(report,guides={}))]:
            token=f'<script id="{name}" type="application/json">'
            self.assertEqual(result.count(token),1)
            self.assertEqual(json.loads(result.split(token)[1].split("</script>")[0]),expected)
        self.assertNotIn(title,result)
        self.assertIn("motion-director/frame-notes-1",result)
        self.assertIn("default-src 'none'",result)
        self.assertNotIn("<script src=",result)

    def test_text_rules_require_exact_nonempty_words_and_disjoint_windows_per_id(self):
        first = dict(id="price", text="100", start=1, end=3)
        second = dict(first, start=3, end=5, text="80")
        for reads in (True, {}, None, [None], [dict(first, id=" ")], [dict(first, text="")],
                      [dict(first, text=False)], [dict(first, text=100)], [dict(first, text="  ")],
                      [dict(first, start=False)], [dict(first, end=4.0)], [dict(first, end=7)],
                      [dict(first, start=-1)], [dict(first, end=1)], [dict(first, end=0)],
                      [first, first], [dict(second, start=2), first], [dict(first, end=6), second]):
            with self.subTest(reads=reads), self.assertRaisesRegex(ValueError, "qc.reads"):
                review.timeline(plan(6, qc={"reads": reads}))
        rules = [second, dict(first, id="unit", text="元"), first]
        p = plan(6, qc={"reads": rules})
        audit = Audit(p, review.timeline(p)[0])
        doc = layout(frame(0), frame(1, box("price", text="100"), box("unit", x=80, text="元")),
                     frame(2, box("unit", x=80, text="元"), box("price", text="100")),
                     frame(3, box("price", text="80")), frame(4, box("price", text="80")), frame(5))
        results = check_layout(doc, audit)["reads"]
        self.assertEqual(audit.warnings, [])
        self.assertEqual([r["start"] for r in results], [3, 1, 1])
        self.assertTrue(all(r["status"] == "matched" and r["matched"] == r["checked"] == 2
                            and not r["unchecked"] for r in results))
        for qc in ({}, {"reads": []}):
            self.assertNotIn("reads", check_layout(doc, Audit(plan(6, qc=qc), Fraction(30))))

    def test_text_mismatches_group_across_cuts_without_bridging_gaps(self):
        wanted = "教学模拟   /   初始值 100"
        rule = dict(id="source", text=wanted, start=1, end=15)
        p = plan(3, 12, fps="30000/1001", qc={"reads": [rule]})
        audit = Audit(p, review.timeline(p)[0])
        correct = box("source", text=wanted)
        spacing = "教学模拟 / 初始值 100"
        doc = layout(frame(0), frame(1, correct), frame(2, box("source", text=spacing)),
                     frame(3, box("source", text="初始值 99")), frame(4, box("other", text=wanted)),
                     frame(5, box("source")), frame(6, box("source", text="")), frame(7, correct),
                     frame(9, box("source", text=wanted+" ")), frame(10, box("source", text=wanted+"元")),
                     frame(13, box("source", text=100)), frame(14, correct))
        result, = check_layout(doc, audit)["reads"]
        self.assertEqual(result, dict(rule, checked=11, matched=3, missing=4, mismatched=4,
                                      unchecked=[[8, 9], [11, 13]], status="failed"))
        self.assertEqual([(w["code"], w["frame"], w["end_frame"]) for w in audit.warnings], [
            ("read_mismatch", 2, 4), ("read_missing", 4, 7), ("read_mismatch", 9, 11),
            ("read_missing", 13, 14)])
        first = audit.warnings[0]
        self.assertEqual((first["expected"], first["first_text"]), (wanted, spacing))
        self.assertIn("character 6 (U+0020 → U+002F)", first["message"])
        self.assertIn("end of text → U+0020", audit.warnings[2]["message"])
        self.assertEqual((first["seconds"], first["end_seconds"]), (.066733, .133467))
        self.assertTrue(all(w["severity"] == "major" and w["subjects"] == ["source"]
                            for w in audit.warnings))

    def test_sparse_board_checks_only_the_observed_frames_and_reports_unknown_ranges(self):
        from boards import evaluate
        n = 10**9
        first = dict(id="title", text="A", start=0, end=n)
        second = dict(id="unit", text="元", start=4, end=9)
        p = plan(n, qc={"reads": [first, second]})
        seen = box("title", text="A")
        doc = layout(frame(1, seen), frame(2, seen), frame(n-2, seen))
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "layout.json"
            path.write_text(json.dumps(doc), encoding="utf-8")
            board = evaluate(p, path)
        partial, unseen = board["coverage"]["reads"]
        self.assertEqual(partial, dict(first, status="partial", checked=3, matched=3,
                                       missing=0, mismatched=0, unchecked=[[0, 1], [3, n-2], [n-1, n]]))
        self.assertEqual(unseen, dict(second, status="unchecked", checked=0, matched=0,
                                      missing=0, mismatched=0, unchecked=[[4, 9]]))
        self.assertEqual(board["warnings"], [])

    def test_ink_boundaries_and_missing_measurements_are_independent_of_registered_text(self):
        rule = dict(id="source", text="模拟", start=0, end=10)
        p = plan(10, qc={"reads": [rule]})
        audit = Audit(p, review.timeline(p)[0])
        counts = [(0, 0, 0), (100, 24, 49), (100, 24, 50), (100, 25, 50), (101, 26, 100),
                  (101, 25, 50), (101, 25, 51), None, (4, 1, 1), (3, 0, 1)]
        records = []
        for n, values in enumerate(counts):
            label = box("source", text="模拟")
            if values is not None:
                label["ink"] = dict(zip(("pixels", "faint", "weak"), values))
            records.append(frame(n, label))
        data = check_layout(layout(*records), audit)
        self.assertEqual((data["ink_boxes"], data["ink_unknown_boxes"]), (8, 1))
        self.assertEqual(data["reads"][0]["status"], "matched")
        self.assertEqual([(w["code"], w["frame"], w["end_frame"], w["severity"])
                          for w in audit.warnings], [
            ("ink_unknown", 0, 1, "minor"), ("ink_contrast", 2, 3, "minor"),
            ("ink_obscured", 3, 5, "major"), ("ink_contrast", 6, 7, "minor"),
            ("ink_obscured", 8, 9, "major")])
        self.assertEqual(audit.warnings[2]["first_ink"], dict(pixels=100, faint=25, weak=50))
        self.assertTrue(all(w["subjects"] == ["source"] for w in audit.warnings))
        without = check_layout(layout(frame(0, box("source", text="模拟"))), Audit(p, Fraction(30)))
        self.assertNotIn("ink_boxes", without)
        self.assertNotIn("ink_unknown_boxes", without)

    def test_ink_rejects_partial_invalid_or_inconsistent_counts(self):
        good = dict(pixels=10, faint=2, weak=4)
        for ink in (None, [], {}, {"pixels": 10}, dict(good, faint=True), dict(good, pixels=10.0),
                    dict(good, weak="4"), dict(good, faint=-1), dict(good, pixels=0),
                    dict(good, faint=5), dict(good, weak=11)):
            with self.subTest(ink=ink), self.assertRaisesRegex(ValueError, "ink counts"):
                check_layout(layout(frame(0, box("title", ink=ink))), Audit(plan(1), Fraction(30)))

    def test_handles_both_sides_of_every_cut_with_a_one_frame_insert(self):
        rate, count, points = review.timeline(plan(12, 1, 12, fps="30000/1001"), handles=3)
        self.assertEqual((rate, count), (Fraction(30000, 1001), 25))
        self.assertEqual(list(points), [0, 6, 9, 10, 11, 12, 13, 14, 15, 19, 24])
        self.assertEqual(points[12]["shot"], "shot-1")
        for handles in (-1, True, 3.5, 10**10):
            with self.subTest(handles=handles), self.assertRaises(ValueError):
                review.timeline(plan(10**10, 2010), handles=handles)

    def test_invalid_rules_fail_before_rendering(self):
        cue = dict(id="start", frame=2)
        area = region("area", 0, 10)
        for qc in (None, {"safe": [0, 0, 0]}, {"safe": [0, .5, 0, .5]},
                   {"min_text_px": True}, {"holds": [[2, 2]]}, {"dark": [[-1, 5]]},
                   {"silence": [[0, 13]]}, {"max_true_peak_dbtp": float("nan")},
                   {"loudness_lufs": [-15, -19]}, {"cues": [cue, cue]},
                   {"cues": [dict(cue, frame=12)]}, {"cues": [dict(cue, tolerance=-1)]},
                   {"regions": [area]}, {"regions": ["bad"]}):
            with self.subTest(qc=qc), self.assertRaises(ValueError):
                review.timeline(plan(12, audio="required", qc=qc))
        with self.assertRaises(ValueError):
            review.timeline(plan(12, qc={"cues": [cue]}))
        for change in ({"end": 13}, {"start": -1}, {"w": 1}, {"h": 1.1},
                       {"y": True}, {"max_hold_frames": 0}, {"max_hold_frames": 10}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                review.timeline(plan(12, width=320, height=180, qc={"regions": [dict(area, **change)]}))

    def test_partial_overlapping_exceptions_leave_both_ends(self):
        self.assertEqual(list(undeclared(2, 30, [[12, 18], [9, 15], [26, 28]])),
                         [(2, 9), (18, 26), (28, 30)])

    def test_layout_timecodes_merge_only_adjacent_observations(self):
        p = plan(10, 10, fps="24000/1001", qc={"min_text_px": 12})
        audit = Audit(p, review.timeline(p)[0])
        boxes = [box("汉字", x=0, text="文字", size=9), box("mark", clipped=True)]
        data = check_layout(layout(frame(4, *boxes), frame(5, *reversed(boxes)),
                                   frame(8, *boxes), frame(12, shot="wrong")), audit)
        self.assertEqual(data["shot_samples"], {"shot-0": 3, "shot-1": 1})
        self.assertEqual((data["boxes"], data["identified_frames"], data["sized_boxes"]), (6, 1, 3))
        for code in ("unsafe", "small_text", "overlap", "clipped"):
            issues = [w for w in audit.warnings if w["code"] == code]
            self.assertEqual([(w["frame"], w["end_frame"]) for w in issues], [(4, 6), (8, 9)])
        mismatch, = [w for w in audit.warnings if w["code"] == "shot_mismatch"]
        self.assertEqual((mismatch["shot"], mismatch["seconds"]), ("shot-1", .5005))

    def test_intentional_overlap_and_edges_still_check_real_clipping(self):
        audit = Audit(plan(4), Fraction(30))
        doc = layout(frame(0, box("a", x=0, safe=False), box("b", allow_overlap=True)),
                     frame(1, box("a", x=0, safe=False), box("b", x=40)),
                     frame(2, box("outside", safe=False, allow_overlap=True, x=121)))
        check_layout(doc, audit)
        issue, = audit.warnings
        self.assertEqual((issue["code"], issue["frame"], issue["subjects"]), ("clipped", 2, ["outside"]))

    def test_stale_or_malformed_layout_rejected(self):
        for doc in (layout(), dict(layout(frame(0)), width=90, height=160),
                    layout(frame(1), frame(0)), layout(frame(1), frame(1)), layout(frame(2)),
                    layout(frame(0, box("same"), box("same"))), layout(frame(0, box("bad", h=0))),
                    layout(frame(0, box("bad", w=float("inf")))), layout(frame(1, box("b", safe="no")))):
            with self.subTest(doc=doc), self.assertRaises(ValueError):
                check_layout(doc, Audit(plan(2), Fraction(30)))

    def test_reference_grid_must_be_explicit_complete_and_decodable(self):
        sample = frame(0, rgb="A" * 16)
        for doc in (layout(sample), dict(layout(sample), grid=[1, 4]),
                    dict(layout(sample), grid=[2, 65]), dict(layout(frame(0)), grid=[2, 2]),
                    dict(layout(frame(0, rgb="_" * 16)), grid=[2, 2]),
                    dict(layout(frame(0, rgb="A" * 14 + "==")), grid=[2, 2])):
            with self.subTest(doc=doc), self.assertRaises(ValueError):
                check_layout(doc, Audit(plan(2), Fraction(30)))
        valid = check_layout(dict(layout(sample, frame(1)), grid=[2, 2]), Audit(plan(2), Fraction(30)))
        self.assertEqual(valid["reference_frames"], 1)

    def test_decoded_dimension_mismatch_blocks_extraction(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            movie = root / "synthetic.mp4"
            movie.write_bytes(b"probe fixture")
            header = dict(streams=[dict(codec_type="video", width=160,
                height=90, avg_frame_rate="10/1")], format=dict(duration="0.2"))
            for second in (dict(width=320, height=180), dict(width=160)):
                with self.subTest(second=second):
                    frames = [dict(width=160, height=90, best_effort_timestamp_time="0.0"),
                              dict(second, best_effort_timestamp_time="0.1")]
                    def run(*args, **kwargs):
                        obj = header if "-show_streams" in args else dict(frames=frames)
                        return SimpleNamespace(stdout=json.dumps(obj), stderr="")
                    with patch.object(review, "run", side_effect=run), \
                            patch.object(review, "extract", return_value=[]) as extract:
                        report = review.inspect(movie, plan(2, fps=10),
                                                root / ("report-" + str(second["width"])))
                    self.assertFalse(report["technical_pass"])
                    self.assertIn("frame 1", report["errors"][0])
                    self.assertEqual(report["samples"], [])
                    extract.assert_not_called()

    def test_measurements_reject_missing_fields_and_reordered_frames(self):
        for block in ("frame:", "frame:0 pts:0\n", "frame:1 pts:0\nq.x=60\n"):
            with self.subTest(block=block), self.assertRaises(ValueError):
                list(measurements(block, "q.", ["x"]))
        data = "frame:0   pts:-100  pts_time:-0.01\nq.x=60\n"
        self.assertEqual(list(measurements(data, "q.", ["x"])), [(-100, [60])])

    def test_diagnostic_cap_preserves_all_planned_frames_and_compacts_overlap(self):
        p = plan(1997, 2001)
        rate, _, points = review.timeline(p, step=2)
        self.assertEqual(len(points), 2000)
        before = list(points)
        audit = Audit(p, rate)
        for a, b in ((3, 5), (4, 5), (4, 6), (6, 7)):
            audit.add("full_scale", a, b, "Overload")
        item, = audit.warnings
        self.assertEqual((item["frame"], item["end_frame"]), (3, 7))
        details = prepare(Path(__file__), points, audit, {"regions": []}, None)
        self.assertGreater(details["omitted_samples"], 0)
        self.assertEqual(details["added_samples"], 0)
        self.assertEqual(list(points), before)

    def test_bright_click_over_a_bed_and_no_cue_in_a_sustained_note(self):
        p = plan(90, audio="required", qc={"cues": [dict(id="a", frame=30), dict(id="b", frame=72)]})
        audit = Audit(p, Fraction(30))
        windows = [(i/100, (i+1)/100, -10, -15, .03 if i == 100 else .001) for i in range(300)]
        first, last = cue_matches(audit, windows)
        self.assertEqual((first["delta_frames"], first["features"]), (0, ["bright"]))
        self.assertEqual((last["status"], last["detected_seconds"]), ("none", None))


def ffmpeg(*args, data=None):
    return subprocess.run(["ffmpeg", "-nostdin", "-v", "error", *args],
                          input=data, check=True, stdout=subprocess.PIPE).stdout


class MasterTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / "100% 实测"
        self.root.mkdir()
        self.out = self.root / "review"

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"),
                         "FFmpeg and ffprobe required for decoded geometry regression")
    def test_cli_rejects_resolution_change_even_when_all_frames_extract(self):
        for name, size in (("a", "160x90"), ("b", "320x180")):
            ffmpeg("-f", "lavfi", "-i", f"color=red:s={size}:r=10:d=1",
                   "-c:v", "libx264", "-g", "10", "-f", "mpegts", self.root / f"{name}.ts")
        inputs = self.root / "inputs.txt"
        inputs.write_text("file 'a.ts'\nfile 'b.ts'\n", encoding="ascii")
        mixed = self.root / "mixed.mp4"
        ffmpeg("-f", "concat", "-safe", "1", "-i", inputs, "-c", "copy", mixed)
        project = self.root / "plan.json"
        project.write_text(json.dumps(plan(20, fps=10)), encoding="utf-8")
        for flags in ([], ["--evidence"]):
            with self.subTest(flags=flags):
                out = self.root / ("deep" if flags else "basic")
                result = subprocess.run([sys.executable, SCRIPTS / "review.py", project, mixed,
                                         "--out", out, "--step", "1", *flags],
                                        capture_output=True, text=True)
                self.assertEqual(result.returncode, 1, result.stderr + result.stdout)
                report = json.loads((out / "report.json").read_text(encoding="utf-8"))
                self.assertFalse(report["technical_pass"])
                self.assertIn("frame 10", report["errors"][0])
                self.assertEqual(report["samples"], [])
                self.assertIsNone(report["video_analysis"])
                if flags:
                    self.assertTrue((out / "index.html").is_file())
        control = self.root / "control.mp4"
        ffmpeg("-f", "lavfi", "-i", "color=red:s=160x90:r=10:d=2",
               "-c:v", "mpeg4", control)
        passed = review.inspect(control, plan(20, fps=10), self.root / "control", step=1)
        self.assertTrue(passed["technical_pass"])
        self.assertEqual(len(passed["samples"]), 20)

    def test_read_plan_layout_and_master_report_distinguish_gaps_from_missing_text(self):
        rule = dict(id="label", text="批准  100", start=3, end=9)
        p = plan(15, qc={"reads": [rule]})
        doc = layout(frame(0), frame(4, box("label", text=rule["text"])), frame(7), frame(9))
        project, sidecar = self.root / "plan.json", self.root / "layout.json"
        project.write_text(json.dumps(p), encoding="utf-8")
        sidecar.write_text(json.dumps(doc), encoding="utf-8")
        movie = self.root / "test.mp4"
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x90:rate=30:duration=0.5", "-c:v", "mpeg4", movie)

        def run(*args):
            result = subprocess.run([sys.executable, SCRIPTS / "review.py", project, *args],
                                    capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stderr)
            return result.stdout

        self.assertIn("Supply --layout", run())
        preview = run("--layout", sidecar)
        self.assertIn("2/6 frames checked", preview)
        self.assertIn("read_missing", preview)
        self.assertNotIn("read_coverage", preview)
        output = run(movie, "--layout", sidecar, "--out", self.out, "--evidence")
        self.assertIn("read_coverage", output)
        result = json.loads((self.out / "report.json").read_text(encoding="utf-8"))
        self.assertTrue(result["technical_pass"])
        self.assertEqual(result["editorial_review"], "pending")
        self.assertEqual(result["reads"], [dict(rule, status="failed", checked=2, matched=1,
                                                missing=1, mismatched=0, unchecked=[[3,4], [5,7], [8,9]])])
        self.assertEqual([(w["code"], w["frame"], w["end_frame"]) for w in result["warnings"]],
                         [("read_coverage", 3, 4), ("read_missing", 7, 8)])
        self.assertTrue({3, 7, 8} <= {s["frame"] for s in result["samples"]})
        absent = review.inspect(movie, p, self.root / "absent")
        self.assertIsNone(absent["layout"])
        self.assertEqual(absent["reads"], [dict(rule, status="unchecked", checked=0, matched=0,
                                                missing=0, mismatched=0, unchecked=[[3, 9]])])
        warning, = absent["warnings"]
        self.assertEqual((warning["code"], warning["frame"], warning["end_frame"]),
                         ("read_coverage", 3, 9))
        self.assertNotIn("reads", review.inspect(movie, plan(15), self.root / "old"))

    def test_read_evidence_adds_endpoints_and_escapes_both_registered_and_approved_copy(self):
        movie = self.root / "test.mp4"
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x90:rate=30:duration=1", "-c:v", "mpeg4", movie)
        approved = "</script><script>approved()</script>"
        incorrect = "</script><script>wrong()</script>"
        rules = [dict(id="title", text=approved, start=2, end=7),
                 dict(id="title", text=approved, start=12, end=19)]
        data = []
        for n in range(30):
            label = box("title", text=incorrect if n in (13, 14) else approved)
            if n == 4:
                label["ink"] = dict(pixels=100, faint=25, weak=50)
            data.append(frame(n, label))
        p = plan(30, qc={"reads": rules})
        report = review.inspect(movie, p, self.out, layout=layout(*data), evidence=True)
        self.assertEqual([r["status"] for r in report["reads"]], ["matched", "failed"])
        self.assertEqual(report["layout"]["ink_boxes"], 1)
        self.assertEqual([(w["code"], w["frame"]) for w in report["warnings"]],
                         [("ink_obscured", 4), ("read_mismatch", 13)])
        self.assertEqual(report["warnings"][1]["first_text"], incorrect)
        self.assertTrue({2, 4, 6, 12, 13, 14, 18} <= {s["frame"] for s in report["samples"]})
        html = (self.out / "index.html").read_text(encoding="utf-8")
        log = (self.out / "notes.md").read_text(encoding="utf-8")
        self.assertIn('id="reads"', html)
        self.assertIn("1/2 windows fully matched", log)
        for content in (html, log):
            self.assertNotIn(approved, content)
            self.assertNotIn(incorrect, content)

    def test_plan_only_layout_cli_and_exit_codes(self):
        project = self.root / "plan.json"
        sidecar = self.root / "layout.json"
        project.write_text(json.dumps(plan(15, 15)), encoding="utf-8")
        sidecar.write_text(json.dumps(layout(frame(0, box("label", clipped=True)))), encoding="utf-8")
        movie = self.root / "short.mp4"
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x90:rate=30:duration=0.5", "-c:v", "mpeg4", movie)

        def cli(*args):
            return subprocess.run([sys.executable, SCRIPTS / "review.py", project, *args],
                                  capture_output=True, text=True)

        original = cli()
        self.assertEqual(original.returncode, 0)
        self.assertIn("30 frames, 1.000s, 6 samples", original.stdout)
        checked = cli("--layout", sidecar, "--handles", "2")
        self.assertEqual(checked.returncode, 0)
        self.assertIn("clipped", checked.stdout)
        self.assertIn("1/30 frames", checked.stdout)
        self.assertEqual(cli("--deep").returncode, 2)
        self.assertEqual(cli(movie).returncode, 2)
        bad = cli(movie, "--out", self.out, "--evidence")
        self.assertEqual(bad.returncode, 1)
        self.assertIn("frames: expected 30, got 15", bad.stderr)
        self.assertEqual(json.loads((self.out / "report.json").read_text())["samples"], [])
        self.assertEqual(cli(movie, "--out", self.out).returncode, 2)

    def test_report_stays_private_until_complete_and_master_is_stable(self):
        movie = self.root / "cut.mp4"
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x90:rate=30:duration=0.5", "-c:v", "mpeg4", movie)
        real_extract = review.extract

        def interrupt(*args):
            real_extract(*args)
            self.assertFalse(self.out.exists())
            raise OSError("Interrupted after PNGs")

        with patch.object(review, "extract", interrupt), self.assertRaisesRegex(OSError, "Interrupted"):
            review.inspect(movie, plan(15), self.out)
        self.assertEqual(list(self.root.iterdir()), [movie])

        def replace_master(*args):
            samples = real_extract(*args)
            previous = movie.rename(self.root / "previous.mp4")
            movie.write_bytes(previous.read_bytes())
            return samples

        with patch.object(review, "extract", replace_master), self.assertRaisesRegex(ValueError, "changed"):
            review.inspect(movie, plan(15), self.out, evidence=True)
        self.assertFalse(self.out.exists())
        self.assertTrue(review.inspect(movie, plan(15), self.out)["technical_pass"])
        self.assertEqual(list(self.root.glob(".motion-review-*")), [])

    def test_source_grids_compare_samples_timing_and_local_box_erasure(self):
        # One label covers 3 of 144 cells. Erasing it changes too little of the
        # whole frame to trip the full-picture threshold.
        def draw(n, scale, erase=False, lift=0):
            shade = bytes([30 + 3*n + lift] * 3) * scale
            tag = shade if erase else bytes([231 + lift] * 3) * scale
            row = shade * 16
            marked = shade * 2 + tag * 3 + shade * 11
            return row * scale + marked * scale + row * (7 * scale)

        anchors = [5, 10, 20, 35, 40, 54]
        label = box("tag", x=20, y=10, w=30, h=10)
        records = [frame(n, label, rgb=b64encode(draw(n, 1)).decode()) for n in anchors]
        doc = dict(layout(*records), grid=[16, 9])

        def compare(name, shift=0, missing=(), lift=0):
            data = b"".join(draw(max(0, n - shift), 10, n in missing, lift) for n in range(60))
            movie = self.root / (name + ".mkv")
            ffmpeg("-f", "rawvideo", "-pix_fmt", "rgb24", "-video_size", "160x90",
                   "-framerate", "30", "-i", "pipe:0", "-pix_fmt", "bgr0", "-c:v", "ffv1",
                   movie, data=data)
            report = review.inspect(movie, plan(60), self.root / name, layout=doc, evidence=True)
            self.assertTrue(report["technical_pass"])
            return report["video_analysis"]["reference"], [w["code"] for w in report["warnings"]]

        clean, flags = compare("right")
        self.assertLess(clean["max_mae_8bit"], 1.1)
        self.assertEqual(flags, [])
        missing, flags = compare("missing", missing=range(9, 22))
        self.assertEqual(missing["outliers"], [])
        self.assertEqual([(b["frame"], b["id"]) for b in missing["box_outliers"]],
                         [(10, "tag"), (20, "tag")])
        self.assertEqual(flags, ["source_box"])
        self.assertEqual(compare("single", missing=[20])[1], [])
        late, flags = compare("late", shift=2)
        self.assertEqual((late["offset_frames"], late["offset_support"]), (2, anchors))
        self.assertIn("source_shift", flags)
        drift, flags = compare("different", lift=18)
        self.assertIsNone(drift["offset_frames"])
        self.assertEqual(len(drift["outliers"]), len(anchors))
        self.assertEqual(flags, ["source_tone"])

    def test_two_thousand_noncontiguous_selections_and_exact_png_order(self):
        def pixels(indices):
            return b"".join(n.to_bytes(2, "little") * 32 for n in indices)

        # Every pixel pair identifies its source frame, even across a cut.
        source = ["-f", "rawvideo", "-pix_fmt", "gray", "-video_size", "8x8",
                  "-framerate", "25", "-i", "pipe:0"]
        output = ["-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "gray", "pipe:1"]
        indices = range(0, 4000, 2)
        result = ffmpeg(*source, "-vf", review.selection(indices), *output, data=pixels(range(4000)))
        self.assertEqual(result, pixels(indices))

        movie = self.root / "stamped.mkv"
        ffmpeg(*source, "-c:v", "ffv1", movie, data=pixels(range(3998)))
        p = plan(1997, 2001, width=8, height=8, fps=25)
        report = review.inspect(movie, p, self.out, step=2)
        expected = [*range(0, 1997, 2), *range(1997, 3998, 2)]
        self.assertEqual(len(expected), 2000)
        self.assertEqual([s["frame"] for s in report["samples"]], expected)
        self.assertEqual([s["seconds"] for s in report["samples"]], [f/25 for f in expected])
        pattern = str(self.out).replace("%", "%%") + "/still-%04d.png"
        self.assertEqual(ffmpeg("-i", pattern, *output), pixels(expected))

    def test_induced_faults_and_offline_evidence(self):
        movie = self.root / "fixture.mov"
        video = ",".join(f"drawbox=w=iw:h=ih:color={color}:t=fill:enable='{when}'"
                         for color, when in (("black", "eq(n,6)"), ("white", "eq(n,25)"),
                                             ("red", "between(n,30,59)"), ("blue", "between(n,90,119)")))
        audio = ("aevalsrc='if(between(t,0.5,0.625)+between(t,2,2.1),"
                 "1.2*sin(2*PI*440*t),0)':sample_rate=48000:duration=4")
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x90:rate=30:duration=4",
               "-f", "lavfi", "-i", audio, "-vf", video, "-c:v", "mpeg4", "-c:a", "pcm_f32le", movie)
        qc = dict(cues=[dict(id="hit", frame=15), dict(id="late", frame=67),
                        dict(id="missing", frame=106)], loudness_lufs=[-32, -26])
        p = plan(30, 30, 30, 30, audio="required", qc=qc)
        unusual = "</script><script>untrusted()</script>"
        p["shots"][0]["expect"] = unusual
        doc = layout(frame(6, box("title", x=-1)), frame(30, shot="shot-1"))
        report = review.inspect(movie, p, self.out, handles=3, evidence=True, layout=doc)
        self.assertEqual(report, json.loads((self.out/"report.json").read_text(encoding="utf-8")))
        self.assertTrue(report["technical_pass"])
        self.assertEqual(report["editorial_review"], "pending")
        self.assertEqual(report["video_analysis"]["near_black_ranges"], [[6, 7]])
        self.assertEqual(report["video_analysis"]["stationary_ranges"], [[30, 60], [90, 120]])
        jumps = [w["frame"] for w in report["warnings"] if w["code"] == "abrupt_change"]
        self.assertEqual(jumps, [25])
        codes = {w["code"] for w in report["warnings"]}
        self.assertTrue({"near_black", "freeze", "clipped", "silence", "loudness",
                         "full_scale", "true_peak", "cue_outside", "cue_none"} <= codes)
        sound = report["audio_analysis"]
        self.assertGreater(sound["true_peak_dbtp"], 0)
        self.assertEqual([c["status"] for c in sound["cues"]], ["nearby", "outside", "none"])
        self.assertEqual([c["delta_frames"] for c in sound["cues"]], [0, -7, None])
        observed = [s["frame"] for s in report["samples"]]
        self.assertEqual(observed, sorted(set(observed)))
        self.assertTrue({5, 6, 7, 24, 25, 26, 27, 28, 29, 30, 31, 32, 66, 67, 68} <= set(observed))
        self.assertEqual(report["evidence"]["sha256"], sha256(movie.read_bytes()).hexdigest())
        html = (self.out/"index.html").read_text(encoding="utf-8")
        self.assertNotIn(unusual, html)
        self.assertNotIn(str(self.root), html)
        notes = (self.out/"notes.md").read_text(encoding="utf-8")
        linked = report["samples"][observed.index(6)]["file"]
        self.assertIn(f"[6–7]({linked}) | near_black", notes)
        self.assertNotIn(unusual, notes)

        # Deliberate holds remain measurable. A declaration must not suppress other faults.
        p["qc"].update(holds=[[30, 60]], dark=[[6, 7]], silence=[[0, 15], [63, 120]])
        checked = review.inspect(movie, p, self.root/"v2", deep=True)
        flags = [(w["code"], w["frame"]) for w in checked["warnings"]]
        self.assertNotIn(("freeze", 30), flags)
        self.assertIn(("freeze", 90), flags)
        self.assertNotIn(("near_black", 6), flags)
        self.assertEqual(checked["video_analysis"]["near_black_ranges"], [[6, 7]])
        self.assertEqual(sum(code == "silence" for code, _ in flags), 1)

    def test_audio_offset_retained_when_matching_cues(self):
        movie = self.root / "offset.mov"
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x90:rate=24:duration=2",
               "-itsoffset", "0.25", "-f", "lavfi", "-i", "sine=sample_rate=44100:duration=1.5",
               "-c:v", "mpeg4", "-c:a", "pcm_s16le", movie)
        p = plan(48, fps=24, audio="required", qc={"cues": [dict(id="start", frame=6)]})
        report = review.inspect(movie, p, self.out, deep=True)
        sound = report["audio_analysis"]
        self.assertEqual(sound["start_offset_seconds"], .25)
        self.assertEqual(sound["end_offset_seconds"], -.25)
        self.assertEqual(sound["cues"][0]["delta_frames"], 0)
        self.assertEqual([(w["code"], w["frame"]) for w in report["warnings"]],
                         [("audio_start", 0), ("audio_end", 42)])

    def test_nonzero_transport_timestamps_and_edit_relative_warning_clock(self):
        movie = self.root / "transport.ts"
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x90:rate=30000/1001:duration=2",
               "-f", "lavfi", "-i", "sine=sample_rate=48000:duration=2",
               "-c:v", "mpeg2video", "-c:a", "mp2", "-f", "mpegts", movie)
        p = plan(30, 30, fps="30000/1001", audio="required")
        doc = layout(frame(30, shot="stale"))
        report = review.inspect(movie, p, self.out, handles=3, deep=True, layout=doc)
        self.assertTrue(report["technical_pass"])
        start = report["video_start_seconds"]
        self.assertGreater(start, 0)
        self.assertEqual([s["frame"] for s in report["samples"]],
                         [0, 15, 27, 28, 29, 30, 31, 32, 45, 59])
        for s in report["samples"]:
            self.assertAlmostEqual(s["seconds"], start + s["frame"]*1001/30000, places=5)
        warning, = report["warnings"]
        self.assertEqual((warning["code"], warning["seconds"]), ("shot_mismatch", 1.001))
        self.assertLess(abs(report["audio_analysis"]["start_offset_seconds"]), .05)

    def test_interior_audio_gap_and_stretched_display_require_review(self):
        movie = self.root / "wide.mov"
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x90:rate=24:duration=3",
               "-f", "lavfi", "-i", "sine=sample_rate=48000:duration=3",
               "-vf", "setsar=4/3", "-af", "aselect='not(between(t,1,1.3))'",
               "-c:v", "mpeg4", "-c:a", "aac", movie)
        report = review.inspect(movie, plan(72, fps=24, audio="required"), self.out, deep=True)
        self.assertTrue(report["technical_pass"])
        self.assertEqual([w["code"] for w in report["warnings"]], ["pixel_aspect", "audio_gap"])
        gap = report["warnings"][1]
        self.assertAlmostEqual(gap["frame"], 24, delta=1)
        self.assertAlmostEqual(gap["end_frame"], 32, delta=1)

    def test_optional_silent_track_and_hard_failure_do_not_invent_measurements(self):
        movie = self.root / "quiet.mp4"
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x90:rate=24:duration=1",
               "-f", "lavfi", "-i", "anullsrc=r=48000:duration=1", "-c:v", "mpeg4", "-c:a", "aac", movie)
        p = plan(24, fps=24, audio="optional")
        report = review.inspect(movie, p, self.out, deep=True)
        self.assertTrue(report["technical_pass"])
        self.assertIsNone(report["audio_analysis"]["true_peak_dbtp"])
        self.assertEqual(report["audio_analysis"]["silence_ranges"], [[0, 24]])
        failed = review.inspect(movie, dict(p, audio="required"), self.root/"v2", evidence=True)
        self.assertFalse(failed["technical_pass"])
        self.assertEqual(failed["samples"], [])
        self.assertIsNone(failed["video_analysis"])
        self.assertIsNone(failed["audio_analysis"])
        self.assertTrue((self.root/"v2/index.html").is_file())

    def test_one_duplicate_amid_motion(self):
        movie = self.root / "repeat.mkv"
        ffmpeg("-f", "lavfi", "-i", "testsrc2=size=160x90:rate=24:duration=2",
               "-vf", "loop=loop=1:size=1:start=12,setpts=N/(24*TB)", "-frames:v", "48",
               "-c:v", "ffv1", movie)
        report = review.inspect(movie, plan(48, fps=24), self.out, deep=True)
        self.assertEqual(report["video_analysis"]["identical_pairs"], 1)
        self.assertEqual([w["code"] for w in report["warnings"]], ["repeat"])
        self.assertIsNone(report["audio_analysis"])

    def test_local_playhead_stall_and_periodic_repeats_over_moving_background(self):
        movie = self.root / "cursor.mp4"
        raw = bytearray()
        for n in range(90):
            # A moving stripe behind an opaque panel. Its cursor stops for 20
            # frames and later misses one update in five. The frame never freezes.
            pos = 22 if 22 <= n < 42 else n - max(0, (n - 48)//5)
            row = bytes([20 + n//2, 64, 114]) * 320
            row = row[:n*9] + bytes([117, 220, 183])*40 + row[n*9 + 120:]
            dark = bytes([17, 31, 43])
            panel = dark*(pos + 8) + bytes([224, 248, 248])*5 + dark*(99 - pos)
            raw.extend(row*60 + (row[:300] + panel + row[636:])*60 + row*60)
        ffmpeg("-f", "rawvideo", "-pix_fmt", "rgb24", "-video_size", "320x180",
               "-framerate", "30", "-i", "pipe:0", "-pix_fmt", "yuv420p", "-c:v", "mpeg4",
               movie, data=raw)
        regions = [region("moving", 2, 20), region("stall", 20, 46, 3),
                   region("cadence", 48, 88), region("by-twos", 48, 88, 2)]
        p = plan(90, width=320, height=180, qc={"regions": regions})
        report = review.inspect(movie, p, self.out, evidence=True)
        self.assertEqual(report["video_analysis"]["identical_pairs"], 0)
        self.assertEqual([w["code"] for w in report["warnings"]], ["region_hold", "region_cadence"])
        normal, stalled, cadence, intended = report["video_analysis"]["regions"]
        self.assertEqual(normal["holds"] + intended["holds"], [])
        self.assertEqual(stalled["holds"], [[22, 42]])
        self.assertEqual(cadence["repeat_period_frames"], 5)
        self.assertEqual(cadence["holds"], [[i, i + 2] for i in range(52, 83, 5)])

    def test_drag_easing_and_true_edge_repeats_do_not_hide_cadence(self):
        # Both panels lose every fourth update. Only the first has small but
        # measurable movement at the ends of its glide. The background moves.
        data = bytearray()
        value = 30
        for n in range(24):
            if n in (1, 23):
                value += 1
            elif n in (2, 22):
                value += 8
            elif n % 4:
                value += 12
            background = bytes([40 + n])
            for level in (value, value - int(n in (1, 23))):
                data.extend((bytes([level])*20 + bytes([30])*60 + background*80)*40)
            data.extend(background * 160 * 10)
        movie = self.root / "glide.mkv"
        ffmpeg("-f", "rawvideo", "-pix_fmt", "gray", "-video_size", "160x90",
               "-framerate", "30", "-i", "pipe:0", "-c:v", "ffv1", movie, data=data)
        regions = [dict(id=name, x=0, y=y, w=80, h=40, start=0, end=24, max_hold_frames=1)
                   for name, y in (("glide", 0), ("stepped", 40))]
        report = review.inspect(movie, plan(24, qc={"regions": regions}), self.out, deep=True)
        glide, stepped = report["video_analysis"]["regions"]
        middle = [[n-1, n+1] for n in range(4, 21, 4)]
        for item in (glide, stepped):
            self.assertEqual(item["repeat_period_frames"], 4)
        self.assertEqual(glide["holds"], middle)
        self.assertEqual(glide["eased_pairs"], [[0, 2], [22, 24]])
        self.assertEqual(stepped["eased_pairs"], [])
        self.assertEqual(stepped["holds"], [[0, 2], *middle, [22, 24]])
        self.assertEqual([w["code"] for w in report["warnings"]],
                         ["region_hold", "region_cadence", "region_cadence", "region_hold"])


if __name__ == "__main__":
    unittest.main()

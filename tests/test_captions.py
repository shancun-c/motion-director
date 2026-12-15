"""Timed text, frame boundaries, portable exports and review hints."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import captions


def plan(file="speech.srt", **settings):
    return dict(width=1920, height=1080, fps=30, audio="none", style="ledger",
                shots=[dict(id="start", frames=180, expect="Read the caption")],
                captions=dict(file=file, **settings))


def flags(track):
    return {w["code"] for w in track["warnings"]}


def ranges(track):
    return [(c["start"], c["end"]) for c in track["cues"]]


class CaptionTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.source = Path(directory.name) / "片 段"
        self.source.mkdir()
        self.target = self.source.parent / "export"
        self.srt = self.source / "speech.srt"
        self.srt.write_text("1\n00:00:00,000 --> 00:00:02,000\n初始值 100\n", encoding="utf-8")

    def test_unconfigured_projects_and_export_modes(self):
        p = plan()
        del p["captions"]
        self.assertIsNone(captions.prepare(p, self.source, self.target))
        self.assertFalse(self.target.exists())
        for mode in ("both", "sidecar", "burn"):
            root = self.target / mode
            data = captions.prepare(plan(mode=mode), self.source, root)
            expected = {"captions.json"}
            if mode != "burn":
                expected.update(["captions.vtt", "captions.srt"])
            self.assertEqual(set(data["files"]), expected)
            self.assertEqual({f.name for f in root.iterdir()}, expected)
            self.assertEqual(data, json.loads((root/"captions.json").read_text(encoding="utf-8")))
            self.assertEqual(data["warnings"], [])

    def test_utf8_bom_crlf_explicit_lines_and_webvtt_entities(self):
        self.srt.write_bytes(("\ufeff1\r\n00:00:00,000 --> 00:00:02,000\r\n"
                              "涨跌之间\r\nR&D < 100\r\n  \r\n"
                              "2\r\n00:00:02,000 --> 00:00:04,000\r\n剪去静音。\r\n").encode())
        data = captions.prepare(plan(), self.source, self.target)
        self.assertEqual(ranges(data), [(0, 60), (60, 120)])
        self.assertEqual(data["cues"][0]["lines"], ["涨跌之间", "R&D < 100"])
        vtt = (self.target/"captions.vtt").read_text(encoding="utf-8")
        self.assertIn("R&amp;D &lt; 100", vtt)
        again = captions.prepare(plan("captions.vtt"), self.target, self.target/"again")
        self.assertEqual(again["cues"], data["cues"])

    def test_webvtt_label_short_timestamps_and_half_frame_tie(self):
        (self.source/"speaker.vtt").write_text(
            "WEBVTT sample\n\nvoice-A\n00:00.500 --> 00:01.500\nA &amp; B\n", encoding="utf-8")
        data = captions.prepare(dict(plan("speaker.vtt"), fps=25), self.source, self.target)
        self.assertEqual(ranges(data), [(13, 38)])
        self.assertEqual(data["cues"][0]["text"], "A & B")
        self.assertIn("00:00:00,520 --> 00:00:01,520", (self.target/"captions.srt").read_text())

    def test_fractional_fps_does_not_accumulate_rounding_error(self):
        self.srt.write_text("1\n00:00:00,000 --> 00:00:00,033\nA\n\n"
                            "2\n00:00:00,033 --> 00:00:01,001\nB\n\n"
                            "3\n00:00:01,001 --> 00:00:06,006\nC", encoding="utf-8")
        p = dict(plan(), fps="30000/1001")
        track = captions.prepare(p, self.source, self.target)
        self.assertEqual(ranges(track), [(0, 1), (1, 30), (30, 180)])
        self.assertNotIn("caption_overlap", flags(track))
        for filename in track["files"]:
            p["captions"]["file"] = filename
            data = captions.prepare(p, self.target, self.target/(filename+".new"))
            self.assertEqual(ranges(data), ranges(track))

    def test_editable_draft_recomputes_lines_speed_and_timing(self):
        draft = captions.prepare(plan(), self.source, self.target)
        draft["cues"][0].update(start=3, end=9, text="重新排版。", lines=["stale"], cps=0)
        (self.source/"draft.json").write_text(json.dumps(draft), encoding="utf-8")
        data = captions.prepare(plan("draft.json"), self.source, self.target/"revised")
        self.assertEqual(ranges(data), [(3, 9)])
        self.assertEqual(data["cues"][0]["lines"], ["重新排版。"])
        self.assertEqual(data["cues"][0]["cps"], 25)
        self.assertTrue({"caption_short", "caption_fast"} <= flags(data))
        with self.assertRaisesRegex(ValueError, "fps"):
            captions.prepare(dict(plan("draft.json"), fps=24), self.source, self.target/"stale")

    def test_position_overrides_apply_to_burn_only_and_ids_are_unique(self):
        cues = [dict(id=1, start=6, end=42, text="First"), dict(id=1, start=12, end=36,
                                                               text="Second", position="top")]
        draft = dict(version=1, fps=30, cues=cues)
        source = self.source / "timing.json"
        source.write_text(json.dumps(draft))
        result = captions.prepare(plan("timing.json"), self.source, self.target)
        self.assertEqual([c["id"] for c in result["cues"]], [1, 2])
        self.assertNotIn("position", result["cues"][0])
        self.assertEqual(result["cues"][1]["position"], "top")
        self.assertIn("caption_overlap", flags(result))
        vtt = (self.target/"captions.vtt").read_text(encoding="utf-8")
        self.assertIn("00:00:00.400 --> 00:00:01.200\nSecond", vtt)
        cues[1]["position"] = "left"
        source.write_text(json.dumps(draft))
        with self.assertRaisesRegex(ValueError, "position"):
            captions.prepare(plan("timing.json"), self.source, self.target/"bad")

    def test_draft_types_and_windows_line_breaks(self):
        cue = dict(start=0, end=30, text="句子。\r\nSentence.")
        draft = dict(version=1, fps=30, cues=[cue])
        source = self.source / "draft.json"
        p = plan("draft.json")
        for change in (dict(version=True), dict(version=1.0), dict(fps="1/0"), dict(fps=30.0),
                       dict(cues=[dict(cue, start=False)]), dict(cues=[dict(cue, text="\ud800")])):
            source.write_text(json.dumps({**draft, **change}), encoding="utf-8")
            with self.subTest(change=change), self.assertRaises(ValueError):
                captions.prepare(p, self.source, self.target)
            self.assertFalse(self.target.exists())
        source.write_text(json.dumps(draft), encoding="utf-8")
        track = captions.prepare(p, self.source, self.target)
        self.assertEqual(track["cues"][0]["lines"], ["句子。", "Sentence."])

    def test_temporal_overlap_before_rounding_and_short_cues_at_both_ends(self):
        self.srt.write_text("00:00:00,001 --> 00:00:00,003\nA\n\n"
                            "00:00:00,033 --> 00:00:01,001\nB\n\n"
                            "00:00:01,000 --> 00:00:04,000\nC\n\n"
                            "00:00:02,000 --> 00:00:02,500\nD\n\n"
                            "00:00:03,000 --> 00:00:03,500\nE\n\n"
                            "00:00:05,999 --> 00:00:06,000\nF")
        data = captions.prepare(plan(), self.source, self.target)
        self.assertEqual(ranges(data), [(0, 1), (1, 30), (30, 120), (60, 75), (90, 105), (179, 180)])
        for code, expected in (("caption_quantized", [1, 6]), ("caption_overlap", [3, 4, 5])):
            self.assertEqual([w["cue"] for w in data["warnings"] if w["code"] == code], expected)

    def test_mixed_script_wrap_and_long_word_never_drop_characters(self):
        phrase = "先录制 Take 01，再剪去两端的静音，保留完整的四个音符。"
        joined = "👩🏾‍💻🇨🇳e\u0301"
        token = "SupercalifragilisticexpialidociousEffect"
        self.srt.write_text(f"1\n00:00:00,000 --> 00:00:04,000\n{phrase}\n{token}\n{joined}\n",
                            encoding="utf-8")
        p = dict(plan(), width=540, height=960)
        data = captions.prepare(p, self.source, self.target)
        lines = data["cues"][0]["lines"]
        self.assertEqual("".join(lines).replace(" ", ""), (phrase+token+joined).replace(" ", ""))
        self.assertTrue(all(line[0] not in captions.CLOSING for line in lines))
        self.assertTrue(all(line[-1] not in captions.OPENING for line in lines))
        self.assertIn(joined, lines)
        self.assertEqual(captions.clusters(joined), ["👩🏾‍💻", "🇨🇳", "e\u0301"])
        self.assertTrue({"caption_lines", "caption_word"} <= flags(data))
        phrase = "把分母改为 80，回到起点需要涨 25%。"
        self.assertEqual(captions.wrap(phrase, 17)[0], ["把分母改为 80，", "回到起点需要涨 25%。"])

    def test_safety_and_legibility_candidates_do_not_drop_a_line(self):
        p = dict(plan(size=84, maxLines=1), width=360, height=640,
                 qc={"safe": [.43, .44, .43, .44], "min_text_px": 30})
        data = captions.prepare(p, self.source, self.target)
        self.assertTrue({"caption_small", "caption_safe", "caption_lines"} <= flags(data))
        self.assertEqual("".join(data["cues"][0]["lines"]).replace(" ", ""), "初始值100")

    def test_reject_malformed_times_unsupported_markup_and_empty_cues(self):
        for text in ("", "just text", "1\n00:00:00,000 --> 00:00:01,000\n",
                     "1\n00:00:00,000 --> 00:00:00,000\nA",
                     "00:00:02,000 --> 00:00:01,000\nA",
                     "00:00:00,000 --> 00:00:06,120\nA",
                     "00:00:00,000 --> 00:00:60,100\nA",
                     "00:00:00.000 --> 00:00:01.000\nA",
                     "00:00:00,000 --> 00:00:01,000\n<i>Italics</i>",
                     "00:00:00,000 --> 00:00:01,000\n{\\an8}Top",
                     "00:00:00,000 --> 00:00:01,000\nA\n00:00:01,000 --> 00:00:02,000\nB",
                     "00:00:02,000 --> 00:00:03,000\nA\n\n00:00:01,000 --> 00:00:02,000\nB"):
            self.srt.write_text(text, encoding="utf-8")
            with self.subTest(text=text), self.assertRaises(ValueError):
                captions.prepare(plan(), self.source, self.target)
        self.srt.write_bytes(b"\xff\xfe\x00\x01")
        with self.assertRaises(UnicodeDecodeError):
            captions.prepare(plan(), self.source, self.target)
        self.assertFalse(self.target.exists())

    def test_webvtt_positioning_style_timing_and_metadata_rejected_explicitly(self):
        for text, reason in (("00:00.000 --> 00:01.000 align:start\nA", "positioning"),
                             ("STYLE\n::cue {color: lime}", "STYLE"),
                             ("REGION\nid:main", "REGION"),
                             ("NOTE note", "NOTE"),
                             ("00:00.000 --> 00:01.000\n<v Joe>A", "tags"),
                             ("00:00.000 --> 00:01.000\nA <00:00.200>B", "timing"),
                             ("00:00.000 --> 00:01.000\n&copy;", "entity")):
            (self.source/"a.vtt").write_text("WEBVTT\n\n"+text)
            with self.subTest(text=text), self.assertRaisesRegex(ValueError, reason):
                captions.prepare(plan("a.vtt"), self.source, self.target)
        (self.source/"a.vtt").write_text("WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00.000\n")
        with self.assertRaisesRegex(ValueError, "metadata"):
            captions.prepare(plan("a.vtt"), self.source, self.target)
        self.assertFalse(self.target.exists())

    def test_config_paths_and_preservation(self):
        outside = self.source.parent / "external.srt"
        outside.write_bytes(self.srt.read_bytes())
        (self.source / "linked.srt").symlink_to(outside)
        for settings in (None, {}, {"file": str(outside)}, {"file": "../external.srt"},
                         {"file": "linked.srt"}, {"file": "no.wav"}, {"file": "missing.srt"},
                         {"maxCps": 0}, {"size": True}, {"maxLines": 2.2}, {"position": "middle"},
                         {"size": float("nan")}, {"mode": "web"}, {"unknown": 2}):
            p = plan(**(settings or {}))
            if not settings:
                p["captions"] = settings
            with self.subTest(settings=settings), self.assertRaises(ValueError):
                captions.prepare(p, self.source, self.target)
        self.assertFalse(self.target.exists())
        self.target.mkdir()
        kept = self.target / "captions.vtt"
        kept.write_text("keep")
        with self.assertRaises(ValueError):
            captions.prepare(plan(), self.source, self.target)
        self.assertEqual(list(self.target.iterdir()), [kept])
        self.assertEqual(kept.read_text(), "keep")

    def test_independent_cli(self):
        project = self.source / "plan.json"
        project.write_text(json.dumps(plan()), encoding="utf-8")
        command = [sys.executable, SCRIPTS / "captions.py", project, "--out", self.target]
        result = subprocess.run(command, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("captions.vtt", result.stdout)
        self.assertEqual(subprocess.run(command, capture_output=True).returncode, 2)


if __name__ == "__main__":
    unittest.main()

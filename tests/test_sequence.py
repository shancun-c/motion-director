"""Shot timing, aspect-specific plates and an editable archive without a browser."""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import handoff
import media
import sequence
import studio


class SequenceTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.src = self.root/"三段 素材"
        self.src.mkdir()
        self.out = self.root/"project"
        self.spec = dict(
            title="山海",
            shots=[
                dict(id="map", frames=45, expect="Open on an island", title="岛",
                     picture=dict(file="land.png", credit="Land",
                                  portrait=dict(file="portrait.png", credit="Tall")),
                     lens=[[0, .2, .6, 1], [20, .4, .5, 1.24]], keep=[.23, .2, .19, .1]),
                dict(id="ocean", frames=33, expect="Dissolve to the sea", dissolve=6,
                     picture=dict(file="sea.mov", credit="Ocean", **{"from": 2})),
                dict(id="end", frames=61, expect="Read both lines", title="靠岸", subtitle="Landfall",
                     dissolve=3)
            ],
            score=dict(version=1, events=[
                dict(sound="click", at=[0, dict(shot="ocean", offset=-2)]),
                dict(sound="latch", at=dict(shot="end"))]),
            qc=dict(holds=[[dict(shot="end", offset=24), dict(shot="end", offset=61)]],
                    cues=[dict(id="latch", frame=dict(shot="end"))]),
            portrait_qc=dict(reads=[]))

    def test_offsets_follow_retiming_without_double_counting_dissolves(self):
        orig = deepcopy(self.spec)
        plan, score = sequence.compile_edit(self.spec)
        self.assertEqual(self.spec, orig)
        self.assertEqual([v["start"] for v in plan["assets"]], [0, 45])
        self.assertEqual([v["frames"] for v in plan["assets"]], [51, 36])
        self.assertEqual(plan["assets"][1]["format"], "jpeg")
        self.assertEqual(plan["qc"]["holds"], [[102, 139]])
        self.assertEqual(plan["qc"]["cues"][0]["frame"], 78)
        self.assertEqual(plan["qc"]["reads"], plan["portrait_qc"]["reads"])
        self.assertEqual([(r["start"], r["end"]) for r in plan["qc"]["reads"]],
                         [(10, 45), (91, 139), (91, 139)])
        self.assertEqual(score["events"][0]["at"], [0, 43])
        self.spec["shots"][0]["frames"] += 8
        self.spec["score"]["tracks"] = [dict(file="sea.mov", clock="picture", at=dict(shot="ocean", offset=-3),
                                             frames=34)]
        revised, score = sequence.compile_edit(self.spec)
        self.assertEqual(revised["qc"]["holds"], [[110, 147]])
        self.assertEqual(revised["qc"]["reads"][-1]["start"], 99)
        self.assertEqual(score["events"][0]["at"], [0, 51])
        self.assertEqual(score["events"][1]["at"], 86)
        self.assertEqual(score["tracks"][0]["at"], 50)
        self.assertEqual(revised["assets"][1]["start"], 53)

    def test_no_accidental_or_displaced_frames(self):
        for k, patch in (
            (0, {"id":"../oops"}), (0, {"dissolve":1}), (0, {"frames":True}),
            (0, {"keep":[.6,.6,.8,.9]}), (0, {"lens":[[1,.2,.4,1]]}),
            (0, {"portraitLens":[[0,.4,.6,.98]]}), (0, {"lens":[[0,.1,.2,1],[45,.3,.5,1]]}),
            (0, {"lens":[[0,.1,.2,1],[0,.3,.5,1]]}), (0, {"lens":[[0,float("inf"),0,1]]}),
            (1, {"subtitle":"no title"}), (1, {"dissolve":33}), (1, {"dissolve":-3}),
            (1, {"picture":{"file":"clip.m3u8"}}), (1, {"picture":{"file":"m.png","start":2}}),
            (1, {"picture":None}), (2, {"title":"  "}), (2, {"title":"a\nb"}),
            (2, {"keep":[.1,.1,.2,.2]}), (2, {"typo":True})):
            spec = deepcopy(self.spec)
            spec["shots"][k].update(patch)
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                sequence.compile_edit(spec)
        for at in [None, True, -1, 139, [], {"shot":"no"}, {"shot":"map","offset":-1},
                   {"shot":"end","offset":61}, {"shot":"end","offset":1.1}, {"shot":"end","typo":1}]:
            spec = deepcopy(self.spec)
            spec["score"]["events"][1]["at"] = at
            with self.subTest(at=at), self.assertRaises(ValueError):
                sequence.compile_edit(spec)

    def test_head_and_tail_boundaries_at_one_frame(self):
        spec = dict(title="Frame", shots=[dict(id="one", frames=1, expect="Read me", title="One")])
        plan, score = sequence.compile_edit(spec)
        self.assertIsNone(score)
        self.assertEqual(plan["audio"], "none")
        self.assertEqual(plan["qc"]["reads"], [dict(id="one-title", text="One", start=0, end=1)])
        spec.update(qc=dict(dark=[[0,dict(shot="one",offset=2)]]))
        with self.assertRaises(ValueError):
            sequence.compile_edit(spec)

    def test_reading_note_counts_both_lines_after_dissolve_and_glyph_reveal(self):
        self.assertEqual(list(sequence.reading_notes(sequence.compile_edit(self.spec)[0])), [])
        card = self.spec["shots"][-1]
        card.update(frames=25, title="One two", subtitle="e\u0301三四五六")
        self.spec.pop("qc")
        notes = list(sequence.reading_notes(sequence.compile_edit(self.spec)[0]))
        self.assertEqual(notes, ["F87 end — check reading time. 0.53s clear for 11 characters (20.6/s)"])
        card.update(frames=8, title="山", subtitle="月")
        self.assertIn("0.17s clear for 2", next(sequence.reading_notes(sequence.compile_edit(self.spec)[0])))

    def test_picture_variants_do_not_inherit_credits_or_retime_the_edit(self):
        raw = dict(file="one.png", id="still", kind="image", credit="Wide", start=3, frames=10,
                   portrait=dict(file="two.png"))
        wide, tall = media.variants(raw, 640, 360)
        self.assertNotIn("portrait", wide)
        self.assertEqual(tall["credit"], "")
        self.assertEqual(tall["frames"], 10)
        self.assertEqual(len(media.variants(wide, 360, 640)), 1)
        for changes in [None, {}, {"start":1}, {"kind":"image"}, {"frames":10}, {"id":"other"}]:
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                media.variants(dict(raw, portrait=changes), 640, 360)
        with self.assertRaisesRegex(ValueError, "horizontal"):
            media.variants(raw, 360, 640)

    def test_source_stays_clean_rebuild_and_detect_recipe_changes(self):
        spec = dict(title="Card", shots=[dict(id="title", frames=60, title="留白", expect="Title")])
        unrelated = self.src/"other.txt"
        unrelated.write_text("unrelated")
        plan = sequence.snapshot(spec, self.src, self.out)
        self.assertFalse((self.out/"other.txt").exists())
        self.assertEqual(studio.read(self.out/"edit.json"), spec)
        self.assertEqual(plan, studio.read(self.out/"plan.json"))
        with self.assertRaisesRegex(ValueError,"new output"):
            sequence.snapshot(spec, self.src, self.out)
        spec["shots"][0]["frames"] = 90
        (self.out/"edit.json").write_text(studio.dump(spec),encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"Rebuild with sequence"):
            handoff.plan_inputs(self.out)
        with self.assertRaisesRegex(ValueError,"Rebuild with sequence"):
            studio.plan_for(self.out)
        self.assertEqual(sequence.snapshot(spec, self.out, self.root/"again")["shots"][0]["frames"],90)
        self.assertEqual(unrelated.read_text(),"unrelated")

    def test_undeclared_inputs_and_collisions(self):
        for name in ["/tmp/bad.png", "../secret.jpg", "bad.log", ".hidden.jpg", "none.png"]:
            spec=deepcopy(self.spec)
            spec["shots"][0]["picture"]["file"]=name
            with self.subTest(file=name), self.assertRaises(ValueError):
                sequence.snapshot(spec,self.src,self.out)
            self.assertFalse(self.out.exists())
        spec = dict(title="Title", shots=self.spec["shots"][2:], captions=dict(file="edit.json"))
        spec["shots"][0].pop("dissolve")
        (self.src/"edit.json").write_text("{}")
        with self.assertRaisesRegex(ValueError,"collision"):
            sequence.snapshot(spec,self.src,self.out)
        self.assertFalse(self.out.exists())

    def inputs(self, count):
        def clip(name, source, n, *extra):
            subprocess.run(["ffmpeg", "-v","error", "-nostdin", "-f","lavfi","-i",source,
                            "-frames:v",str(n), *extra, self.src/name],check=True)
        clip("land.png","color=red:s=128x72",1)
        clip("portrait.png","color=blue:s=72x128",1)
        clip("sea.mov","testsrc2=s=128x72:r=30",count,"-c:v","mpeg4")

    def test_video_handles_must_exist_and_no_failed_preview_survives(self):
        self.inputs(37)
        sequence.snapshot(self.spec,self.src,self.out)
        preview=self.root/"proof"
        with self.assertRaisesRegex(ValueError,"expected 36 frames at 30 fps, found 35"):
            studio.build(self.out,preview,self.root,announce=False)
        self.assertFalse(preview.exists())

    def test_real_portrait_archive_carries_both_plates_and_recipe(self):
        self.inputs(38)
        (self.src/"unrelated.mov").write_bytes(b"not requested")
        sequence.snapshot(self.spec,self.src,self.out)
        self.assertFalse((self.out/"unrelated.mov").exists())
        plan,_=studio.plan_for(self.out,portrait=True)
        self.assertEqual(plan["assets"][0]["file"],"portrait.png")
        self.assertNotIn("portrait",plan["assets"][0])
        self.assertEqual(studio.plan_for(self.out)[0]["assets"][0]["file"],"land.png")
        package=self.root/"edit.zip"
        with self.assertRaisesRegex(ValueError,"include-media"):
            handoff.pack(self.out,package)
        manifest=handoff.pack(self.out,package,portrait=True,include_media=True,short_side=180)
        self.assertEqual(manifest,handoff.check(package))
        with ZipFile(package) as z:
            self.assertIn(b"sequence.py",z.read("README.md"))
            self.assertEqual(json.loads(z.read("source/edit.json")),self.spec)
            for key in ("land.png","portrait.png","sea.mov"):
                self.assertIn("source/"+key,z.namelist())
            entries=json.loads(z.read("preview/media.json"))["assets"]
            self.assertEqual(entries[0]["sha256"],media.digest(self.src/"portrait.png"))
            self.assertEqual(entries[0]["credit"],"Tall")
            self.assertIn("preview/media/ocean/35.js",z.namelist())
            self.assertNotIn("preview/media/ocean/36.js",z.namelist())


if __name__ == "__main__":
    unittest.main()

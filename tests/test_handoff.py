"""A portable edit, review identity, input boundaries and archive failures."""
from copy import deepcopy
import json
from pathlib import Path
import stat
import subprocess
import sys
import tempfile
import unittest
import wave
from zipfile import ZipFile, ZipInfo

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"skills/motion-director/scripts"))
import handoff
import review
import studio


class HandoffTest(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)
        self.src=self.root/"原始 素材"
        self.src.mkdir()
        self.plan=dict(width=320,height=180,fps=12,audio="none",style="press",
                       shots=[dict(id="tone",frames=12,expect="Green throughout")])
        self.save()
        (self.src/"scene.js").write_text('globalThis.drawFrame=s=>s.fill("#00ff00");')
        self.out=self.root/"送审 包.zip"

    def save(self):
        (self.src/"plan.json").write_text(json.dumps(self.plan),encoding="utf-8")

    def test_collect_only_referenced_files_and_rebuild(self):
        for name in [".env","notes.txt","secret.js","score.json","cache.log","gsap.min.js"]:
            (self.src/name).write_text("withheld")
        (self.src/"leaf.js").write_text("globalThis.grow=()=>42;")
        (self.src/"words.srt").write_text("1\n00:00:00,000 --> 00:00:00,900\n第一天\n",encoding="utf-8")
        self.plan.update(modules=["leaf.js"],captions={"file":"words.srt","mode":"both"})
        self.save()
        actual=handoff.pack(self.src,self.out,portrait=True,short_side=360)
        self.assertEqual(actual,handoff.check(self.out))
        self.assertEqual(actual["width"],360)
        self.assertEqual(actual["height"],640)
        self.assertIn("preview/captions.vtt",actual["files"])
        self.assertIn("preview/preview.html",actual["files"])
        self.assertIn("source/words.srt",actual["files"])
        self.assertIn("source/leaf.js",actual["files"])
        self.assertEqual([n for n in actual["files"] if any(k in n for k in
                         ("cache","secret","env","notes.txt","gsap","score.json","node_modules"))],[])
        with ZipFile(self.out) as z:
            self.assertNotIn(str(self.root).encode(),z.read("manifest.json"))
            z.extractall(self.root/"recall")
        studio.build(self.root/"recall/source",self.root/"proof",self.root,portrait=True,
                     short_side=360,announce=False)
        for file in (self.root/"proof").rglob("*"):
            if file.is_file():
                original=self.root/"recall/preview"/file.relative_to(self.root/"proof")
                self.assertEqual(file.read_bytes(),original.read_bytes())

    def test_repeatable_and_fresh(self):
        handoff.pack(self.src,self.out)
        other=self.root/"other.zip"
        handoff.pack(self.src,other)
        self.assertEqual(self.out.read_bytes(),other.read_bytes())
        with self.assertRaisesRegex(ValueError,"new output"):
            handoff.pack(self.src,self.out)
        self.assertEqual(self.out.read_bytes(),other.read_bytes())

    def test_media_scope_and_credits(self):
        self.plan["audio"]="required"
        self.save()
        file=self.src/"录音"/"风.wav"
        file.parent.mkdir()
        with wave.open(str(file),"wb") as stream:
            stream.setparams((1,2,48000,0,"NONE","NONE"))
            stream.writeframes(b"\x00\x10\x00\xf0"*24000)
        track={"file":"录音/风.wav","credit":"Original foley","role":"effect"}
        (self.src/"score.json").write_text(json.dumps({"version":1,"tracks":[track,track]}))
        with self.assertRaisesRegex(ValueError,"include-media"):
            handoff.pack(self.src,self.out)
        self.assertFalse(self.out.exists())
        data=handoff.pack(self.src,self.out,include_media=True)
        rows=[e for e in data["inputs"] if e["file"]==track["file"]]
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]["credits"],["Original foley"])
        self.assertIn("preview/score.wav",data["files"])
        with ZipFile(self.out) as z:
            self.assertEqual(z.read("source/"+track["file"]),file.read_bytes())

    def test_bad_names_and_links(self):
        for path in ("/a","../a","a/../../b","a//b","C:\\a","a/.ssh/file","a:info",
                     "NUL.wav","folder./a","foo/#bad\n","./.env","a\x00b","con.js"):
            with self.subTest(path=path), self.assertRaises(ValueError):
                handoff.parts(path)
        linked=self.src/"song.wav"
        linked.symlink_to(self.src/"scene.js")
        with self.assertRaisesRegex(ValueError,"link"):
            handoff.member(self.src,"song.wav")
        (self.src/"media").symlink_to(self.root,target_is_directory=True)
        with self.assertRaisesRegex(ValueError,"link"):
            handoff.member(self.src,"media/hidden.mp4")
        self.plan["modules"]=["scene.js"]
        self.save()
        with self.assertRaises(ValueError):
            handoff.pack(self.src,self.out)
        self.assertFalse(self.out.exists())

    def test_reject_archive_damage_and_additions(self):
        handoff.pack(self.src,self.out)
        with ZipFile(self.out) as z:
            files={info.filename:z.read(info) for info in z.infolist()}
        link=ZipInfo("alias")
        link.create_system=3
        link.external_attr=(stat.S_IFLNK|0o777)<<16
        for i,(name,changed) in enumerate([("source/scene.js",b"!"*len(files["source/scene.js"])),
                ("extra.js",b""),("../outside",b""),(link,b"README.md"),("SOURCE/PLAN.JSON",b"{}"),
                ("source/plan.json",None),("manifest.json",None)]):
            damaged=self.root/f"damaged-{i}.zip"
            with ZipFile(damaged,"x") as z:
                for old,value in files.items():
                    if old!=name:
                        z.writestr(old,value)
                if changed is not None:
                    z.writestr(name,changed)
            with self.subTest(name=name), self.assertRaises(ValueError):
                handoff.check(damaged)

    def test_check_rejects_portable_archive_prefix_conflicts(self):
        original = handoff.pack(self.src, self.out)
        with ZipFile(self.out) as z:
            contents = {name: z.read(name) for name in original["files"]}
        # Valid hashes do not make an archive extractable: a file cannot also
        # be a directory, nor may differently spelled directories alias.
        for i, extras in enumerate((
                {"source/plan.json/extra": b"x"},
                {"Source/extra": b"x"},
                {"extras/Leaf": b"x", "extras/leaf/child": b"y"},
                {"extras/leaf/child": b"y", "extras/Leaf": b"x"},
                {"extras/caf\u00e9/a": b"x", "extras/cafe\u0301/b": b"y"},
                {"manifest.json/child": b"x"})):
            path = self.root/f"conflict-{i}.zip"
            with ZipFile(path, "x") as z:
                data = {**contents, **extras}
                files = {}
                for name, raw in data.items():
                    z.writestr(name, raw)
                    files[name] = {"bytes": len(raw), "sha256": handoff.sha256(raw).hexdigest()}
                z.writestr("manifest.json", json.dumps({**original, "files": files}))
            with self.subTest(extras=tuple(extras)):
                proc = subprocess.run([sys.executable, str(ROOT/"skills/motion-director/scripts/handoff.py"),
                                       "check", str(path)], capture_output=True, text=True)
                self.assertEqual(proc.returncode, 2, proc.stdout + proc.stderr)
                self.assertIn("archive", proc.stderr.lower())
                with self.assertRaises(ValueError):
                    handoff.check(path)

    def test_master_and_review_must_agree(self):
        master=self.root/"original.mp4"
        folder=self.root/"inspection"
        subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i",
            "color=green:size=320x180:rate=12:duration=1","-c:v","libx264",master],check=True)
        report=review.inspect(master,self.plan,folder,evidence=True)
        self.assertTrue(report["technical_pass"])
        (folder/"internal.txt").write_text("withheld")
        data=handoff.pack(self.src,self.out,master=master,evidence=folder)
        self.assertEqual(data["review_candidates"],len(report["warnings"]))
        self.assertIn("review/index.html",data["files"])
        self.assertNotIn("review/internal.txt",data["files"])
        self.assertEqual(data["files"]["master.mp4"]["sha256"],report["evidence"]["sha256"])
        changed=deepcopy(self.plan)
        changed["shots"][0]["expect"]="New copy"
        with self.assertRaisesRegex(ValueError,"Shot"):
            handoff.validate_review(changed,master,folder)
        with self.assertRaisesRegex(ValueError,"format"):
            handoff.validate_review({**self.plan,"width":180,"height":320},master,folder)
        master.write_bytes(b"x"*master.stat().st_size)
        with self.assertRaisesRegex(ValueError,"differs"):
            handoff.pack(self.src,self.root/"rejected.zip",master=master,evidence=folder)
        self.assertFalse((self.root/"rejected.zip").exists())

    def test_review_and_handoff_require_a_self_contained_movie(self):
        segment = self.root/"segment.mp4"
        folder = self.root/"inspection"
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                        "color=green:size=320x180:rate=12:duration=1", "-c:v", "libx264", segment], check=True)
        master = self.root/"master.mp4"
        master.write_text("ffconcat version 1.0\nfile 'segment.mp4'\nduration 1\n", encoding="utf-8")
        with self.assertRaises(ValueError):
            review.inspect(master, self.plan, folder, evidence=True)
        self.assertFalse(folder.exists())

        # An earlier review could decode a playlist yet hash only the tiny text file.
        report = review.inspect(segment, self.plan, folder, evidence=True)
        report["video"] = master.name
        report["evidence"].update(bytes=master.stat().st_size, sha256=handoff.media.digest(master))
        (folder/"report.json").write_text(studio.dump(report), encoding="utf-8")
        import qc_report
        qc_report.write(folder, report)
        with self.assertRaisesRegex(ValueError, "standalone MP4"):
            handoff.pack(self.src, self.out, master=master, evidence=folder)
        self.assertFalse(self.out.exists())

    def test_stale_review_page_rejected_even_for_the_same_movie(self):
        master = self.root/"cut.mp4"
        folder, old = self.root/"review", self.root/"older"
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                        "color=green:size=320x180:rate=12:duration=1", "-c:v", "libx264", master], check=True)
        report = review.inspect(master, self.plan, folder, evidence=True)
        different = deepcopy(self.plan)
        different["shots"][0]["expect"] = "Different copy"
        stale = review.inspect(master, different, old, step=2, evidence=True)
        self.assertEqual(report["evidence"]["sha256"], stale["evidence"]["sha256"])
        (folder/"index.html").write_bytes((old/"index.html").read_bytes())
        with self.assertRaisesRegex(ValueError, "Review page"):
            handoff.pack(self.src, self.out, master=master, evidence=folder)
        self.assertFalse(self.out.exists())

    def test_receipt_matches_rendered_runtime_and_review(self):
        render=self.root/"render"
        comp=render/"composition"
        studio.build(self.src,comp,self.root,announce=False)
        # The stand-ins are only hashed. The real CLI also runs a browser and checks the master.
        for name in ("index.html","gsap.min.js"):
            (comp/name).write_text("excluded")
        master=render/"master.mp4"
        folder=render/"review"
        subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i",
            "color=green:size=320x180:rate=12:duration=1","-c:v","libx264",master],check=True)
        report=review.inspect(master,self.plan,folder,evidence=True)
        (render/"layout.json").write_text("{}")
        digest=handoff.media.digest
        receipt={"format":"motion-director-render/1","composition":studio.render_files(comp),
                 "layout":digest(render/"layout.json"),"report":digest(folder/"report.json"),
                 "master":digest(master),"stills":{s["file"]:digest(folder/s["file"]) for s in report["samples"]}}
        (render/"receipt.json").write_text(studio.dump(receipt))
        data=handoff.pack(self.src,self.out,render=render)
        self.assertTrue(data["render_receipt"])
        self.assertIn("receipt.json",data["files"])
        self.assertNotIn("preview/gsap.min.js",data["files"])
        notice="LICENSE-motion-director.txt"
        toolkit=(studio.HERE.parent/"LICENSE").read_bytes()
        self.assertEqual((comp/notice).read_bytes(),toolkit)
        self.assertEqual((folder/notice).read_bytes(),toolkit)
        with ZipFile(self.out) as archive:
            self.assertEqual(archive.read(notice),toolkit)
            self.assertEqual(archive.read("preview/"+notice),toolkit)
        # The original receipt still works. A new one pins the page but leaves review notes editable.
        receipt["page"] = digest(folder/"index.html")
        (render/"receipt.json").write_text(studio.dump(receipt))
        (folder/"notes.md").write_text("Checked in the studio.", encoding="utf-8")
        handoff.pack(self.src, self.root/"annotated.zip", render=render)
        for path,expected in [(self.src/"scene.js","Preview differs"),(comp/"motion/core.js","input changed"),
                              (comp/notice,"input changed"),(folder/"index.html","Review page"),
                              (render/"layout.json","Layout differs"),(folder/"still-0002.png","stills differ")]:
            original=path.read_bytes()
            path.write_bytes(original+b" ")
            with self.subTest(path=path), self.assertRaisesRegex(ValueError,expected):
                handoff.pack(self.src,self.root/"refused.zip",render=render)
            path.write_bytes(original)
            self.assertFalse((self.root/"refused.zip").exists())

        # A missing hash alone is not a legacy receipt. Both originals must lack the file.
        del receipt["composition"][notice]
        (render/"receipt.json").write_text(studio.dump(receipt),encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"different set"):
            handoff.pack(self.src,self.root/"missing-hash.zip",render=render)
        (comp/notice).unlink()
        legacy=self.root/"legacy.zip"
        handoff.pack(self.src,legacy,render=render)
        self.assertTrue(handoff.check(legacy)["render_receipt"])
        with ZipFile(legacy) as archive:
            self.assertEqual(archive.read("preview/"+notice),toolkit)

    def test_space_requires_its_own_orientation(self):
        project=ROOT/"examples/sculpture"
        with self.assertRaisesRegex(ValueError,"Space"):
            handoff.pack(project,self.out,portrait=True)
        self.assertEqual(handoff.plan_inputs(project)[0],"space")


if __name__=="__main__":
    unittest.main()

"""Exercise the offline path, role coverage, source pinning and portability."""
import argparse
from io import BytesIO
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/"skills/motion-director/scripts"))
import boards
import font_assets
import handoff
import studio
import typebook as book
import type_proof

spec = importlib.util.spec_from_file_location("import_free_font", ROOT/"tools/import_free_font.py")
ingest = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ingest)


class TypebookTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)

    def test_pinned_discovery_is_separate_from_preview_assets(self):
        catalog = book.read("catalog")
        self.assertRegex(catalog["commit"], r"^[0-9a-f]{40}$")
        self.assertIn("MIT License", (book.ROOT/"free-font-MIT.txt").read_text(encoding="utf-8"))
        with patch.object(book, "urlopen", side_effect=AssertionError("unexpected download")):
            self.assertEqual(len(list(book.search())), 1061)
            self.assertEqual(len(list(book.search(license_label=""))),302)
            self.assertTrue(list(book.search("手书",category="艺术体")))
            self.assertTrue(list(book.search("grotesk SpAcE",license_label="OFL-1.1")))
        self.assertEqual(len({r["path"].casefold() for r in catalog["entries"]}),1061)
        self.assertEqual(len({r["name"] for r in catalog["entries"]}), 1061)
        self.assertEqual(len({r["gitBlob"] for r in catalog["entries"]}), 1050)
        for row in catalog["entries"]:
            self.assertRegex(row["gitBlob"], r"^[0-9a-f]{40}$")
        self.assertEqual(len(book.read("faces")),15)
        for key, row in book.read("faces").items():
            item, url = book.origin(key)
            self.assertIn("/"+catalog["commit"]+"/docs/fonts/",url)
            self.assertIn("OFL",item["license"])
            data, notice = book.bundled(key)
            self.assertIn(b"SIL OPEN FONT LICENSE",notice.upper())
            self.assertEqual(row["mapped"],sum(b-a+1 for a,b in row["ranges"]))
            self.assertEqual(row["ranges"],sorted(row["ranges"]))
            self.assertEqual(row["subset"],data.startswith(b"wOF2"))
            if row["subset"]:
                self.assertNotEqual(row["sha256"],row["originalSha256"])
                self.assertTrue(row["family"].startswith("MD "))
                han = bytes(part for a in range(0xb0,0xf8) for b in range(0xa1,0xff)
                            for part in (a,b)).decode("gb2312","ignore")
                self.assertEqual(len(han),6763)
                self.assertTrue(book.covers(row,han),key)
            else:
                self.assertEqual(row["sha256"],row["originalSha256"])
            self.assertFalse(book.covers(row,"\U0010fffe"))
        self.assertEqual(set(book.read("pairs")),set(studio.read(studio.LOOKS/"index.json")))

    def test_all_roles_and_letters_without_fonttools_or_network(self):
        seen=set()
        with patch.dict(sys.modules,{"fontTools.ttLib":None}),patch.object(book,"urlopen") as network:
            for key, preset in studio.read(studio.LOOKS/"index.json").items():
                for title,subtitle in ((preset["title"],preset["subtitle"]),("海上明月","归来"),
                                       ("Homeward","Across the water"),("海上 01","NO. 01")):
                    plan = dict(style=key,title=title,subtitle=subtitle)
                    files,warnings = book.attach(plan)
                    self.assertFalse(warnings,(key,title))
                    self.assertEqual(plan["lettering"]["pair"],key)
                    self.assertEqual({"display","sans"},{r for f in plan["fonts"] for r in f["roles"]})
                    for entry in plan["fonts"]:
                        seen.add(entry["id"])
                        self.assertIn(entry["notice"],files)
                        meta,_ = font_assets.examine(entry, files[entry["file"]])
                        for role in entry["roles"]:
                            self.assertEqual(plan["lettering"][role]["weight"],meta["weight"])
            self.assertEqual(seen,set(book.read("faces")))
            network.assert_not_called()

    def test_auto_keeps_other_role_even_when_both_would_share_a_family(self):
        old = dict(style="alloy",title="零号",subtitle="春🐟")
        plan = old.copy()
        _,warnings = book.attach(plan)
        self.assertEqual(1,len(warnings))
        self.assertIn("sans",warnings[0])
        self.assertEqual(["display"], plan["fonts"][0]["roles"])
        self.assertNotIn("sans",plan["lettering"])
        with self.assertRaisesRegex(ValueError,"lacks glyphs"):
            book.attach(old,"alloy")
        with self.assertRaisesRegex(ValueError,"lacks glyphs"):
            book.attach(old,sans="marker")
        self.assertEqual(book.attach(old,"system"),({},[]))
        self.assertNotIn("fonts",old)

    def test_manual_pair_strict_fonts_and_duplicate_role(self):
        plan=dict(style="phase",title="河流",subtitle="枝叶")
        files,_=book.attach(plan,"current",display="wen-kai")
        self.assertEqual(len(files),2)
        self.assertEqual(plan["fonts"][0]["roles"],["display","sans"])
        self.assertEqual(plan["fonts"][0]["required"],"河流\n枝叶")
        self.assertEqual(plan["lettering"]["pair"],"current")
        with self.assertRaisesRegex(ValueError,"subtitle"):
            book.attach(dict(style="current",title="月"),sans="marker")
        with self.assertRaisesRegex(ValueError,"system|auto"):
            book.attach(plan,"system",display="wen-kai")
        with self.assertRaisesRegex(ValueError,"lacks glyphs"):
            book.attach(dict(style="current",title="月"),display="kode")
        with self.assertRaisesRegex(ValueError,"bundled WOFF2"):
            font_assets.examine({"id":"bad"},b"wOF2bad")

    def test_tracking_is_independent_and_survives_exact_zero(self):
        plan = dict(style="ledger", title="清晨", subtitle="DAWN")
        book.attach(plan, spacing={"display":0, "sans":-.08})
        self.assertEqual(plan["lettering"]["display"]["tracking"], 0)
        self.assertEqual(plan["lettering"]["sans"]["tracking"], -.08)
        for value in (float("inf"), float("nan"), -.081, .301, True, ".1"):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "tracking"):
                book.attach(plan,spacing={"display":value})
        with self.assertRaisesRegex(ValueError, "subtitle"):
            book.attach(dict(style="ledger",title="朝"),spacing={"sans":0})
        with self.assertRaisesRegex(ValueError, "auto"):
            book.attach(plan,"system",spacing={"display":0})
        with self.assertRaisesRegex(ValueError, "lacks glyphs"):
            book.attach(dict(style="current",title="🐟"),spacing={"display":0})

    def test_explicit_fetch_only_accepts_the_reviewed_blob(self):
        entry,url=book.origin("kode")
        src=self.root/"checkout"
        file=src/"docs"/entry["path"]
        file.parent.mkdir(parents=True)
        data,notice=book.bundled("kode")
        file.write_bytes(data)
        with patch.object(book,"urlopen") as network:
            book.fetch(["kode","kode"],self.root/"valid",src)
            self.assertEqual((self.root/"valid/kode.ttf").read_bytes(),data)
            self.assertEqual((self.root/"valid/kode.txt").read_bytes(),notice)
            file.write_bytes(data[:-1]+bytes([data[-1]^1]))
            with self.assertRaisesRegex(ValueError,"changed"):
                book.fetch(["kode"],self.root/"bad",src)
            with self.assertRaisesRegex(ValueError,"fresh"):
                book.fetch(["kode"],self.root/"valid",src)
            network.assert_not_called()
        self.assertFalse((self.root/"bad").exists())
        with patch.object(book,"urlopen",return_value=BytesIO(data)) as network:
            book.fetch(["kode"],self.root/"fetched")
            self.assertEqual(network.call_args.args[0],url)
            self.assertTrue(network.call_args.kwargs["context"].check_hostname)

    def test_offline_handoff_trusts_only_the_two_matching_digests(self):
        source=self.root/"cards"
        args=argparse.Namespace(source=source,style="current",title="清晨",subtitle="Dawn",portrait=True)
        studio.new_project(args,announce=False)
        plan=studio.read(source/"plan.json")
        plan["audio"]="none"
        plan.pop("qc")
        (source/"plan.json").write_text(studio.dump(plan),encoding="utf-8")
        with patch.dict(sys.modules,{"fontTools.ttLib":None}):
            handoff.pack(source,self.root/"cards.zip")
        with ZipFile(self.root/"cards.zip") as z:
            for row in plan["fonts"]:
                self.assertEqual(sha256(z.read("source/"+row["file"])).hexdigest(),row["sha256"])
                self.assertIn("source/"+row["notice"], z.namelist())
            self.assertNotIn(b"pip install",z.read("README.md"))
        one=plan["fonts"][0]
        for key in ("notice","file"):
            file=source/one[key]
            data=file.read_bytes()
            file.write_bytes(data+b"edited")
            with self.assertRaisesRegex(ValueError,"include-media"):
                handoff.pack(source,self.root/(key+".zip"))
            file.write_bytes(data)
        self.assertTrue(handoff.bundled_type(source,plan))

    def test_existing_film_trials_keep_the_original_id_and_only_the_declared_inputs(self):
        src = self.root/"original"
        studio.new_project(argparse.Namespace(source=src,style="current",title="逐风",
                                              subtitle="UPWIND",portrait=False),announce=False)
        original = (src/"plan.json").read_bytes()
        (src/"private.txt").write_text("unrelated",encoding="utf-8")
        choices = ["ink-brush","jin-bold","thorn","ink-brush"]
        generated = boards.alternatives_for_font(src,self.root/"board",choices)
        self.assertEqual(len(generated),3)
        for (label, folder), key in zip(generated,choices[1:]):
            self.assertEqual(label,"font-"+key)
            self.assertFalse((folder/"private.txt").exists())
            plan = studio.read(folder/"plan.json")
            face = plan["fonts"][0]
            self.assertEqual(face["id"],"ink-brush")
            self.assertEqual(face["required"],"逐风")
            self.assertEqual((folder/face["file"]).read_bytes(),book.bundled(key)[0])
            self.assertEqual(plan["lettering"]["display"]["weight"],book.read("faces")[key]["weight"])
            for field in ("title","subtitle","width","height","fps","shots","qc"):
                self.assertEqual(plan[field],json.loads(original)[field])
            for name in ("scene.js","score.json","type/pretesto.ttf"):
                self.assertEqual((folder/name).read_bytes(),(src/name).read_bytes())
            self.assertEqual((folder/"type/ink-brush.woff2").is_file(),key=="ink-brush")
            self.assertTrue(handoff.bundled_type(folder,plan))
        self.assertEqual((src/"plan.json").read_bytes(),original)
        for args in ([], ["bad","poster"], ["ink-brush","bad"], ["ink-brush","kode"],
                     ["ink-brush","thorn","thorn"], ["ink-brush","../escape"]):
            with self.subTest(args=args),self.assertRaises(ValueError):
                boards.alternatives_for_font(src,self.root/"bad",args)
        self.assertFalse((self.root/"bad").exists())

    def test_existing_film_can_share_a_file_between_roles(self):
        src = self.root/"same"
        studio.new_project(argparse.Namespace(source=src,style="current",title="逐风",subtitle="帆船周",
                                              portrait=False),announce=False)
        _,folder = boards.alternatives_for_font(src,self.root/"board",["ink-brush","wen-kai"])[0]
        plan = studio.read(folder/"plan.json")
        first,second = plan["fonts"]
        self.assertEqual(first["file"],second["file"])
        self.assertEqual(first["notice"],second["notice"])
        self.assertNotEqual(first["id"],second["id"])
        self.assertTrue(handoff.bundled_type(folder,plan))
        studio.build(folder,self.root/"preview",self.root,silent=True,announce=False)

    def test_proof_guards_before_network(self):
        target = self.root/"proof"
        with patch.object(book, "urlopen", side_effect=AssertionError("unexpected download")):
            for args, error in [(["Unknown"],"exact record"), (["Iosevka-Regular"],"--index"),
                                (["KodeMono-Regular","--role","sans"],"Supply text")]:
                with self.subTest(args=args), self.assertRaisesRegex(ValueError,error):
                    book.main(["proof", *args, "--title","Light","--out",str(target),"--download"])
            with patch.dict(sys.modules, {"fontTools.ttLib":None}):
                with self.assertRaisesRegex(ValueError,"font-requirements"):
                    book.main(["proof","KodeMono-Regular","--title","Kit","--out",str(target),"--download"])
            self.assertFalse(target.exists())
        item = type_proof.find("KodeMono-Regular")
        with self.assertRaisesRegex(ValueError, "file"):
            book.original(item)
        with patch.object(book,"urlopen",return_value=BytesIO(book.bundled("kode")[0]+b". ")):
            with self.assertRaisesRegex(ValueError, "changed"):
                book.original(item,download=True)

    @unittest.skipUnless(importlib.util.find_spec("fontTools"),"optional fontTools")
    def test_proof_is_editable_pinned_and_explicit_about_export(self):
        original, notice = book.bundled("kode")
        file, license_file = self.root/"type.ttf", self.root/"ofl.txt"
        file.write_bytes(original)
        license_file.write_bytes(notice)
        target = self.root/"proof"
        argv = ["proof","KodeMono-Regular","--file",str(file),"--notice",str(license_file),
                "--role","sans","--style","phase","--portrait","--title","相位","--out",str(target)]
        with patch.object(book, "urlopen", side_effect=AssertionError("unexpected download")):
            with self.assertRaisesRegex(ValueError,"missing required"):
                book.main([*argv,"--subtitle","序曲"])
            self.assertFalse(target.exists())
            book.main([*argv,"--subtitle","METER 42"])
            with self.assertRaisesRegex(ValueError,"fresh"):
                book.main([*argv,"--subtitle","METER 43"])
        proof = studio.read(target/"origin.json")
        self.assertEqual(proof["entry"], type_proof.find("KodeMono-Regular"))
        self.assertEqual(proof["sourceSha256"], sha256(original).hexdigest())
        self.assertEqual(proof["sourceSha256"], proof["fileSha256"])
        self.assertIsNone(proof["index"])
        source = target/"source"
        plan = studio.read(source/"plan.json")
        self.assertLess(plan["width"],plan["height"])
        face, = [e for e in plan["fonts"] if "sans" in e["roles"]]
        self.assertEqual((source/face["file"]).read_bytes(),original)
        self.assertIn(notice.strip(),(source/face["notice"]).read_bytes())
        self.assertTrue((target/"preview/preview.html").is_file())
        with self.assertRaisesRegex(ValueError,"include-media"):
            handoff.pack(source,self.root/"trial.zip")

    @unittest.skipUnless(importlib.util.find_spec("fontTools"),"optional fontTools")
    def test_ttc_requires_a_valid_explicit_index_and_renames_only_that_member(self):
        from fontTools.ttLib import TTCollection, TTFont
        data = book.bundled("kode")[0]
        with self.assertRaisesRegex(ValueError,"Only TTC"):
            type_proof.unpack(data,0)
        collection = TTCollection()
        collection.fonts = [TTFont(BytesIO(book.bundled(key)[0])) for key in ("space-bold","kode")]
        out = BytesIO()
        collection.save(out)
        collection.close()
        for bad in (None, -1, 2):
            with self.assertRaisesRegex(ValueError, "index"):
                type_proof.unpack(out.getvalue(), bad)
        payload, info = type_proof.unpack(out.getvalue(),1)
        self.assertFalse(payload.startswith(b"ttcf"))
        with TTFont(BytesIO(payload)) as chosen, TTFont(BytesIO(data)) as source:
            self.assertTrue(chosen["name"].getBestFamilyName().startswith("MD Proof "))
            self.assertEqual(info["family"],source["name"].getBestFamilyName())
            self.assertEqual(chosen.getBestCmap(),source.getBestCmap())
            for number in (0,13,14):
                self.assertEqual(chosen["name"].getDebugName(number),source["name"].getDebugName(number))

    def test_pin_rejects_drift_and_ambiguous_names(self):
        row = dict(name="Face",path="fonts/f.ttf",byte=3)
        data = ingest.index(json.dumps([row]).encode(),"0"*40)
        path = "docs/"+row["path"]
        oid = ingest.git_id(b"abc")
        for blobs in ({},{path:("x"*40,3)},{path:(oid,2)}):
            with self.assertRaises(ValueError):
                ingest.pin(data,blobs)
        ingest.pin(data,{path:(oid,3)})
        self.assertEqual(data["entries"][0]["gitBlob"],oid)
        data["entries"].append(dict(row,path="fonts/g.ttf"))
        with self.assertRaisesRegex(ValueError,"duplicate"):
            ingest.pin(data,{path:(oid,3),"docs/fonts/g.ttf":(oid,3)})

    def test_ingestion_rejects_malformed_metadata(self):
        row=dict(name="Example",path="fonts/trial.ttf",home="https://example.com",byte=20)
        for bad in (dict(path="../a.ttf"),dict(path="fonts/../../a.otf"),dict(path="fonts/.a.ttf"),
                    dict(path="fonts/a.js"),dict(home="javascript:foo"),dict(byte=0),dict(name="")):
            with self.subTest(bad=bad),self.assertRaises(ValueError):
                ingest.index(json.dumps([{**row,**bad}]).encode(),"0"*40)
        with self.assertRaises(ValueError):
            ingest.index(json.dumps([row,row]).encode(),"0"*40)
        index=ingest.index(json.dumps([row]).encode(),"1"*40)
        self.assertEqual(index["entries"][0]["license"],"")


if __name__=="__main__":
    unittest.main()

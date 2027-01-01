"""Font scope, notices, glyph declarations and the boundary of coverage evidence."""
from base64 import b64encode
from hashlib import sha256
from importlib.util import find_spec
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[1]
SAMPLE=ROOT/"examples/night-post"
sys.path.insert(0,str(ROOT/"skills/motion-director/scripts"))
import font_assets
import handoff
from qc_layout import Audit, font_coverage
import studio


class FontTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        self.src=self.root/"原稿"
        self.src.mkdir()
        self.out=self.root/"proof"
        self.face=dict(id="post",file="night-post.ttf",required="夜邮 24 · NIGHT POST\n",
                       roles=["display"],notice="LETTERING-LICENSE.txt",credit="Original · MIT")
        self.plan=dict(width=640,height=360,fps=30,style="press",audio="none",
                       shots=[dict(id="card",frames=10,expect="Postmark")],fonts=[self.face])
        for key in ("file","notice"):
            shutil.copyfile(SAMPLE/self.face[key],self.src/self.face[key])
        self.payload=(self.src/self.face["file"]).read_bytes()
        (self.src/"scene.js").write_text('globalThis.drawFrame=s=>s.fill("#ffeecc");')
        self.save()

    def save(self):
        (self.src/"plan.json").write_text(json.dumps(self.plan),encoding="utf-8")

    def test_optional(self):
        with patch.dict(sys.modules,{"fontTools.ttLib":None}):
            with self.assertRaisesRegex(ValueError,"font-requirements.txt"):
                studio.build(self.src,self.out,self.root,announce=False)
            self.assertFalse(self.out.exists())
            del self.plan["fonts"]
            self.save()
            studio.build(self.src,self.out,self.root,announce=False)
            self.assertFalse((self.out/"motion/fonts.js").exists())
            self.assertNotIn("font-info.js",(self.out/"preview.html").read_text(encoding="utf-8"))

    def test_declarations(self):
        (self.src/"link.ttf").symlink_to(self.src/self.face["file"])
        for key,value in (("file","/post.ttf"),("file","./night-post.ttf"),("file","../font.ttf"),
                ("file","link.ttf"),("file","shared\\post.ttf"),("notice","night-post.ttf"),
                ("notice",".env"),("weight",False),("weight",1001),("style","oblique"),
                ("roles",["title"]),("roles","sans"),("required",23),("id","con"),
                ("id","../post"),("strict","true"),("credit",[]),("sha256","123"),("typo",1)):
            with self.subTest(key=key,value=value),self.assertRaises(ValueError):
                font_assets.declarations({"fonts":[{**self.face,key:value}]},self.src)
        for change in [dict(id="POST",roles=[]),dict(id="second")]:
            with self.assertRaises(ValueError):
                font_assets.declarations({"fonts":[self.face,{**self.face,**change}]},self.src)
        with self.assertRaisesRegex(ValueError,"include-media"):
            handoff.pack(self.src,self.root/"font.zip")

    def test_coverage(self):
        audit=Audit(self.plan,30)
        rows=[dict(frame=n,fonts=[dict(id="post",points=3,missing=[0x96ea,0x1f4ee])])
              for n in (0,1,4)]
        rows.extend([dict(frame=5,fonts=[]),dict(frame=6)])
        self.assertEqual(font_coverage(audit,rows),{"post":dict(measured_frames=3,missing=[0x96ea,0x1f4ee])})
        self.assertEqual([(w["code"],w["frame"],w["end_frame"]) for w in audit.warnings],
                         [("font_fallback",0,2),("font_fallback",4,5),("font_coverage",6,7)])
        for change in [dict(id="unknown"),dict(points=1),dict(missing=[True]),
                       dict(missing=[13,13]),dict(missing=[0x110000])]:
            with self.assertRaises(ValueError):
                font_coverage(audit,[dict(frame=5,fonts=[{**rows[0]["fonts"][0],**change}])])

    @unittest.skipUnless(find_spec("fontTools"),"optional fontTools")
    def test_mappings_and_hash(self):
        meta,spans=font_assets.examine(self.face,self.payload)
        points={cp for lo,hi in spans for cp in range(lo,hi+1)}
        self.assertEqual(points,set(map(ord,self.face["required"].rstrip("\n"))))
        self.assertEqual(meta["mapped"],14)
        self.assertEqual(meta["sha256"],sha256(self.payload).hexdigest())
        for update,data,reason in [(dict(sha256="0"*64),self.payload,"bytes changed"),
                (dict(required="夜雪📮",strict=False),self.payload,r"U\+96EA U\+1F4EE"),
                ({} ,b"not opentype","standalone"),({},self.payload[:9],"Unreadable")]:
            with self.assertRaisesRegex(ValueError,reason):
                font_assets.examine({**self.face,**update},data)

    @unittest.skipUnless(find_spec("fontTools"),"optional fontTools")
    def test_rebuild_and_delivery(self):
        dest=self.root/"proof.ttf"
        subprocess.run([sys.executable,str(SAMPLE/"build_type.py"),str(dest)],check=True)
        import fontTools
        if fontTools.__version__=="4.62.1":
            self.assertEqual(dest.read_bytes(),self.payload)
        self.assertEqual(font_assets.examine(self.face,dest.read_bytes())[1],
                         font_assets.examine(self.face,self.payload)[1])
        archive=self.root/"project.zip"
        manifest=handoff.pack(self.src,archive,include_media=True)
        self.assertEqual(manifest,handoff.check(archive))
        with ZipFile(archive) as z:
            self.assertEqual(z.read("source/night-post.ttf"),self.payload)
            self.assertIn(b64encode(self.payload),z.read("preview/font-info.js"))
            self.assertEqual(z.read("preview/font-notices/post.txt"),z.read("source/LETTERING-LICENSE.txt"))
            self.assertEqual(json.loads(z.read("preview/fonts.json"))[0]["family"],"Night Post Display")
            self.assertIn(b"font-requirements.txt",z.read("README.md"))
            self.assertNotIn(str(self.src).encode(),z.read("preview/preview.html"))


if __name__=="__main__":
    unittest.main()

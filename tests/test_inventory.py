"""End-to-end gallery inventory, decoded still swaps and package association."""
from contextlib import redirect_stdout
import io
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"))
import handoff
import inventory
import media
import review


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "needs local FFmpeg")
class InventoryTests(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)/"测试 100%"
        self.root.mkdir()
        src = self.root/"project"
        src.mkdir()
        self.movie = self.root/"原画 #1.mp4"
        self.folder = self.root/"review"
        self.collection = self.root/"films.json"
        self.assets = self.root/"project.zip"
        self.dest = self.root/"放映 清单"
        subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","testsrc2=s=320x180:r=12:d=1",
                        "-an","-c:v","libx264","-pix_fmt","yuv420p",self.movie],check=True)
        plan = dict(width=320,height=180,fps=12,audio="none",style="press",
                    shots=[dict(id="chart",frames=12,expect="Motion")])
        (src/"plan.json").write_text(json.dumps(plan),encoding="utf-8")
        (src/"scene.js").write_text('globalThis.drawFrame=s=>s.fill("#e0e0e0");')
        # Deliberately a different scene. A source-only handoff cannot prove its rendered output.
        handoff.pack(src,self.assets)
        self.report = review.inspect(self.movie, plan, self.folder, evidence=True)
        self.view = dict(width=320,height=180,frames=12,fps=12,movie=self.movie.name,
                         poster="review/still-0001.png",review="review/index.html",source=self.assets.name)
        self.title = "</script><img> INVENTORY_JSON"
        self.film = dict(id="pulse",name=self.title,zh="变化",category="练习",genre="Study",
                         description="A moving chart",detail="移动图形",versions=[self.view])

    def run_job(self, complete=True, **edits):
        self.view.update(edits)
        self.collection.write_text(json.dumps(dict(films=[self.film])),encoding="utf-8")
        with redirect_stdout(io.StringIO()):
            return inventory.build(self.collection,self.dest,complete)

    def test_complete_digest_links_and_thumbnail(self):
        book = self.run_job()
        saved = json.loads((self.dest/"inventory.json").read_text(encoding="utf-8"))
        self.assertEqual(book,saved)
        self.assertEqual(book["frames"],12)
        self.assertEqual(book["stills"],len(self.report["samples"]))
        item = book["movies"][0]
        self.assertEqual(item["editorial_review"],"pending")
        self.assertFalse(item["package"]["receipt"])
        self.assertEqual(item["sha256"],media.digest(self.movie))
        self.assertEqual(item["package"]["sha256"],media.digest(self.assets))
        self.assertIn("%20%231.mp4",item["links"]["movie"])
        self.assertIsNone(item["first_audio"])
        self.assertTrue((self.dest/item["thumbnail"]["file"]).read_bytes().startswith(b"\xff\xd8"))
        page = (self.dest/"index.html").read_text(encoding="utf-8")
        self.assertNotIn(self.title,page)
        self.assertNotIn(str(self.root),page)
        with self.assertRaisesRegex(ValueError,"fresh"):
            self.run_job()

    def test_wrong_still_at_valid_frame_is_rejected(self):
        before,middle = (self.folder/s["file"] for s in self.report["samples"][:2])
        middle.write_bytes(before.read_bytes())
        with self.assertRaisesRegex(ValueError,"PNG differs from master at frame 6"):
            self.run_job()
        self.assertFalse(self.dest.exists())

    def test_disagreeing_list_and_page(self):
        with self.assertRaisesRegex(ValueError,"Screening list"):
            self.run_job(width=640)
        page = self.folder/"index.html"
        page.write_text("<html></html>")
        with self.assertRaisesRegex(ValueError,"embedded report"):
            self.run_job(width=320)
        self.assertFalse(self.dest.exists())

    def test_movie_only_and_required_inputs(self):
        self.view.pop("source")
        self.view.pop("review")
        with self.assertRaisesRegex(ValueError,"Complete inspection"):
            self.run_job()
        record = self.run_job(complete=False)["movies"][0]
        self.assertNotIn("package",record)
        self.assertNotIn("review",record)
        self.assertNotIn("thumbnail",record)

    def test_linked_preview_checks_each_archived_member(self):
        preview = self.root/"preview"
        preview.mkdir()
        with ZipFile(self.assets) as package:
            for key in package.namelist():
                if key.startswith("preview/"):
                    package.extract(key,self.root)
        (preview/"scene.js").write_text("/* changed */")
        with self.assertRaisesRegex(ValueError,"Preview differs"):
            self.run_job(preview="preview/preview.html")
        self.assertFalse(self.dest.exists())

    def test_extra_numbered_image_or_malformed_dimensions(self):
        samples = self.report["samples"]
        extra = self.folder/f"still-{len(samples)+1:04d}.png"
        extra.write_bytes((self.folder/samples[0]["file"]).read_bytes())
        with self.assertRaisesRegex(ValueError,"extra numbered"):
            self.run_job()
        extra.unlink()
        (self.folder/samples[0]["file"]).write_bytes(b"bad")
        with self.assertRaisesRegex(ValueError,"Invalid PNG"):
            self.run_job()
        self.assertFalse(self.dest.exists())


if __name__=="__main__":
    unittest.main()

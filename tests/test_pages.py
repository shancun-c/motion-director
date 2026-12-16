"""Exercise the public build boundary without a network or a release download."""
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO/"tools"))
sys.path.insert(0, str(REPO/"skills/motion-director/scripts"))
import build_pages as pages
import gallery
import typebook


class PagesTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.archive = self.root/"screening.zip"
        with zipfile.ZipFile(self.archive, "w") as z:
            z.writestr(pages.PREFIX+"collection.json", '{"films":[]}')
            z.writestr(pages.PREFIX+"clips/0001.mp4", b"movie")
            z.writestr(pages.PREFIX+"clips/0002.jpg", b"still")
            z.writestr("clips/0003.mp4", b"outside the approved root")
            for path in ["../../outside", "clips/../outside", "clips/secret.mp4", "private/index.html",
                         "clips/0001.mp4.exe", "program.js", "work/source.zip"]:
                z.writestr(pages.PREFIX+path, b"not public")

    def test_rejects_unverified_release_before_writing(self):
        with self.assertRaisesRegex(ValueError, "Expected motion-director-screening.zip"):
            pages.build(self.archive, self.root/"show")
        self.assertEqual(list(self.root.iterdir()), [self.archive])

    def test_never_overwrites_an_existing_site(self):
        with self.assertRaisesRegex(ValueError, "new output folder"):
            pages.build(self.archive, self.root)
        self.assertTrue(self.archive.is_file())

    def test_only_copies_numbered_media_and_manifest(self):
        out = self.root/"public"
        out.mkdir()
        with patch.object(pages, "SCREENING_SHA256", hashlib.sha256(self.archive.read_bytes()).hexdigest()):
            self.assertEqual(pages.extract_media(self.archive, out), {"films":[]})
        self.assertEqual({p.relative_to(out).as_posix() for p in out.rglob("*") if p.is_file()},
                         {"collection.json", "clips/0001.mp4", "clips/0002.jpg"})
        self.assertFalse((self.root/"outside").exists())
        with self.assertRaisesRegex(ValueError, "movie list"):
            pages.movies({"films":[], "looks":{}}, out, self.root/"site")

    def test_css_faces_are_external_and_keep_their_notices(self):
        runtime = []
        bundle = gallery.font_program(self.root, runtime, css_fonts=True)
        entries = json.loads(runtime[0].split("=", 1)[1].rstrip(";"))
        self.assertEqual({e["id"] for e in entries}, set(bundle["faces"]))
        self.assertTrue(all(e["css"] and "data" not in e for e in entries))
        for key, face in typebook.read("faces").items():
            with self.subTest(font=key):
                data, notice = typebook.bundled(key)
                self.assertEqual((self.root/"type"/face["file"]).read_bytes(), data)
                self.assertEqual((self.root/"type"/face["notice"]).read_bytes(), notice)

    def test_only_high_bitrate_hd_cuts_get_a_lighter_stream(self):
        site = self.root/"site"
        (site/"clips").mkdir(parents=True)
        views = []
        for index, (width, height, size) in enumerate([
                (1920, 1080, 200001), (1080, 1920, 200001), (1920, 1080, 200000), (720, 1280, 200001)]):
            movie = f"clips/{index:04}.mp4"
            views.append(dict(width=width, height=height, frames=30, fps=30, movie=movie))
            (site/movie).write_bytes(bytes(size))
        with patch.object(pages, "encode") as encode:
            pages.add_lite_versions({"films":[{"versions":views}]}, self.root, site)
        self.assertEqual(encode.call_count, 2)
        for args, kwargs in encode.call_args_list:
            self.assertTrue(kwargs["lite"])
            self.assertEqual(args[0].parent, self.root/"clips")
            self.assertEqual(args[1].parent, site/"clips")
        self.assertEqual(views[0]["lite"], dict(movie="clips/0000-lite.mp4", width=960, height=540))
        self.assertEqual(views[1]["lite"], dict(movie="clips/0001-lite.mp4", width=540, height=960))
        self.assertNotIn("lite", views[2])
        self.assertNotIn("lite", views[3])

    def test_standard_gallery_still_inlines_fonts(self):
        runtime = []
        gallery.font_program(self.root, runtime)
        entries = json.loads(runtime[0].split("=", 1)[1].rstrip(";"))
        self.assertTrue(entries and all(e["data"] and "css" not in e for e in entries))
        self.assertFalse(any((self.root/"type").glob("*.woff2")))
        self.assertFalse(any((self.root/"type").glob("*.ttf")))

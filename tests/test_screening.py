"""The portable gallery has a separate public field list and copies no working files."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"))
import gallery
import studio


class PortableTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.src = self.root/"原件"
        self.src.mkdir()
        self.manifest = self.src/"collection.json"
        self.dest = self.root/"show"
        self.movie = self.src/"private take ♬#.MP4"
        self.movie.write_bytes(b"\x00\x00\x00\x20ftypisom" + bytes(range(251)))
        self.poster = self.src/"private proof.jpg"
        self.poster.write_bytes(b"\xff\xd8\xff\xe0image")
        image = self.src/"notes.png"
        image.write_bytes(b"\x89PNG\r\n\x1a\nink")
        names = {"name":"Passage", "zh":"穿行", "internal":"private"}
        text = {**names, "detail":"开场", "description":"Opening"}
        self.view = dict(width=320,height=240,frames=60,fps=30,
                         movie=self.movie.name,poster=self.poster.name,
                         preview="out/scratch.html",source="not-available.zip",
                         review="not-available.html",log="private.html",
                         chapters=[{**names,"frame":0}],
                         notes=[{**text,"image":image.name,"frame":19}])
        self.data = dict(films=[dict(**text, id="passage", genre="Film", category="电影",
                                     components=["type.reel"], versions=[self.view])],
                         looks={"press":{"wide":{"movie":self.movie.name,"source":"private"}}},
                         resources=[{"file":"unknown.html"}], extra="private")

    def build(self, **options):
        self.manifest.write_text(studio.dump(self.data),encoding="utf-8")
        with patch.object(gallery,"write_site") as write:
            result = gallery.build(self.dest, self.manifest, portable=True, **options)
        self.assertEqual(result,self.dest/"index.html")
        site = write.call_args[0][1]
        self.assertEqual(site["resources"],[])
        self.assertNotIn("private",json.dumps(site))
        return studio.read(self.dest/"collection.json")

    def test_only_display_fields_and_no_source_names(self):
        self.view["notes"][0]["image"] = "../private.png"
        result = self.build()
        self.assertEqual(set(result),{"looks","films"})
        view = result["films"][0]["versions"][0]
        self.assertEqual(set(view),{"width","height","frames","fps","movie","poster","chapters"})
        self.assertNotIn("private",json.dumps(result))
        self.assertEqual(view["movie"],result["looks"]["press"]["wide"])
        self.assertEqual(len(list((self.dest/"clips").iterdir())),2)
        self.assertEqual((self.dest/view["movie"]).read_bytes(),self.movie.read_bytes())
        self.assertEqual((self.dest/view["poster"]).read_bytes(),self.poster.read_bytes())
        with self.assertRaisesRegex(ValueError,"new output"):
            self.build()

    def test_bilingual_display_fonts_are_only_catalog_ids(self):
        film = self.data["films"][0]
        for value in (None, [], {}, {"zh":"unknown"}, {"en":"../../outside.ttf"},
                      {"zh":"space-bold"}, {"zh":["thorn"]}, {"zh":"thorn","code":"private"}):
            film["titleFonts"] = value
            with self.subTest(value=value), self.assertRaisesRegex(ValueError,"font"):
                self.build()
            self.assertFalse(self.dest.exists())
        film["titleFonts"] = {"zh":"thorn", "en":"public-black"}
        self.assertEqual(self.build()["films"][0]["titleFonts"],film["titleFonts"])

    def test_notes_are_opt_in(self):
        result = self.build(with_notes=True)
        note = result["films"][0]["versions"][0]["notes"][0]
        self.assertNotIn("internal",note)
        self.assertEqual(note["zh"],"穿行")
        self.assertEqual((self.dest/note["image"]).read_bytes(),(self.src/"notes.png").read_bytes())
        self.assertEqual(len(list((self.dest/"clips").iterdir())),3)

    def test_reject_escapes_and_type_confusion_and_discard_staged_files(self):
        outside = self.root/"history.mp4"
        outside.write_bytes(self.movie.read_bytes())
        (self.src/"linked.mp4").symlink_to(outside)
        (self.src/"elsewhere").symlink_to(self.root,target_is_directory=True)
        (self.src/"clip.mp4").write_text("contents of a note",encoding="utf-8")
        saved = dict(self.view)
        for fields in ({"movie":x} for x in ("../history.mp4",str(self.movie),"linked.mp4",
                "elsewhere/history.mp4","clip.mp4",self.poster.name,"missing.mp4",None)):
            with self.subTest(fields=fields), self.assertRaises(ValueError):
                self.view.update(fields)
                self.build()
            self.assertFalse(self.dest.exists())
        self.view.update(saved,poster=self.movie.name)
        with self.assertRaises(ValueError):
            self.build()
        self.view.update(saved,frames=0)
        with self.assertRaisesRegex(ValueError,"frames"):
            self.build()
        self.assertEqual(set(self.root.iterdir()),{self.src,outside})

    def test_no_implicit_portability_or_inclusion(self):
        with self.assertRaisesRegex(ValueError,"--collection"):
            gallery.build(self.dest,portable=True)
        with self.assertRaisesRegex(ValueError,"--portable"):
            gallery.build(self.dest,with_notes=True)
        self.data = {}
        with self.assertRaisesRegex(ValueError,"movies"):
            self.build()

"""Project assembly, local media boundaries and catalog integrity without a browser."""
from contextlib import redirect_stdout
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest

SCRIPTS = Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"
sys.path.insert(0,str(SCRIPTS))
import gallery
import library
import media
import studio


class StudioTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.src = self.root/"源 文件"
        self.src.mkdir()
        self.out = self.root/"generated"
        self.plan = dict(title="<b>&",width=1920,height=1080,audio="none",fps=30,style="alloy",
                         shots=[dict(id="opening",frames=30,expect="Test")])
        (self.src/"scene.js").write_text("globalThis.drawFrame=s=>{};",encoding="utf-8")

    def save(self):
        (self.src/"plan.json").write_text(json.dumps(self.plan),encoding="utf-8")

    def build(self, **kw):
        self.save()
        with redirect_stdout(io.StringIO()):
            return studio.build(self.src,self.out,self.root,**kw)

    def test_silent_preview(self):
        self.plan.update(audio="required",qc={"cues":[{"id":"start","frame":0}],"min_text_px":48})
        built = self.build(portrait=True,short_side=540,silent=True)
        self.assertEqual([built["width"],built["height"]],[540,960])
        self.assertEqual(built["qc"],{"min_text_px":24})
        self.assertEqual(studio.read(self.src/"plan.json"),self.plan)
        html = (self.out/"preview.html").read_text(encoding="utf-8")
        self.assertIn("&lt;b&gt;&amp;",html)
        for term in ["gsap","<audio","peaks.js","media.js","captions.js","http:","https:"]:
            self.assertNotIn(term,html)
        self.assertFalse((self.out/"index.html").exists())
        with self.assertRaises(ValueError):
            self.build(silent=True)

    def test_preview_has_director_controls_but_renderer_does_not(self):
        self.plan["shots"] = [dict(id="a",frames=1,expect="Cut"),
                              dict(id="b",frames=9,expect="Hold")]
        self.build()
        html = (self.out/"preview.html").read_text(encoding="utf-8")
        for name in ("shot-rail", "shot-select", "shot-start", "shot-mid",
                     "shot-end", "prev-shot", "next-shot", "marker-select"):
            self.assertIn('id="'+name+'"',html)
        self.assertIn("F9 · 0.33 s total", html)
        self.assertNotIn("shot-rail", studio.page(self.plan,10,[],False,True))
        self.assertEqual(studio.read(self.out/"plan.json")["shots"], self.plan["shots"])

    def test_coordinate_rules(self):
        region = dict(id="edge",x=1918,y=1078,w=2,h=2,start=0,end=20,max_hold_frames=2)
        self.plan.update(qc={"regions":[region]})
        self.save()
        with self.assertRaisesRegex(ValueError,"regions"):
            studio.plan_for(self.src,portrait=True)
        data = self.build(short_side=540)
        self.assertEqual(data["qc"]["regions"],[{**region,"x":958,"y":538}])

    def test_portrait_calibration(self):
        region = dict(id="edge",x=126,y=453,w=306,h=198,start=9,end=15,max_hold_frames=1)
        touch = {**region,"x":24,"y":1500,"w":270,"h":180}
        self.plan.update(qc={"regions":[region],"min_text_px":24,"holds":[[25,30]]},
                         portrait_qc={"regions":[touch],"min_text_px":42})
        self.save()
        wide,_ = studio.plan_for(self.src)
        self.assertEqual(wide["qc"]["regions"],[region])
        self.assertNotIn("portrait_qc",wide)
        tall = self.build(portrait=True,short_side=540)
        self.assertEqual(tall["qc"],{"holds":[[25,30]],"min_text_px":21,
            "regions":[{**touch,"x":12,"y":750,"w":135,"h":90}]})
        self.assertNotIn("portrait_qc",tall)
        for bad in [None, {"regions":[{**touch,"x":940}]},
                    {"fps":25}, {"cues":[]}, {"safe":[0,.6,0,.6]}]:
            self.plan["portrait_qc"]=bad
            self.save()
            with self.subTest(bad=bad),self.assertRaises(ValueError):
                studio.plan_for(self.src,portrait=True)

    def test_portrait_strokes_follow_reading_windows(self):
        window = dict(id="title", text="Main", start=3, end=11)
        self.plan.update(qc={"reads":[window],"strokes":"all"},
                         portrait_qc={"reads":[]})
        self.save()
        with self.assertRaisesRegex(ValueError,"qc.strokes"):
            studio.plan_for(self.src)
        self.plan["portrait_qc"]["strokes"] = False
        self.save()
        self.assertEqual(studio.plan_for(self.src)[0]["qc"], self.plan["qc"])
        self.assertEqual(studio.plan_for(self.src, portrait=True)[0]["qc"], self.plan["portrait_qc"])

    def test_bad_plans(self):
        for opts in [dict(style="x"),dict(fps="30"),dict(audio="required"),dict(height=1079),
                     dict(modules="no"),dict(assets={}),dict(captions={"file":"missing.srt"})]:
            base = self.plan
            self.plan = {**base,**opts}
            with self.subTest(opts=opts),self.assertRaises(ValueError):
                self.build()
            self.assertFalse(self.out.exists())
            self.plan = base
        with self.assertRaisesRegex(ValueError,"GSAP"):
            self.build(render=True)
        with self.assertRaisesRegex(ValueError,"even"):
            self.build(short_side=271)

    def test_module_scope(self):
        external = self.root/"outside.js"
        external.write_text("void 0")
        (self.src/"link.js").symlink_to(external)
        for name in ("Peaks.js","cues.js","media-info.js","title.js"):
            (self.src/name).touch()
        for modules in [["link.js"],["Peaks.js"],["cues.js"],["media-info.js"],
                        ["../outside.js"],["title.js","title.js"],["scene.js"]]:
            self.plan.update(modules=modules)
            with self.subTest(modules=modules),self.assertRaises(ValueError):
                self.build()
        self.plan.update(modules=["title.js"])
        self.build()
        html = (self.out/"preview.html").read_text()
        self.assertLess(html.index("title.js"),html.index("scene.js"))

    def test_asset_scope(self):
        external = self.root/"private.png"
        external.touch()
        (self.src/"link.png").symlink_to(external)
        (self.src/"art.png").touch()
        data = dict(id="art",kind="image",file="art.png")
        for opts in [dict(file=str(external)),dict(file="link.png"),dict(file="../private.png"),
                     dict(file="https://example.invalid/x.png"),dict(start=-1),dict(frames=31),
                     dict(frames=True),dict(id="a/b"),dict(format="js"),{"from":2},
                     dict(kind="video"),dict(maxSide=0),dict(license_id="old")]:
            with self.subTest(opts=opts),self.assertRaises(ValueError):
                media.resolve({**data,**opts},self.src,30,1920)
        self.plan.update(assets=[data,data])
        with self.assertRaisesRegex(ValueError,"different id"):
            self.build()

    def test_still_and_sidecar(self):
        art = self.src/"标 志.png"
        subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","color=red:s=82x32",
                        "-frames:v","1",str(art)],check=True)
        (self.src/"words.srt").write_text("1\n00:00:00,000 --> 00:00:01,000\n一片红\n",encoding="utf-8")
        self.plan.update(assets=[dict(id="flag",file=art.name,kind="image",maxSide=42,credit="test")],
                         captions={"mode":"sidecar","file":"words.srt"})
        self.build()
        data = studio.read(self.out/"media.json")
        self.assertEqual(data["assets"][0]["sha256"], media.digest(art))
        self.assertNotIn(str(self.root), json.dumps(data))
        self.assertIn("data:image/png;base64,", (self.out/"media/flag/0.js").read_text())
        self.assertFalse((self.out/"media/flag/1.js").exists())
        self.assertIn("一片红",(self.out/"captions.vtt").read_text(encoding="utf-8"))
        self.assertNotIn("cues.js",(self.out/"preview.html").read_text())

    def test_trim_after_normalization(self):
        movie = self.src/"half.mov"
        subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","testsrc2=s=64x36:r=12:d=0.5",
                        "-c:v","mpeg4",str(movie)],check=True)
        asset = {"id":"roll","kind":"video","file":"half.mov","frames":14,"from":2,"format":"jpeg"}
        self.plan.update(assets=[asset])
        with self.assertRaisesRegex(ValueError,"found 13"):
            self.build()
        self.assertFalse(self.out.exists())
        asset.update(frames=13,credit="Original test grid")
        self.build()
        self.assertEqual(len(list((self.out/"media/roll").glob("*.js"))),13)

    def test_custom_title_and_no_default_tagline(self):
        dest = self.root/"title"
        args = SimpleNamespace(style="press",title="FORM\n新作",subtitle=None,portrait=True,source=dest)
        with redirect_stdout(io.StringIO()):
            studio.new_project(args)
        plan = studio.read(dest/"plan.json")
        self.assertEqual((plan["title"],plan["subtitle"]),("FORM\n新作",""))
        self.assertEqual(plan["height"],1920)
        args.title="a\nb\nc"
        with self.assertRaises(ValueError):
            studio.new_project(args)


class LibraryTests(unittest.TestCase):
    def test_every_entry_resolves(self):
        data = library.catalog()
        for item in data["components"]:
            self.assertEqual(library.search(data,item["id"])[0]["id"],item["id"])
            for portrait,lang in [(True,"en"),(False,"zh")]:
                plan,score,code = library.project(data,item,portrait,lang)
                self.assertIn("drawFrame",code)
                self.assertIn("events",score)
                self.assertEqual(plan["title"],item["english" if portrait else "title"])
                self.assertIn(plan["style"],studio.read(studio.LOOKS/"index.json"))
                self.assertEqual(plan["width"]<plan["height"],portrait)
        self.assertEqual({i["id"].split(".")[0] for i in data["components"]},set(data["groups"]))
        self.assertTrue(library.search(data,"转场","cut"))
        self.assertFalse(library.search(data,"!%missing"))
        with self.assertRaises(ValueError):
            library.entry(data,"nonexistent")

    def test_screening_links(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            manifest = root/"films.json"
            movie = root/"a 1#.mp4"
            movie.touch()
            data = {"looks":{"press":{"wide":movie.name}}}
            studio.write(manifest,studio.dump(data))
            result = gallery.prepare_media(manifest,root/"watch")
            self.assertEqual(result["looks"]["press"]["wide"],"../a%201%23.mp4")
            alias = root/"alias"
            alias.symlink_to(root,target_is_directory=True)
            aliased = gallery.prepare_media(alias/manifest.name,alias/"watch")
            self.assertEqual(aliased,result)
            movie.unlink()
            with self.assertRaisesRegex(ValueError,"Missing screening asset"):
                gallery.prepare_media(manifest,root)

    def test_screening_cues(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for file in ("片段.mp4","a #.jpg","reader.html"):
                (root/file).touch()
            manifest = root/"collection.json"
            def prepare(**patch):
                data = {"films":[film], **patch}
                manifest.write_text(studio.dump(data), encoding="utf-8")
                return gallery.prepare_media(manifest,root/"watch")
            title = dict(zh="入画",name="Arrival")
            line = dict(**title,description="Draw a line",detail="画一条线")
            one = dict(**title,frame=0)
            two = dict(**title,frame=20)
            note = dict(**line,image="a #.jpg",frame=30)
            view = dict(movie="片段.mp4",poster="a #.jpg",width=400,height=400,frames=60,
                        fps=30,chapters=[one,two],notes=[note],audition="reader.html",recheck="reader.html")
            film = dict(**line,id="anchor",genre="Essay",category="随笔",
                        components=["shape.pen"],versions=[view])
            resource = dict(**line,file="reader.html")
            result = prepare(resources=[resource])
            self.assertEqual(result["films"][0]["versions"][0]["notes"][0]["image"],"../a%20%23.jpg")
            self.assertEqual(result["resources"][0]["file"],"../reader.html")
            for key in ("recheck","audition"):
                self.assertEqual(result["films"][0]["versions"][0][key],"../reader.html")
            look = prepare(looks={"press":{"wide":{"movie":"片段.mp4","review":"reader.html"}}})
            self.assertEqual(look["looks"]["press"]["wide"]["review"],"../reader.html")
            for bad in [dict(films=[film,film]),dict(films=[None]),dict(films=[{**film,"id":None}]),
                        dict(films=[{**film,"components":["unknown"]}]),dict(resources=[title]),
                        dict(looks={"press":{"square":"a #.jpg"}}),dict(looks={"typo":{}}),
                        dict(looks={"press":{"wide":{"source":"a #.jpg"}}})]:
                with self.subTest(bad=bad), self.assertRaises(ValueError):
                    prepare(**bad)
            for bad in [dict(chapters=[two,one]),dict(chapters=[one,one]),dict(chapters=[None]),
                        dict(chapters=[{**one,"frame":True}]),dict(notes=[{**note,"frame":60}]),
                        dict(notes=[{**note,"image":"missing.jpg"}]),dict(notes=[one]),
                        dict(notes=[{**note,"zh":""}]),dict(notes=None),dict(name="custom"),
                        dict(movie=None),dict(recheck="missing"),dict(audition=None),
                        dict(poster="https://example.org/film.jpg")]:
                with self.subTest(bad=bad), self.assertRaises(ValueError):
                    prepare(films=[{**film,"versions":[{**view,**bad}]}])


if __name__=="__main__":
    unittest.main()

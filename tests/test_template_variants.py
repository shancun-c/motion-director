"""Exercise the real CLI and opt-in Chromium against a bundled original scene."""
from hashlib import sha256
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT/"skills/motion-director"
SOURCE = SKILL/"assets/templates/brand-card"
CLI = SKILL/"scripts/variants.py"
STUDIO = SKILL/"scripts/studio.py"
CHROME = os.environ.get("HYPERFRAMES_BROWSER_PATH")


def run(*args):
    return subprocess.run([sys.executable,*map(str,args)],capture_output=True,text=True,
                          encoding="utf-8",env=dict(os.environ,PYTHONIOENCODING="utf-8"))


def fingerprints(folder):
    return {p.name:sha256(p.read_bytes()).hexdigest() for p in folder.iterdir() if p.is_file()}


class VariantTests(unittest.TestCase):
    def test_transient_publish_lock_retries_but_permanent_or_collision_fails(self):
        sys.path.insert(0,str(SKILL/"scripts"))
        import studio
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            source=root/"prepared"
            source.mkdir()
            target=root/"target"
            normal=Path.rename
            error=PermissionError("simulated sharing lock")
            error.winerror=5
            def once(path, dest):
                if not seen:
                    seen.append(True)
                    raise error
                return normal(path,dest)
            seen=[]
            with patch.object(Path,"rename",once), patch.object(studio.time,"sleep") as sleep:
                studio.publish_folder(source,target)
                sleep.assert_called_once_with(.05)
            self.assertTrue(target.is_dir())
            self.assertFalse(source.exists())
            source.mkdir()
            with patch.object(Path,"rename") as rename:
                with self.assertRaises(ValueError):
                    studio.publish_folder(source,target)
                rename.assert_not_called()
            target=root/"other"
            with patch.object(Path,"rename",side_effect=error) as rename, patch.object(studio.time,"sleep"):
                with self.assertRaises(PermissionError):
                    studio.publish_folder(source,target)
                self.assertEqual(rename.call_count,4)
            self.assertTrue(source.is_dir())
            self.assertFalse(target.exists())

    def test_batch_defaults_distinct_projects_and_source_unchanged(self):
        before = fingerprints(SOURCE)
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder)/"generated"
            result = run(CLI,SOURCE,SOURCE/"batch.json","--out",out,"--preview")
            self.assertEqual(result.returncode,0,result.stderr)
            manifest = json.loads((out/"variants.json").read_text(encoding="utf-8"))
            self.assertEqual([r["id"] for r in manifest["variants"]],["liquidity","volatility"])
            self.assertEqual(manifest["template"]["scene.js"],before["scene.js"])
            for name, color, grid in (("liquidity","#63D8BB",True),("volatility","#F5AF75",False)):
                project = out/name/"project"
                plan = json.loads((project/"plan.json").read_text(encoding="utf-8"))
                self.assertEqual(plan["props"]["accent"],color)
                self.assertIs(plan["props"]["showGrid"],grid)
                self.assertEqual(fingerprints(project)["scene.js"],before["scene.js"])
                self.assertFalse((project/"batch.json").exists())
                for orientation, dims in (("wide",(640,360)),("portrait",(360,640))):
                    proof = out/name/orientation
                    resolved = json.loads((proof/"plan.json").read_text(encoding="utf-8"))
                    self.assertEqual((resolved["width"],resolved["height"]),dims)
                    self.assertEqual(resolved["props"],plan["props"])
                    self.assertEqual(resolved["shots"],plan["shots"])
            self.assertEqual(run(CLI,SOURCE,SOURCE/"batch.json","--out",out).returncode,2)
        self.assertEqual(fingerprints(SOURCE),before)

    def test_invalid_batched_values_fail_before_any_output(self):
        bad = [{"level":True},{"level":100.1},{"level":0},{"headline":""},
               {"headline":"x"*41},{"accent":"red"},{"showGrid":1},
               {"undefined":"no"},{"entryEase":"toString"},{"entryEase":True},{"middleFrame":29},{"middleProgress":1.1},{"headline":"\ud800"},{"headline":"\n"}]
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            batch=root/"batch.json"
            out=root/"output"
            for props in bad:
                with self.subTest(props=props):
                    batch.write_text(json.dumps([{"id":"valid","props":{}},
                                                 {"id":"invalid","props":props}]),encoding="utf-8")
                    self.assertEqual(run(CLI,SOURCE,batch,"--out",out).returncode,2)
                    self.assertFalse(out.exists())
            for invalid in ('[{"id":"con","props":{}}]',
                            '[{"id":"x","props":{}},{"id":"x","props":{}}]',
                            '[{"id":"../x","props":{}}]',
                            '[{"id":"x","props":{"level":1,"level":2}}]'):
                batch.write_text(invalid,encoding="utf-8")
                self.assertEqual(run(CLI,SOURCE,batch,"--out",out).returncode,2)
                self.assertFalse(out.exists())

    def test_direct_preview_refuses_invalid_props_and_schema(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            source=root/"source"
            source.mkdir()
            (source/"scene.js").write_bytes((SOURCE/"scene.js").read_bytes())
            plan=json.loads((SOURCE/"plan.json").read_text(encoding="utf-8"))
            for patch in ({"props":{"level":True}},{"parameters":{}},
                          {"parameters":{"headline":{"type":"text","default":"x"}}},
                          {"parameters":{"value":{"type":"number","min":0,"max":5,"default":6}}},
                          {"parameters":{"curve":{"type":"choice","options":["linear","linear"],"default":"linear"}}},
                          {"parameters":{"curve":{"type":"choice","options":["linear"],"default":"smooth"}}}):
                (source/"plan.json").write_text(json.dumps({**plan,**patch}),encoding="utf-8")
                out=root/"out"
                self.assertEqual(run(STUDIO,"preview",source,"--out",out).returncode,2)
                self.assertFalse(out.exists())
            (source/"plan.json").write_text(json.dumps(plan),encoding="utf-8")
            self.assertEqual(run(STUDIO,"preview",source,"--out",out).returncode,0)
            self.assertEqual(json.loads((out/"plan.json").read_text(encoding="utf-8"))["props"]["level"],72)

    def test_named_event_offset_and_review_boundaries(self):
        sys.path.insert(0,str(SKILL/"scripts"))
        import review
        plan=json.loads((SOURCE/"plan.json").read_text(encoding="utf-8"))
        plan["events"]=[{"id":"bar-reveal","shot":"explain","offset":15}]
        _,count,points=review.timeline(plan)
        self.assertEqual(count,90)
        self.assertTrue({44,45,46}.issubset(points))
        self.assertEqual(list(points), sorted(points))
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            source=root/"source";source.mkdir()
            (source/"scene.js").write_bytes((SOURCE/"scene.js").read_bytes())
            (source/"plan.json").write_text(json.dumps(plan),encoding="utf-8")
            before=fingerprints(source)
            batch=root/"batch.json";out=root/"retimed"
            for bad in ({"absent":0},{"bar-reveal":True},{"bar-reveal":60},{"bar-reveal":-1},{"bar-reveal":1.5},{}):
                batch.write_text(json.dumps([{"id":"retimed","props":{},"events":bad}]),encoding="utf-8")
                result=run(CLI,source,batch,"--out",out,"--preview")
                self.assertEqual(result.returncode,2,result.stderr)
                self.assertFalse(out.exists())
            batch.write_text(json.dumps([{"id":"retimed","props":{},"events":{"bar-reveal":20}}]),encoding="utf-8")
            result=run(CLI,source,batch,"--out",out,"--preview")
            self.assertEqual(result.returncode,0,result.stderr)
            updated=json.loads((out/"retimed/project/plan.json").read_text(encoding="utf-8"))
            self.assertEqual(updated["events"],[{"id":"bar-reveal","shot":"explain","offset":20}])
            self.assertEqual(updated["shots"],plan["shots"])
            self.assertEqual(fingerprints(source),before)
        for invalid in (None,[{"id":"bad","shot":"missing","offset":0}],
                        [{"id":"bad","shot":"intro","offset":30}],
                        [{"id":"bad","shot":"intro","offset":True}],
                        [plan["events"][0]]*2):
            with self.assertRaises(ValueError):
                review.timeline({**plan,"events":invalid})

    @unittest.skipUnless(CHROME,"Set HYPERFRAMES_BROWSER_PATH for real Chrome proof")
    def test_actual_browser_paints_four_variants(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            out=root/"generated"
            result=run(CLI,SOURCE,SOURCE/"batch.json","--out",out,"--preview")
            self.assertEqual(result.returncode,0,result.stderr)
            for name, rgb, headline, number in (("liquidity","99,216,187","Liquidity","72 / 100"),
                                                 ("volatility","245,175,117","Volatility","41 / 100")):
                for orientation in ("wide","portrait"):
                    with self.subTest(name=name,orientation=orientation):
                        proof=out/name/orientation
                        html=(proof/"preview.html").read_text(encoding="utf-8")
                        # Check actual painted pixels and registered text, not just serialized props.
                        script="""<script>
(async()=>{try{
 await motion.seek(45);
 const s=motion.stage, rgb=Array.from(s.c.getImageData(2,2,1,1).data).slice(0,3).join(",");
 const labels=s.boxes.map(b=>b.text);
 if(rgb!==RGB || !labels.includes(HEAD) || !labels.includes(NUM) || s.tall!==TALL)
   throw Error([rgb,labels,s.tall].join("|"));
 document.body.dataset.variantTest="passed";
}catch(e){document.body.dataset.variantTest="failed:"+e.message;}})();
</script>"""
                        script=script.replace("RGB",json.dumps(rgb)).replace("HEAD",json.dumps(headline)).replace("NUM",json.dumps(number)).replace("TALL",str(orientation=="portrait").lower())
                        file=proof/"test.html"
                        file.write_text(html.replace("</body>",script+"</body>"),encoding="utf-8")
                        result=subprocess.run([CHROME,"--headless","--disable-gpu",
                            "--disable-background-networking","--no-first-run","--no-default-browser-check",
                            "--user-data-dir="+str(root/(name+orientation)),
                            "--virtual-time-budget=5000","--dump-dom",file.as_uri()],
                            capture_output=True,text=True,encoding="utf-8",errors="replace",timeout=45)
                        self.assertEqual(result.returncode,0,result.stderr[-1500:])
                        self.assertIn('data-variant-test="passed"',result.stdout,
                                      result.stdout[result.stdout.find("<body"):result.stdout.find("<body")+300])

    @unittest.skipUnless(CHROME,"Set HYPERFRAMES_BROWSER_PATH for real editor proof")
    def test_browser_editor_updates_same_frame_then_exports_valid_batch(self):
        before=fingerprints(SOURCE)
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            for tall in (False,True):
                proof=root/("portrait" if tall else "wide")
                args=["--portrait"] if tall else []
                result=run(STUDIO,"preview",SOURCE,"--out",proof,"--short-side","360",*args)
                self.assertEqual(result.returncode,0,result.stderr)
                html=(proof/"preview.html").read_text(encoding="utf-8")
                script="""<script>
(async()=>{try{
 await motion.ready;
 const s=motion.stage;
 const field=name=>document.getElementById("prop-"+name);
 const edit=(name,value)=>{
   const input=field(name);
   if(input.type==="checkbox") input.checked=value; else input.value=value;
   input.dispatchEvent(new Event("input",{bubbles:true}));
 };
 const pause=()=>new Promise(resolve=>setTimeout(resolve,100));
 const color=()=>Array.from(s.c.getImageData(2,2,1,1).data).slice(0,3).join(",");
 const labels=()=>s.boxes.map(b=>b.text);
 const slider=document.getElementById("frame-slider");
 slider.value="45";slider.dispatchEvent(new Event("input"));await pause();
 const initial=color();
 const event=document.getElementById("event-bar-reveal");
 const eventMark=()=>Array.from(document.getElementById("marker-select").options).find(o=>o.textContent.includes("bar-reveal"));
 slider.value="20";slider.dispatchEvent(new Event("input"));await pause();
 const bar=()=>Array.from(s.c.getImageData(Math.round(s.w*s.scale*.25),Math.round(s.h*s.scale*.59),1,1).data).slice(0,3).join(",");
 const points=[{frame:0,value:0},{frame:14,value:.55,curve:"linear"},{frame:29,value:1,curve:"smooth"}];
 if(MD.keyframes(-1,points)!==0 || MD.keyframes(14,points)!==.55 ||
 Math.abs(MD.keyframes(7,points)-.275)>1e-9 || MD.keyframes(40,points)!==1)throw Error("keyframe endpoints");
 for(const bad of [[{frame:0,value:0},{frame:0,value:1}],[{frame:0,value:0},{frame:1,value:1,curve:"toString"}]]) {
   let refused=false;try{MD.keyframes(0,bad)}catch(e){refused=true}
   if(!refused)throw Error("invalid keyframe accepted");
 }
 slider.value="7";slider.dispatchEvent(new Event("input"));await pause();
 edit("entryEase","gather");await pause();const slow=bar();
 edit("entryEase","release");await pause();const fast=bar();
 if(s.frame!==7 || slow===fast || s.plan.props.entryEase!=="release")throw Error("easing repaint");
 slider.value="20";slider.dispatchEvent(new Event("input"));await pause();
 slider.value="7";slider.dispatchEvent(new Event("input"));await pause();
 if(bar()!==fast)throw Error("reverse seek");
 edit("middleFrame","20");edit("middleProgress","0.8");await pause();
 if(s.plan.props.middleFrame!==20 || s.plan.props.middleProgress!==.8)throw Error("middle keyframe");
 slider.value="20";slider.dispatchEvent(new Event("input"));await pause();
 const beforeEvent=bar();
 event.value="20";event.dispatchEvent(new Event("input"));await pause();
 if(s.frame!==20 || s.event("bar-reveal")!==20 || bar()===beforeEvent || eventMark()?.value!=="20")
   throw Error("event re-render or marker");
 event.value="30";event.dispatchEvent(new Event("input"));await pause();
 if(!document.getElementById("export-variant").disabled || s.event("bar-reveal")!==20)throw Error("out of shot");
 event.value="15";event.dispatchEvent(new Event("input"));await pause();
 slider.value="45";slider.dispatchEvent(new Event("input"));await pause();
 edit("headline","Volatility");edit("accent","#f5af75");edit("level","41");
 edit("showGrid",false);await pause();
 if(s.frame!==45 || color()!=="245,175,117" || !labels().includes("Volatility") ||
 !labels().includes("41 / 100") || s.plan.props.showGrid!==false) throw Error("same-frame render");
 edit("level","101");await pause();
 if(!document.getElementById("export-variant").disabled ||
 field("level").getAttribute("aria-invalid")!=="true" || s.plan.props.level!==41) throw Error("invalid retained");
 edit("level","42");await pause();
 let exported;
 const original=URL.createObjectURL;
 URL.createObjectURL=blob=>{ exported=blob.text();return original(blob); };
 const click=HTMLAnchorElement.prototype.click;
 HTMLAnchorElement.prototype.click=function(){};
 document.getElementById("property-form").requestSubmit();
 HTMLAnchorElement.prototype.click=click;
 const batch=JSON.parse(await exported);
 if(batch[0].id!=="new-variant" || batch[0].props.level!==42 ||
 batch[0].props.headline!=="Volatility" || batch[0].props.entryEase!=="release" ||
 batch[0].props.middleFrame!==20 || batch[0].events["bar-reveal"]!==15) throw Error("batch");
 document.body.dataset.batch=JSON.stringify(batch);
 document.getElementById("reset-properties").click();await pause();
 if(color()!==initial || s.plan.props.level!==72 || s.frame!==45 || s.event("bar-reveal")!==0 || s.plan.props.entryEase!=="glide" || eventMark()?.value!=="0") throw Error("reset");
 document.body.dataset.editorTest="passed";
}catch(e){document.body.dataset.editorTest="failed:"+e.message;}})();
</script>"""
                file=proof/"test-editor.html"
                file.write_text(html.replace("</body>",script+"</body>"),encoding="utf-8")
                result=subprocess.run([CHROME,"--headless","--disable-gpu",
                    "--disable-background-networking","--no-first-run","--no-default-browser-check",
                    "--user-data-dir="+str(root/("browser-"+proof.name)),
                    "--virtual-time-budget=5000","--dump-dom",file.as_uri()],
                    capture_output=True,text=True,encoding="utf-8",errors="replace",timeout=45)
                self.assertEqual(result.returncode,0,result.stderr[-1500:])
                self.assertIn('data-editor-test="passed"',result.stdout,
                              result.stdout[result.stdout.find("<body"):result.stdout.find("<body")+300])
                from html.parser import HTMLParser
                class Export(HTMLParser):
                    batch=None
                    def handle_starttag(self,tag,attrs):
                        if tag=="body":
                            self.batch=dict(attrs).get("data-batch")
                export=Export()
                export.feed(result.stdout)
                batch_file=root/(proof.name+".json")
                batch_file.write_text(export.batch,encoding="utf-8")
                imported=root/(proof.name+"-imported")
                result=run(CLI,SOURCE,batch_file,"--out",imported)
                self.assertEqual(result.returncode,0,result.stderr)
                plan=json.loads((imported/"new-variant/project/plan.json").read_text(encoding="utf-8"))
                self.assertEqual(plan["props"]["level"],42)
                self.assertEqual(plan["props"]["headline"],"Volatility")
                self.assertEqual(plan["events"][0]["offset"],15)
                self.assertEqual(plan["props"]["entryEase"],"release")
                self.assertEqual(plan["props"]["middleFrame"],20)
        self.assertEqual(fingerprints(SOURCE),before)


if __name__=="__main__":
    unittest.main()

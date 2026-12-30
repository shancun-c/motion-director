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
               {"undefined":"no"},{"headline":"\ud800"},{"headline":"\n"}]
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
                          {"parameters":{"value":{"type":"number","min":0,"max":5,"default":6}}}):
                (source/"plan.json").write_text(json.dumps({**plan,**patch}),encoding="utf-8")
                out=root/"out"
                self.assertEqual(run(STUDIO,"preview",source,"--out",out).returncode,2)
                self.assertFalse(out.exists())
            (source/"plan.json").write_text(json.dumps(plan),encoding="utf-8")
            self.assertEqual(run(STUDIO,"preview",source,"--out",out).returncode,0)
            self.assertEqual(json.loads((out/"plan.json").read_text(encoding="utf-8"))["props"]["level"],72)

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


if __name__=="__main__":
    unittest.main()

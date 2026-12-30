"""Run the actual offline preview in an isolated Chromium profile when opted in."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
CHROME = os.environ.get("HYPERFRAMES_BROWSER_PATH")
SCRIPT = ROOT / "skills/motion-director/scripts/studio.py"

# Written only into the disposable preview. Each action uses the actual
# generated controls and awaits the painted frame before checking the UI.
HARNESS = r"""
<script>
(async () => {
 const id = x => document.getElementById(x);
 const need = (yes, description) => {if(!yes)throw new Error(description)};
 async function frame(n) {
   for(let i=0;i<100;i++){
     if(motion.stage.frame===n && id("frame-status").value.endsWith(n+" / 17"))return;
     await new Promise(resolve=>setTimeout(resolve,10));
   }
   throw new Error("Frame not displayed: "+n);
 }
 const pick = (el,value) => {el.value=String(value);el.dispatchEvent(new Event("change"))};
 try {
   await frame(0);
   need(id("shot-rail").querySelectorAll("button").length===3,"three clips");
   need(motion.stage.tall===document.body.dataset.portraitTest.includes("true"),"correct composition orientation");
   need(id("shot-select").value==="0" && id("prev-shot").disabled,"initial shot");
   const shots=[...id("shot-rail").querySelectorAll("button")];
   need(shots.map(x=>x.style.flexGrow).join(",")==="1,10,7","proportional track");
   need(!id("marker-label").hidden,"reading markers present");
   need(id("marker-select").options.length===3,"reading window boundaries only");
   id("next-shot").click(); await frame(1);
   need(shots[1].getAttribute("aria-current")==="true","active shot");
   need(id("shot-expect").textContent==="Hold <safe> & verify","literal expectation");
   id("shot-mid").click(); await frame(6);
   const expected=motion.stage.canvas.toDataURL();
   id("shot-end").click(); await frame(10);
   shots[2].click(); await frame(11);
   need(id("next-shot").disabled,"final shot boundary");
   id("prev-shot").click(); await frame(1);
   pick(id("shot-select"),0); await frame(0);
   id("shot-mid").click(); await frame(0);
   id("shot-end").click(); await frame(0);
   pick(id("marker-select"),8); await frame(8);
   need(id("marker-select").value==="","marker can be repeated");
   pick(id("marker-select"),3); await frame(3);
   location.hash="frame=6"; await frame(6);
   need(motion.stage.canvas.toDataURL()===expected,"same pixels after reverse seek");
   const select=id("shot-select"); select.focus();
   const ev=new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true,cancelable:true});
   select.dispatchEvent(ev);
   need(!ev.defaultPrevented,"native menu preserves arrows");
   await frame(6);
   const before=motion.stage.frame;
   const space=new KeyboardEvent("keydown",{key:" ",bubbles:true,cancelable:true});
   shots[1].dispatchEvent(space);
   need(!space.defaultPrevented && motion.stage.frame===before,"button preserves Space");
   need(document.documentElement.scrollWidth<=window.innerWidth,"no horizontal document overflow");
   document.body.dataset.directorTest="passed";
 } catch(e) {document.body.dataset.directorTest="failed: "+e.message;}
})();
</script>
"""

@unittest.skipUnless(CHROME, "Set HYPERFRAMES_BROWSER_PATH for the isolated Chrome check")
class DirectorTimelineBrowserTests(unittest.TestCase):
    def test_real_preview_wide_and_portrait(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            source = root/"source"
            source.mkdir()
            plan = {"title":"Synthetic director timeline", "style":"alloy",
                    "width":320,"height":180,"fps":30,"audio":"none",
                    "shots":[{"id":"cut","frames":1,"expect":"Single frame"},
                             {"id":"hold","frames":10,"expect":"Hold <safe> & verify"},
                             {"id":"finish","frames":7,"expect":"Finish"}],
                    "qc":{"reads":[{"id":"reading","text":"Teaching sample","start":3,"end":9}]}}
            (source/"plan.json").write_text(json.dumps(plan),encoding="utf-8")
            (source/"scene.js").write_text(
                'globalThis.drawFrame=s=>{s.fill(s.shot.id==="hold"?"#23415f":"#2d2926");'
                's.circle(s.w*.1+s.frame*8,s.h/2,24,"#fac575");};',encoding="utf-8")
            for label,portrait,width,height in (("wide",False,1100,700),("tall",True,390,844)):
                with self.subTest(layout=label):
                    out=root/label
                    cmd=[sys.executable,str(SCRIPT),"preview",str(source),"--out",str(out),"--silent"]
                    if portrait: cmd.append("--portrait")
                    subprocess.run(cmd,check=True,capture_output=True)
                    preview=out/"preview.html"
                    original=preview.read_text(encoding="utf-8")
                    draft=out/"browser-test.html"
                    draft.write_text(original.replace("<body>",f'<body data-portrait-test="{str(portrait).lower()}">').replace("</body>",HARNESS+"</body>"),encoding="utf-8")
                    run=subprocess.run([CHROME,"--headless","--disable-gpu",
                        "--disable-background-networking","--no-first-run","--no-default-browser-check",
                        "--user-data-dir="+str(root/("chrome-"+label)),
                        f"--window-size={width},{height}","--virtual-time-budget=5000","--dump-dom",
                        draft.as_uri()],capture_output=True,text=True,encoding="utf-8",timeout=45)
                    self.assertEqual(run.returncode,0,run.stderr[-2000:])
                    self.assertIn('data-director-test="passed"',run.stdout,
                                  run.stdout[run.stdout.find("<body"):run.stdout.find("<body")+250])

if __name__=="__main__":
    unittest.main()

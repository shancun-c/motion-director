"""Real browser caption review, including sidecar-only tracks and exact boundaries."""
import json
import html
import re
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from test_director_timeline_browser import ROOT, CHROME, SCRIPT

HARNESS = r"""
<script>(async()=>{
const id=x=>document.getElementById(x), check=(yes,msg)=>{if(!yes)throw Error(msg)};
async function frame(n){
 for(let i=0;i<100;i++){
  if(motion.stage.frame===n && id("frame-status").value.includes(n+" / 29"))return;
  await new Promise(resolve=>setTimeout(resolve,10));
 }throw Error("frame "+n);
}
try{
 await frame(0);
 check(!id("caption-inspector").hidden,"inspector");
 check(id("caption-select").options.length===3,"cue count");
 check(id("caption-now").textContent==="No caption at this frame","gap");
 const select=id("caption-select");
 select.value="1";select.dispatchEvent(new Event("change"));await frame(3);
 check(id("caption-now").textContent.includes("中文 & < 1"),"literal cue");
 const pixels=motion.stage.canvas.toDataURL();
 id("caption-last").click();await frame(7);
 check(id("caption-now").textContent.includes("中文 & < 1") && id("caption-now").textContent.includes("重叠"),"overlap");
 id("caption-after").click();await frame(8);
 check(!id("caption-now").textContent.includes("中文 & < 1") && id("caption-now").textContent.includes("重叠"),"exclusive end");
 id("caption-first").click();await frame(3);
 check(motion.stage.canvas.toDataURL()===pixels,"reverse seek");
 select.value="3";select.dispatchEvent(new Event("change"));await frame(20);
 check(id("caption-after").disabled,"no out of edit frame");
 id("caption-last").click();await frame(29);
 check(id("caption-now").textContent.includes("结束"),"last cue");
 select.value="1";select.dispatchEvent(new Event("change"));await frame(3);
 const start=id("caption-start"),end=id("caption-end"),form=id("caption-edit-form");
 const submit=()=>form.dispatchEvent(new Event("submit",{cancelable:true}));
 start.value="6";end.value="9";submit();
 await frame(3);
 for(let i=0;i<80 && id("caption-now").textContent!=="No caption at this frame";i++)
   await new Promise(resolve=>setTimeout(resolve,10));
 check(id("caption-now").textContent==="No caption at this frame","same-frame refresh");
 check((motion.stage.canvas.toDataURL()!==pixels)===Boolean(globalThis.MD_CAPTIONS),"burn-only pixel redraw");
 id("caption-first").click();await frame(6);
 check(id("caption-now").textContent.includes("中文"),"edited start");
 start.value="9";end.value="8";submit();
 check(id("caption-edit-status").textContent.includes("whole frame"),"invalid range rejected");
 id("caption-first").click();await frame(6);
 start.value="12";end.value="16";submit();
 check(id("caption-edit-status").textContent.includes("whole frame"),"out of order rejected");
 let captured;
 const make=URL.createObjectURL;
 URL.createObjectURL=b=>{captured=b;return make(b)};
 HTMLAnchorElement.prototype.click=function(){check(this.download==="captions-edited.json","download filename")};
 id("caption-export").click();
 const draft=JSON.parse(await captured.text());
 check(draft.version===1 && draft.fps==="30" && draft.cues[0].start===6 &&
   draft.cues[0].end===9 && draft.cues[0].text==="中文 & < 1" &&
   draft.cues[1].position==="top" && !("lines" in draft.cues[0]),"portable draft");
 document.body.dataset.editedDraft=JSON.stringify(draft);
 id("caption-reset").click();id("caption-first").click();await frame(3);
 check(id("caption-now").textContent.includes("中文"),"reset source timing");
 check(document.documentElement.scrollWidth<=window.innerWidth,"narrow layout");
 document.body.dataset.captionTest="passed";
}catch(e){document.body.dataset.captionTest="failed: "+e.message;}
})();</script>
"""

@unittest.skipUnless(CHROME,"actual Chrome required")
class CaptionInspectorTests(unittest.TestCase):
    def test_sidecar_and_burn_review(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            for mode in ("sidecar","burn"):
                source=root/mode
                source.mkdir()
                plan={"title":"Caption review","width":320,"height":180,"fps":30,"audio":"none",
                      "style":"alloy","shots":[{"id":"one","frames":30,"expect":"Review"}],
                      "captions":{"file":"draft.json","mode":mode}}
                (source/"plan.json").write_text(json.dumps(plan),encoding="utf8")
                (source/"scene.js").write_text('globalThis.drawFrame=s=>s.fill("#102622");',encoding="utf8")
                (source/"draft.json").write_text(json.dumps({"version":1,"fps":30,"cues":[
                    {"start":3,"end":8,"text":"中文 & < 1"},{"start":7,"end":15,"text":"重叠","position":"top"},
                    {"start":20,"end":30,"text":"结束"}]},ensure_ascii=False),encoding="utf8")
                original=(source/"draft.json").read_bytes()
                out=root/(mode+"-out")
                cmd=[sys.executable,*["-O"]*sys.flags.optimize,str(SCRIPT),"preview",str(source),"--out",str(out),"--silent"]
                if mode=="burn":cmd.append("--portrait")
                subprocess.run(cmd,check=True,capture_output=True)
                self.assertEqual((out/"cues.js").exists(),mode=="burn")
                page=out/"test.html"; page.write_text((out/"preview.html").read_text(encoding="utf8").replace("</body>",HARNESS+"</body>"),encoding="utf8")
                run=subprocess.run([CHROME,"--headless","--disable-gpu","--disable-background-networking",
                    "--no-first-run","--no-default-browser-check","--window-size=390,844",
                    "--user-data-dir="+str(root/(mode+"-chrome")),"--virtual-time-budget=5000","--dump-dom",page.as_uri()],
                    capture_output=True,text=True,encoding="utf8",timeout=45)
                self.assertEqual(run.returncode,0,run.stderr[-2000:])
                self.assertIn('data-caption-test="passed"',run.stdout,run.stdout[run.stdout.find("<body"):run.stdout.find("<body")+300])
                self.assertEqual((source/"draft.json").read_bytes(),original)
                exported=json.loads(html.unescape(re.search(r'data-edited-draft="([^"]*)"',run.stdout).group(1)))
                (source/"draft.json").write_text(json.dumps(exported),encoding="utf8")
                compiled=root/(mode+"-edited")
                edited_cmd=[*cmd]
                edited_cmd[edited_cmd.index(str(out))]=str(compiled)
                subprocess.run(edited_cmd,check=True,capture_output=True)
                self.assertIn('"start": 6', (compiled/"captions.json").read_text(encoding="utf8"))

"""Actual offline scored preview: mastered peaks, caption rail and audio seeks."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from test_director_timeline_browser import CHROME, SCRIPT

HARNESS = r"""
<script>(async()=>{
const id=x=>document.getElementById(x), check=(yes,msg)=>{if(!yes)throw Error(msg)};
const score=id("score");
async function frame(n){
 for(let i=0;i<150;i++){
  if(motion.stage.frame===n && id("frame-status").value.includes(n+" / 29") &&
     score.readyState>=1 && Math.abs(score.currentTime-n/30)<.002)return;
  await new Promise(resolve=>setTimeout(resolve,10));
 }throw Error("seek "+n+" / "+motion.stage.frame+" / "+score.currentTime+" / "+score.readyState);
}
try{
 await frame(0);
 check(!id("audio-review").hidden,"score panel");
 check(id("wave-bars").getAttribute("d").split("M").length===3,"two nonzero bins");
 check(id("audio-frame").value.includes("zero mono peak"),"silent first frame");
 check(id("wave-cues").children.length===2,"caption rail");
 const wave=id("waveform"), r=wave.getBoundingClientRect();
 wave.dispatchEvent(new MouseEvent("click",{bubbles:true,detail:1,clientX:r.left+wave.clientLeft+wave.clientWidth*5.5/30}));
 await frame(5);
 check(id("audio-frame").value.includes("dBFS mono"),"known pulse");
 check(id("wave-cues").children[0].classList.contains("active"),"caption active");
 id("caption-last").click();await frame(7);
 check(id("audio-frame").value.includes("zero mono peak"),"quiet padding");
 id("caption-after").click();await frame(8);
 check(!id("wave-cues").children[0].classList.contains("active"),"half-open boundary");
 id("caption-start").value="4";id("caption-end").value="9";
 id("caption-edit-form").dispatchEvent(new Event("submit",{cancelable:true}));
 for(let i=0;i<100 && !id("wave-cues").children[0].classList.contains("active");i++)
   await new Promise(resolve=>setTimeout(resolve,10));
 check(id("wave-cues").children[0].classList.contains("active"),"edited caption rail at F8");
 check(Math.abs(parseFloat(id("wave-cues").children[0].style.left)-4/30*100)<.001,"rail start");
 await frame(8);
 check(id("audio-frame").value.includes("zero mono peak"),"audio clock unchanged");
 id("frame-slider").value="20";id("frame-slider").dispatchEvent(new Event("input"));await frame(20);
 check(id("audio-frame").value.includes("dBFS mono"),"second pulse");
 location.hash="frame=0";await frame(0);
 wave.click();check(document.activeElement===id("frame-slider"),"keyboard seek alternative");
 check(document.documentElement.scrollWidth<=window.innerWidth,"no horizontal overflow");
 document.body.dataset.waveTest="passed";
}catch(e){document.body.dataset.waveTest="failed: "+e.message}
})();</script>
"""

@unittest.skipUnless(CHROME,"actual Chrome required")
class WaveformBrowserTests(unittest.TestCase):
    def test_scored_preview_both_aspects(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            source=root/"source"; source.mkdir()
            plan=dict(title="Synthetic score review",width=320,height=180,fps=30,audio="required",
                      style="alloy", shots=[dict(id="one",frames=15,expect="First"),
                                           dict(id="two",frames=15,expect="Second")],
                      captions=dict(file="draft.json",mode="sidecar"))
            (source/"plan.json").write_text(json.dumps(plan),encoding="utf8")
            (source/"scene.js").write_text('globalThis.drawFrame=s=>s.fill("#102622");',encoding="utf8")
            (source/"draft.json").write_text(json.dumps(dict(version=1,fps=30,cues=[
                dict(start=3,end=8,text="First"),dict(start=18,end=23,text="Second")])),encoding="utf8")
            # Original short, nonmusical click impulses; no external media or ffmpeg.
            (source/"score.json").write_text(json.dumps(dict(version=1,room=0,events=[
                dict(at=[5,20],frames=1,sound="click",role="effect")])),encoding="utf8")
            for portrait in (False,True):
                with self.subTest(portrait=portrait):
                    out=root/("tall" if portrait else "wide")
                    cmd=[sys.executable,*["-O"]*sys.flags.optimize,str(SCRIPT),"preview",str(source),"--out",str(out)]
                    if portrait:cmd.append("--portrait")
                    subprocess.run(cmd,check=True,capture_output=True)
                    peaks=json.loads((out/"mix.json").read_text(encoding="utf8"))["framePeaks"]
                    self.assertEqual([i for i,p in enumerate(peaks) if p],[5,20])
                    page=out/"test.html"
                    page.write_text((out/"preview.html").read_text(encoding="utf8").replace("</body>",HARNESS+"</body>"),encoding="utf8")
                    run=subprocess.run([CHROME,"--headless","--disable-gpu","--disable-background-networking",
                        "--no-first-run","--no-default-browser-check","--window-size="+("390,844" if portrait else "1100,760"),
                        "--user-data-dir="+str(root/("chrome-tall" if portrait else "chrome-wide")),
                        "--virtual-time-budget=9000","--dump-dom",page.as_uri()],capture_output=True,text=True,encoding="utf8",timeout=45)
                    self.assertEqual(run.returncode,0,run.stderr[-2000:])
                    self.assertIn('data-wave-test="passed"',run.stdout,run.stdout[run.stdout.find("<body"):run.stdout.find("<body")+300])

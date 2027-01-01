"""Synthetic, original basis lesson: actual source/CLI and native browser proof."""
import json, os, subprocess, tempfile, unittest, sys, re, html
from fractions import Fraction
from pathlib import Path
from test_template_variants import CLI, SKILL, CHROME, run, fingerprints

SOURCE=SKILL/"assets/templates/basis-lab"

class BasisLabTests(unittest.TestCase):
    def test_both_variants_and_clock(self):
        before=fingerprints(SOURCE)
        with tempfile.TemporaryDirectory() as temp:
            out=Path(temp)/"projects"
            result=run(CLI,SOURCE,SOURCE/"batch.json","--out",out,"--preview")
            self.assertEqual(result.returncode,0,result.stderr)
            for variant in ("contango","backwardation"):
                for orient,dims in (("wide",(640,360)),("portrait",(360,640))):
                    p=json.loads((out/variant/orient/"plan.json").read_text(encoding="utf-8"))
                    self.assertEqual((p["width"],p["height"]),dims)
                    self.assertEqual(sum(x["frames"] for x in p["shots"]),240)
                    self.assertEqual(p["props"]["scenario"],variant)
                    self.assertEqual(p["audio"],"none")
        self.assertEqual(fingerprints(SOURCE),before)

    @unittest.skipUnless(CHROME,"real Chrome proof")
    def test_browser_scene_labels_safe_bounds_and_seek(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp); out=root/"projects"
            result=run(CLI,SOURCE,SOURCE/"batch.json","--out",out,"--preview")
            self.assertEqual(result.returncode,0,result.stderr)
            for variant,future,a,b in (("contango",1050,"−50","−20"),("backwardation",950,"+50","+20")):
                for orient in ("wide","portrait"):
                    with self.subTest(variant=variant,orient=orient):
                        proof=out/variant/orient
                        expected=[[0,"quotes",["1000",str(future)]],[74,"quotes",["1000",str(future)]],
                                  [75,"calculate",[f"1000 − {future}",a]],[149,"calculate",[a]],
                                  [150,"compare",[a,b]],[239,"compare",[a,b,"Magnitude shrinks: 50 → 20"]]]
                        script="""<script>(async()=>{try{
 await motion.ready; const s=motion.stage; const layouts=[];
 for(const [frame,shot,labels] of CASES) {
  await motion.seek(frame); const actual=s.boxes.map(b=>b.text);
  if(s.shot.id!==shot || !labels.every(label=>actual.includes(label))) throw Error("labels "+frame+" "+actual);
  layouts.push({frame,boxes:JSON.parse(JSON.stringify(s.boxes))});
  for(const b of s.boxes) if(b.x<1 || b.y<1 || b.x+b.w>s.canvas.width-1 || b.y+b.h>s.canvas.height-1) throw Error("bounds "+frame+" "+JSON.stringify(b));
 }
 // Both adjacent cut frames are the same exact dark plate, while caption/event clocks remain fixed.
 for(const [start,cut,end] of [[67,75,82],[142,150,157]]) {
  const data=[];
  for(const frame of [start,cut-4,cut-1,cut,cut+3,end]) {
   const audit=await motion.seek(frame); const t=audit.transition;
   if(!t || t.cut!==cut || t.start!==start || t.end!==end) throw Error("transition clock "+frame);
   data.push([t.opacity,s.canvas.toDataURL()]);
  }
  if(data[0][0]!==0 || data[5][0]!==0 || data[2][0]!==1 || data[3][0]!==1 ||
      data[2][1]!==data[3][1] || !(data[1][0]>0&&data[1][0]<1&&data[4][0]>0&&data[4][0]<1)) throw Error("dip curve");
  await motion.seek(cut-4);if(data[1][1]!==s.canvas.toDataURL())throw Error("dip reverse seek");
 }
 if(s.event("basis-reveal")!==75||s.event("gap-change")!==150||s.frames!==240)throw Error("retimed edit");
 await motion.seek(150); const first=s.canvas.toDataURL(); await motion.seek(182);const later=s.canvas.toDataURL();
 await motion.seek(150); if(first===later || first!==s.canvas.toDataURL())throw Error("motion or seek");
 document.body.dataset.basisTest="passed";document.body.dataset.layout=JSON.stringify(layouts);
}catch(e){document.body.dataset.basisTest="failed:"+e.message;}})();</script>"""
                        script=script.replace("CASES",json.dumps(expected))
                        f=proof/"test.html";f.write_text((proof/"preview.html").read_text(encoding="utf-8").replace("</body>",script+"</body>"),encoding="utf-8")
                        p=subprocess.run([CHROME,"--headless","--disable-gpu","--disable-background-networking","--no-first-run","--no-default-browser-check","--user-data-dir="+str(root/(variant+orient)),"--virtual-time-budget=5000","--dump-dom",f.as_uri()],capture_output=True,text=True,encoding="utf-8",errors="replace",timeout=45)
                        self.assertEqual(p.returncode,0,p.stderr[-1500:])
                        self.assertIn('data-basis-test="passed"',p.stdout,p.stdout[p.stdout.find("<body"):p.stdout.find("<body")+300])

                        payload=re.search(r'data-layout="([^"]+)"',p.stdout)
                        self.assertIsNotNone(payload)
                        layouts=json.loads(html.unescape(payload.group(1)))
                        sys.path.insert(0,str(SKILL/"scripts"))
                        from qc_layout import Audit,check_boxes
                        plan=json.loads((proof/"plan.json").read_text(encoding="utf-8"))
                        audit=Audit(plan,Fraction(30))
                        w,h=plan["width"],plan["height"]
                        for layout in layouts:
                            check_boxes(audit,layout["frame"],layout["boxes"],(.05*w,.05*h,.95*w,.95*h),0)
                        self.assertEqual(audit.warnings,[])

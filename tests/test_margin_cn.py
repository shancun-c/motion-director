"""Synthetic, original margin lesson: actual source/CLI and native browser proof."""
import json, os, subprocess, tempfile, unittest, sys, re, html
from fractions import Fraction
from pathlib import Path
from test_template_variants import CLI, SKILL, CHROME, run, fingerprints

SOURCE=SKILL/"assets/templates/margin-cn"

class MarginCnTests(unittest.TestCase):
    def test_both_variants_and_clock(self):
        before=fingerprints(SOURCE)
        with tempfile.TemporaryDirectory() as temp:
            out=Path(temp)/"projects"
            result=run(CLI,SOURCE,SOURCE/"batch.json","--out",out,"--preview")
            self.assertEqual(result.returncode,0,result.stderr)
            for variant in ("ten","fifteen"):
                for orient,dims in (("wide",(640,360)),("portrait",(360,640))):
                    p=json.loads((out/variant/orient/"plan.json").read_text(encoding="utf-8"))
                    self.assertEqual((p["width"],p["height"]),dims)
                    self.assertEqual(sum(x["frames"] for x in p["shots"]),360)
                    self.assertEqual(p["props"]["rate"],"10%" if variant=="ten" else "15%")
                    self.assertEqual(p["audio"],"none")
        self.assertEqual(fingerprints(SOURCE),before)

    @unittest.skipUnless(CHROME,"real Chrome proof")
    def test_browser_scene_labels_safe_bounds_and_seek(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp); out=root/"projects"
            result=run(CLI,SOURCE,SOURCE/"batch.json","--out",out,"--preview")
            self.assertEqual(result.returncode,0,result.stderr)
            for variant,rate,deposit,percent in (("ten","10%","10,000 元","10%"),("fifteen","15%","15,000 元","6.7%")):
                for orient in ("wide","portrait"):
                    with self.subTest(variant=variant,orient=orient):
                        proof=out/variant/orient
                        expected=[[0,"notional",["一手合约，值多少钱？","100,000"]],[90,"notional",["价格 × 合约乘数"]],
                                  [120,"deposit",[rate+" 保证金比例",deposit]],[210,"deposit",[deposit]],
                                  [240,"shock",["−1,000 元","亏损约占初始保证金 "+percent]],[359,"shock",["保证金不等于最大可能亏损。"]]]
                        script="""<script>(async()=>{try{
 await motion.ready; const s=motion.stage; const layouts=[];
 for(const [frame,shot,labels] of CASES) {
  await motion.seek(frame); const actual=s.boxes.map(b=>b.text);
  if(s.shot.id!==shot || !labels.every(label=>actual.includes(label))) throw Error("labels "+frame+" "+actual);
  layouts.push({frame,boxes:JSON.parse(JSON.stringify(s.boxes))});
  for(const b of s.boxes) if(b.x<1 || b.y<1 || b.x+b.w>s.canvas.width-1 || b.y+b.h>s.canvas.height-1) throw Error("bounds "+frame+" "+JSON.stringify(b));
 }
 // Check actual Chinese glyph rasterization: unrelated glyphs must not map to identical tofu.
 const glyph=char=>{const c=document.createElement("canvas"); c.width=100;c.height=100;
 const ctx=c.getContext("2d");ctx.font='60px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
 ctx.fillText(char,5,70);return c.toDataURL();};
 if(glyph("保")===glyph("证")||glyph("保")===glyph("金"))throw Error("missing glyph differentiation");
 for(const [start,cut,end] of [[99,105,110],[219,225,230]]) {
  const data=[];
  for(const frame of [start,cut-1,cut,end]) {
   const audit=await motion.seek(frame);data.push([audit.transition.opacity,s.canvas.toDataURL()]);
  }
  if(data[0][0]!==0||data[3][0]!==0||data[1][0]!==1||data[2][0]!==1||data[1][1]!==data[2][1])throw Error("transition");
 }
 await motion.seek(119);const first=s.canvas.toDataURL();await motion.seek(160);const later=s.canvas.toDataURL();
 await motion.seek(119);if(first===later||first!==s.canvas.toDataURL())throw Error("allocation motion or seek");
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

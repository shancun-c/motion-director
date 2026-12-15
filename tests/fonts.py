"""Three font cases in Chrome. The new character is introduced on a single late frame."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]
SCRIPTS=ROOT/"skills/motion-director/scripts"
sys.path.insert(0,str(SCRIPTS))
import handoff
import studio

SCENE="""globalThis.drawFrame=s=>{
  const red="#bd2a23",cream="#fcf1d3",night="#112440";
  s.fill(cream);
  const style={font:s.theme.display,weight:400,color:night};
  s.rect(1280,0,640,s.h,red);
  s.text("夜邮",99,654,{...style,id:"title",size:530,tracking:.05});
  s.text("NIGHT POST",99,960,{...style,id:"caps",size:190,tracking:.077,maxWidth:1070});
  const label=s.plan.change && s.frame===23 ? "夜雪" : "夜邮";
  for(const [y,line,size] of [[368,label,217],[494,"NIGHT POST",81],[686,"24 · 24",96],
                              [799,"夜邮",52],[906,"夜邮",34]]) {
    s.text(line,1600,y,{...style,font:s.font("post"),color:cream,size,align:"center",tracking:.043});
  }
  s.rect(100,729,1050*s.at(0,36,"glide"),6,red);
};"""


def verify(root,tools):
    for name in ["strict","advisory","fixed"]:
        source=root/name
        source.mkdir(parents=True)
        out=root/(name+"-out")
        face=dict(id="post",file="night-post.ttf",notice="LETTERING-LICENSE.txt",roles=["display"],
                  strict=name!="advisory",credit="Original lettering · MIT",required="夜邮 · NIGHT POST 24")
        for key in ("file","notice"):
            shutil.copyfile(ROOT/"examples/night-post"/face[key],source/face[key])
        plan=dict(width=1280,height=720,fps=30,style="press",audio="none",change=name!="fixed",fonts=[face],
                  shots=[dict(id="post",frames=36,expect="Title, caps and small print")],
                  qc=dict(reads=[dict(id="title",text="夜邮",start=0,end=36)],strokes="all"))
        studio.write(source/"plan.json",studio.dump(plan))
        studio.write(source/"scene.js",SCENE)
        if name=="strict":
            studio.build(source,out,tools,announce=False)
            result=subprocess.run(["node",SCRIPTS/"layout.cjs",out/"preview.html",out/"layout.json",
                                   tools,studio.browser()],capture_output=True,text=True)
            if result.returncode==0 or "Font post missing U+96EA at frame 23" not in result.stderr:
                raise AssertionError(result.stderr)
            print("Strict coverage stopped on frame 23 as expected.",flush=True)
            continue
        subprocess.run([sys.executable,SCRIPTS/"studio.py","render",source,"--tools",tools,
                        "--out",out,"--workers","2"],check=True)
        report=studio.read(out/"review/report.json")
        actual=[(w["code"],w["frame"],w["end_frame"]) for w in report["warnings"]]
        expected=[("font_fallback",23,24)] if name=="advisory" else []
        missing=[0x96ea] if name=="advisory" else []
        if not report["technical_pass"] or actual!=expected:
            raise AssertionError((name,actual,expected))
        if report["layout"]["fonts"]["post"]!=dict(missing=missing,measured_frames=36):
            raise AssertionError(report["layout"]["fonts"])
        if name=="fixed":
            manifest=handoff.pack(source,root/"proof.zip",include_media=True,render=out)
            if not manifest["render_receipt"] or manifest!=handoff.check(root/"proof.zip"):
                raise AssertionError("Missing or invalid receipt")
        print(name, "36 frames, findings", actual,flush=True)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tools",type=Path,required=True)
    parser.add_argument("--out",type=Path,required=True)
    args=parser.parse_args()
    verify(args.out,args.tools)

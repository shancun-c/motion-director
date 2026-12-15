"""Full Studio negative control. Only the changed string is a geometric signal."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

SCRIPTS = Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"

SCENE = """globalThis.drawFrame = s => {
  const {frame:f, plan:{broken}, theme:t, w, h} = s;
  const bad = (a,b) => broken && a <= f && f < b;
  s.fill("#fff");
  s.text("核对试片",w/2,238,{size:62,weight:700,align:"center",id:"heading"});
  s.line(w*.2,320,w*.8,320,t.rule,2);
  s.text(bad(70,79)?"28%":"25%",w/2,718,
         {id:"result",color:bad(42,52)?"#aaa":"#222",weight:700,size:392,align:"center"});
  if (bad(18,28)) s.rect(0,340,w,460,"#fafafa");
  s.line(w*.2,830,w*.8,830,t.rule,2);
  s.circle(w*(.2+.6*f/89),830,17,t.accent);
};"""


def make(proof, broken):
    proof.mkdir(parents=True)
    plan = dict(title="Type probe", width=960, height=540, fps=30, style="alloy", broken=broken,
                audio="none",shots=[dict(id="result",frames=90,expect="25% remains readable")],
                qc={"reads":[dict(id="result",text="25%",start=0,end=90)]})
    (proof/"plan.json").write_text(json.dumps(plan,indent=2),encoding="utf-8")
    (proof/"scene.js").write_text(SCENE,encoding="utf-8")


def verify(root, tools):
    for name,broken in (("faults",True),("fixed",False)):
        source = root/name
        output = root/(name+"-output")
        make(source,broken)
        subprocess.run([sys.executable,SCRIPTS/"studio.py","render",source,
                        "--tools",tools,"--out",output],check=True)
        report = json.loads((output/"review/report.json").read_text(encoding="utf-8"))
        found = [(w["code"],w["frame"],w["end_frame"]) for w in report["warnings"]]
        expected = [("ink_obscured",18,28),("ink_contrast",42,52),("read_mismatch",70,79)] if broken else []
        if sorted(found) != sorted(expected):
            raise ValueError(f"{name} expected {expected}, got {found}")
        if not report["technical_pass"] or report["layout"].get("ink_boxes")!=90:
            raise ValueError(f"{name} has incomplete records")
        print(name, "90 measured, findings", found,flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--tools", type=Path, required=True)
    args = parser.parse_args()
    verify(args.out,args.tools)

"""Inject five marked frames into a copy of the original plotter demo and verify exact localization."""
import argparse
from pathlib import Path
import subprocess
import sys

SCRIPTS = Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"
sys.path.insert(0,str(SCRIPTS))
import qc_series
from qc_input import movie_input
import series


def verify(folder, out):
    rows = series.read_rows(series.ASSETS/"station.csv")
    data = series.measure(rows)
    clock = (60,30,420,450,540)
    original = qc_series.inspect(folder,data,*clock)
    if original["failures"]:
        raise AssertionError(original["failures"][:5])
    _,plan,layout,_ = qc_series.review_inputs(folder)
    size,box = qc_series.marks(plan["width"],plan["height"])
    if size!=(plan["width"],plan["height"]):
        raise ValueError("Use a 1080p wide or tall render of the station demo")
    points = [(x+box[0]-50, y+box[1]-50 if y is not None else box[1]+90)
              for x,y in qc_series.coordinates(box,data)]
    filters = []
    def cover(f,x,y,side,color="fff5d9"):
        filters.append(f"drawbox=x={round(x)-side//2}:y={round(y)-side//2}:w={side}:h={side}:"
                       f"color=0x{color}:t=fill:enable='eq(n,{f})'")

    cover(34,*points[4],24,"145376")
    cover(68,*points[0],34)
    cover(504,*points[5],30,"145376")
    cover(513,points[9][0],points[9][1]-29,46)
    cover(526,*(.5*(u+v) for u,v in zip(points[9],points[10])),24)
    out.mkdir(parents=True)
    damaged = out/"faults.mp4"
    subprocess.run(["ffmpeg","-v","error","-nostdin","-n",*movie_input(folder/"master.mp4",mp4=True),
                    "-vf",",".join(filters),"-c:v","libx264","-crf","12","-preset","veryfast",
                    "-an",damaged],check=True)
    # The negative control deliberately bypasses master identity to exercise the pixel test in isolation.
    _,findings = qc_series.inspect_picture(damaged,layout,plan["series"],data,*clock)
    actual = [(f["kind"],f["row"],f["start"],f["end"]) for f in findings]
    expected = [("unrevealed",5,34,35),("visible",1,68,69),("breaks",6,504,505),
                ("peak",10,513,514),("segments",11,526,527)]
    if actual!=expected:
        raise AssertionError((expected,actual))
    print(size,original["counts"],actual)


if __name__=="__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--render",type=Path,required=True)
    parser.add_argument("--out",type=Path,required=True)
    args = parser.parse_args()
    verify(args.render,args.out)

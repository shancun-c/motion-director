"""Decoded picture comparisons, exact retiming and matching evidence."""
from copy import deepcopy
from fractions import Fraction
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"))
import compare
import media


def spec(rate="30", frames=60):
    return dict(width=96,height=64,fps=rate,frames=frames,sha256="ab"*32)


class Clocks(unittest.TestCase):
    def note_set(self):
        row=dict(frame=4,shot="turn",kind="copy",point=[2,3],text="查看字形")
        return dict(**spec(),format="motion-director/frame-notes-1",samples=[0,4,59],
                    notes=[row,{**row,"frame":59,"point":None}])

    def test_notes_and_half_open_handles(self):
        data=self.note_set()
        points=compare.picks(spec(),notes=data,around=2)
        self.assertEqual(list(points),[2,3,4,5,6,57,58,59])
        self.assertEqual(points[4]["note"]["point"],[2,3])
        self.assertNotIn("note",points[5])
        self.assertEqual(list(compare.picks(spec(),notes=data,span=[3,59],around=2)),[3,4,5,6])
        self.assertEqual(list(compare.picks(spec(),notes=data,frames=[2,4])),[2,4,59])
        with self.assertRaisesRegex(ValueError,"No samples"):
            compare.picks(spec(),notes=data,span=[5,59],around=2)
        with self.assertRaisesRegex(ValueError,"around"):
            compare.picks(spec(),around=1)
        with self.assertRaisesRegex(ValueError,"around"):
            compare.picks(spec(),notes=data,around=-1)

    def test_invalid_frame_notes_are_rejected(self):
        note_set=self.note_set()
        row=note_set["notes"][0]
        cases=[dict(format="other"),dict(width=12),dict(sha256="other"),dict(fps="24"),
               dict(samples=[0,59]),dict(samples=[0,4,4,59]),dict(samples=[4,0,59]),
               dict(notes=[]),dict(notes=[row,row])]
        for change in [dict(frame=True),dict(shot=""),dict(kind="audio"),dict(point=[1.0,3]),
                       dict(point=[1,-2]),dict(point=[96,2]),dict(point=[0,64]),dict(point=[]),
                       dict(point=None,text=" "),dict(text="字"*1601),dict(text="🌒"*801)]:
            cases.append(dict(notes=[{**row,**change}]))
        for patch in cases:
            with self.subTest(patch=patch),self.assertRaises(ValueError):
                compare.picks(spec(),notes={**note_set,**patch})
        report=dict(**spec(),samples=[dict(frame=i,shot="turn",expect="Read the label")
                    for i in note_set["samples"]],warnings=[],evidence={"sha256":spec()["sha256"]})
        self.assertEqual(list(compare.picks(spec(),notes=note_set,report=report)),[0,4,59])
        report["samples"][1]["shot"]="different"
        with self.assertRaisesRegex(ValueError,"shot"):
            compare.picks(spec(),notes=note_set,report=report)
        report["samples"].pop()
        with self.assertRaisesRegex(ValueError,"different samples"):
            compare.picks(spec(),notes=note_set,report=report)

    def setUp(self):
        self.stream=dict(width=96,height=64,time_base="1/90000",avg_frame_rate="30000/1001")
        self.data={"streams":[self.stream],"frames":[
            dict(width=96,height=64,best_effort_timestamp=3003*n-7) for n in range(50)]}

    def test_clock_from_pts(self):
        meta,ticks=compare.clock(self.data)
        self.assertEqual(meta["first_pts"],-7)
        self.assertEqual(meta["fps"],"30000/1001")
        self.assertEqual(ticks[-1],3003*49-7)

    def test_invalid_clock(self):
        for patch in [dict(avg_frame_rate="500"),dict(sample_aspect_ratio="2:1"),
                      dict(side_data_list=[dict(rotation=-90)]),dict(disposition={"attached_pic":1})]:
            with self.subTest(patch=patch),self.assertRaises(ValueError):
                compare.clock({**self.data,"streams":[{**self.stream,**patch}]})
        for change in [dict(best_effort_timestamp=0),dict(best_effort_timestamp=11*3003+480),
                       dict(width=95),dict(best_effort_timestamp=None)]:
            data=deepcopy(self.data)
            data["frames"][11].update(change)
            with self.subTest(change=change),self.assertRaises(ValueError):
                compare.clock(data)
        for patch in [dict(frames=[]),dict(streams=[self.stream]*2)]:
            with self.assertRaises(ValueError):
                compare.clock({**self.data,**patch})

    def test_anchor_and_rounding(self):
        a,b=spec("60",120),spec()
        points=compare.picks(a,span=(20,26),step=1)
        rows=compare.pairs(a,b,points,align=(22,10))
        self.assertEqual([r["b"] for r in rows],[9,10,10,11,11,12])
        self.assertAlmostEqual(rows[1]["delta_ms"],1000/60,places=5)
        self.assertEqual(rows[2]["delta_ms"],0)
        a,b=spec("30000/1001",6000),spec("24",4806)
        out=compare.pairs(a,b,compare.picks(a,step=7))
        for item in out:
            err=Fraction(item["b"],24)-Fraction(item["a"]*1001,30000)
            self.assertLessEqual(abs(err),Fraction(1,48))
            self.assertAlmostEqual(item["delta_ms"],1000*float(err),places=5)

    def test_no_clamp(self):
        with self.assertRaisesRegex(ValueError,"outside B"):
            compare.pairs(spec(),spec(frames=20),{20:{}})
        with self.assertRaisesRegex(ValueError,"outside B"):
            compare.pairs(spec(),spec(),{5:{}},align=(7,0))
        with self.assertRaisesRegex(ValueError,"outside B"):
            compare.pairs(spec("60"),spec("24"),{0:{}},align=(1,0))
        with self.assertRaisesRegex(ValueError,"outside a clip"):
            compare.pairs(spec(),spec(),{0:{}},align=(0,60))

    def test_samples(self):
        self.assertEqual(list(compare.picks(spec(),span=[1,15],step=5,frames=[3,3])),
                         [1,3,6,11,14])
        self.assertEqual(list(compare.picks(spec(frames=1))),[0])
        for opts in [dict(frames=[1.2]),dict(frames=[-1]),dict(frames=[20],span=(0,20)),
                     dict(span=(10,10)),dict(span=(3,61)),dict(handles=1),dict(step=0)]:
            with self.subTest(opts=opts),self.assertRaises(ValueError):
                compare.picks(spec(),**opts)
        with self.assertRaisesRegex(ValueError,"step"):
            compare.picks(spec(frames=10**9),step=1)

    def test_include_plan_and_report(self):
        shots=[dict(id="roll",frames=40,expect="A turn"),dict(id="exit",frames=20,expect="Hold")]
        plan=dict(width=96,height=64,fps=30,shots=shots,audio="none")
        report=dict(**spec(),samples=[dict(frame=33,shot="roll",expect="A turn")],
                    evidence={"sha256":"ab"*32},warnings=[dict(frame=30,end_frame=47,code="hold")])
        pts=compare.picks(spec(),span=(32,50),plan=plan,handles=2,frames=[44],report=report)
        self.assertEqual(list(pts),[32,33,38,39,40,41,44])
        self.assertEqual(pts[32]["flags"],["hold"])
        self.assertEqual(pts[44]["shot"],"exit")
        with self.assertRaisesRegex(ValueError,"Plan dimensions"):
            compare.picks(spec(frames=61),plan=plan)
        with self.assertRaisesRegex(ValueError,"matching"):
            compare.picks(spec(),report={**report,"evidence":None})
        report["evidence"]["sha256"]="00"*32
        with self.assertRaisesRegex(ValueError,"matching"):
            compare.picks(spec(),report=report)


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"),"needs local FFmpeg")
class DecodedProofs(unittest.TestCase):
    def setUp(self):
        temp=TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)/"测试 100%"
        self.root.mkdir()
        self.a=self.encode("A #.mp4",30)
        self.b=self.encode("B.mp4",30,True)

    def encode(self,name,rate,stamp=False):
        out=self.root/name
        args=["ffmpeg","-nostdin","-v","error","-f","lavfi",
              "-i",f"testsrc2=s=96x64:r={rate}:d=0.5"]
        if stamp:
            args+=["-vf",r"drawbox=8:8:14:18:white:fill:enable=eq(n\,7)"]
        subprocess.run(args+["-an","-c:v","libx264","-crf","0",str(out)],check=True)
        return out

    def rgb(self,file,n=0):
        return subprocess.check_output(["ffmpeg","-v","error","-i",str(file),
            "-vf",f"select=eq(n\\,{n})","-frames:v","1","-pix_fmt","rgb24","-f","rawvideo","pipe:1"])

    def test_exact_delta_and_strings(self):
        target=self.root/"对照 50%"
        label="</script><img src=x>"
        book=compare.build(self.a,self.b,target,edge=0,delta=True,labels=(label,"b"),frames=[6,7,8])
        self.assertEqual(book,json.loads((target/"pairs.json").read_text()))
        self.assertNotIn("<img",(target/"pairs.js").read_text())
        self.assertEqual(book["a"]["sha256"],media.digest(self.a))
        for i,row in enumerate(book["pairs"],6):
            a=self.rgb(target/row["a_image"])
            b=self.rgb(target/row["b_image"])
            self.assertEqual(self.rgb(self.a,i),a)
            self.assertEqual(self.rgb(self.b,i),b)
            diff=self.rgb(target/row["difference"])
            self.assertEqual(diff,bytes(min(255,abs(x-y)*4) for x,y in zip(a,b)))
            self.assertEqual(any(diff),i==7)
        with self.assertRaisesRegex(ValueError,"fresh"):
            compare.build(self.a,self.b,target)

    def test_review_notes_bind_to_original_movie_and_survive_export(self):
        text="</script><img> 局部文字"
        data=dict(**spec(frames=15),format="motion-director/frame-notes-1",samples=[0,7,14],
                  notes=[dict(frame=7,shot="act",kind="copy",point=[14,31],text=text)])
        data["sha256"]=media.digest(self.a)
        dest=self.root/"capture"
        with self.assertRaisesRegex(ValueError,"matching"):
            compare.build(self.b,self.a,dest,notes=data)
        self.assertFalse(dest.exists())
        book=compare.build(self.a,self.b,dest,notes=data,around=1)
        self.assertEqual([r["a"] for r in book["pairs"]],[6,7,8])
        self.assertEqual(book["pairs"][1]["note"]["text"],text)
        self.assertNotIn("<img>",(dest/"pairs.js").read_text())
        self.assertEqual(book["editorial_review"],"pending")

    def test_resample_and_deduplicate(self):
        slow=self.encode("C.mp4",24)
        dest=self.root/"resized"
        with self.assertRaisesRegex(ValueError,"same native"):
            compare.build(self.a,slow,dest,delta=True)
        self.assertFalse(dest.exists())
        book=compare.build(self.a,slow,dest,step=1,edge=48)
        self.assertEqual(len(book["pairs"]),15)
        self.assertEqual(len(list((dest/"b").glob("*.png"))),12)
        self.assertEqual(book["b"]["preview"],[48,32])
        self.assertEqual(len(self.rgb(dest/book["pairs"][2]["b_image"])),48*32*3)

    def test_bad_inputs(self):
        bad=self.root/"movie.mp4"
        bad.write_text("not a movie")
        dest=self.root/"out"
        with self.assertRaises(ValueError):
            compare.build(self.a,bad,dest)
        with self.assertRaisesRegex(ValueError,"Missing movie"):
            compare.build(self.a,self.root/"absent.mp4",dest)
        with self.assertRaisesRegex(ValueError,"edge"):
            compare.build(self.a,self.b,dest,edge=-1)
        self.assertFalse(dest.exists())


if __name__=="__main__":
    unittest.main()

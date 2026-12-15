"""Test time-key reduction independently. The optical flow fixtures need the study extra."""
import io
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"
sys.path.insert(0,str(SCRIPTS))
import study
import study_export as export
try:
    import study_vision as vision
except ImportError:
    vision = None


def evidence(poses,proxy=(320,180)):
    return dict(version=1,fps=30,tracking={"color":"#c34819"},source={"proxy":proxy,"sha256":"fixture"},
                estimates={"cuts":[]},measured=[
                    dict(frame=i,target=dict(x=x,y=y,d=d,status="visible"))
                    for i,(x,y,d) in enumerate(poses)])


class ReductionTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.poses = [(.1+.8*export.CURVES["glide"](i/60),.3,.1) for i in range(61)]

    def test_reduction_keeps_time(self):
        keys,error = export.reduce_keys(self.poses,(384,216),.4)
        self.assertGreater(len(keys),2)
        self.assertLess(len(keys),len(self.poses))
        self.assertEqual(keys[0][0],0)
        self.assertEqual(keys[-1][0],60)
        self.assertLessEqual(error,.4)
        for a,b in zip(keys,keys[1:]):
            for i in range(a[0],b[0]):
                point = export.lerp(a[1:],b[1:],(i-a[0])/(b[0]-a[0]))
                self.assertLessEqual(export.metric(point,self.poses[i],(384,216)),.4)

    def test_size_hold_reversal_and_fit(self):
        poses = [(.2,.5,.2),(.4,.5,.2),(.4,.5,.35),(.4,.5,.2),(.2,.5,.2)]
        self.assertEqual(len(export.reduce_keys(poses,(100,100),.2)[0]),5)
        self.assertIn("insufficient",export.fit(poses,(320,180))["status"])
        fit = export.fit(self.poses,(320,180))
        self.assertEqual((fit["closest"],fit["status"],fit["rmsPx"]),("glide","candidate",0))
        self.assertEqual(export.fit(poses+[(.8,.9,.1)],(320,180))["status"],"poor_fit")

    def test_missing_and_cross_cut(self):
        file = self.root/"study.json"
        options = SimpleNamespace(study=file,start=0,end=61,error=1,portrait=True)
        doc = evidence(self.poses)
        for reason in ("missing","ambiguous","edge"):
            doc["measured"][7]["target"]["status"] = reason
            file.write_text(json.dumps(doc))
            with self.assertRaisesRegex(ValueError,"frame 7"):
                export.rebuild(options,self.root)
        doc["estimates"]["cuts"] = [12]
        file.write_text(json.dumps(doc))
        with self.assertRaisesRegex(ValueError,"cut"):
            export.rebuild(options,self.root)
        options.start = 12
        export.rebuild(options,self.root)
        self.assertEqual(json.loads((self.root/"plan.json").read_text())["width"],1080)
        self.assertNotIn("fixture",(self.root/"motion.js").read_text())

    def test_correspondence(self):
        ref = evidence(self.poses)
        other = evidence(self.poses[6:],(960,540))
        other["measured"][3]["target"]["y"] += 2/180
        result = export.compare(ref,other,6,self.root/"a.json",1)
        self.assertEqual(result["peak"]["frame"],3)
        self.assertAlmostEqual(result["peak"]["px"],2)
        self.assertFalse(result["withinTolerance"])
        other["measured"][3]["target"]["status"] = "edge"
        result = export.compare(ref,other,6,self.root/"b.json",1)
        self.assertEqual(result["matched"],len(self.poses)-7)
        self.assertFalse(result["withinTolerance"])
        other["fps"]=29
        with self.assertRaisesRegex(ValueError,"clock"):
            export.compare(ref,other,6,self.root/"c.json",1)


@unittest.skipUnless(vision,"Optional study-requirements.txt not installed")
class VisionTests(unittest.TestCase):
    def test_mask_and_uncertain_regions(self):
        np = vision.np
        image = np.zeros((64,128,3),np.uint8)
        image[:,:] = [110,113,110]  # Inside the RGB cube but neutral.
        image[12:26,30:44] = [192,39,33]
        def track(roi=(0,0,1,1)):
            return vision.marker(image,(192,39,33),83,roi)[0]
        found = track()
        self.assertEqual(found["area"],196)
        self.assertEqual(found["x"],round(37/128,6))
        self.assertEqual(found["status"],"visible")
        image[32:46,70:84] = [192,39,33]
        self.assertEqual(track()["status"],"ambiguous")
        self.assertEqual(track((0,0,.5,1))["status"],"visible")
        self.assertEqual(track((.25,0,.25,1))["status"],"edge")
        self.assertEqual(track((.8,0,.2,1))["status"],"missing")

    def test_flash_and_true_cut(self):
        frames = [45]*9 + [220] + [45]*6 + [180]*8
        raw = b"".join(bytes([n])*128*72*3 for n in frames)
        data = vision.measure(io.BytesIO(raw),128,72)
        cuts,flashes,_ = vision.rhythm(data)
        self.assertEqual(cuts,[16])
        self.assertEqual(flashes,[9])
        self.assertIsNone(data[9]["field"])
        self.assertIsNone(data[11]["changeCenter"])
        self.assertEqual(data[16]["palette"][0]["color"],"#b4b4b4")
        with self.assertRaisesRegex(ValueError,"Partial"):
            vision.measure(io.BytesIO(b"\0"),128,72)

    def test_similarity_and_stationary_subject(self):
        np,cv = vision.np,vision.cv
        h,w = 180,320
        gray = np.random.default_rng(2026).integers(5,230,size=(h,w),dtype=np.uint8)
        gray = cv.GaussianBlur(gray,(5,5),1.2)
        alpha = .014
        c,s = math.cos(alpha)*1.008,math.sin(alpha)*1.008
        matrix = np.array([[c,-s,3+(1-c)*w/2+s*h/2],[s,c,-2-s*w/2+(1-c)*h/2]])
        shifted = cv.warpAffine(gray,matrix,(w,h))
        subject = np.zeros_like(gray)
        subject[70:110,110:200]=255
        shifted[subject>0] = gray[subject>0]
        field = vision.pattern(gray,shifted,subject)
        self.assertIsNotNone(field)
        self.assertAlmostEqual(field["dx"]*w,3,delta=.2)
        self.assertAlmostEqual(field["dy"]*h,-2,delta=.2)
        self.assertAlmostEqual(field["scale"],1.008,delta=.003)
        self.assertAlmostEqual(field["degrees"],math.degrees(alpha),delta=.16)

    def test_real_clock(self):
        with tempfile.TemporaryDirectory() as folder:
            dest = Path(folder)
            movie = dest/"ref.mkv"
            subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","color=blue:s=160x90:r=24:d=1",
                            "-itsoffset","0.2","-f","lavfi","-i","sine=frequency=650:duration=0.35",
                            "-c:v","ffv1","-c:a","pcm_s16le",str(movie)],check=True)
            options = SimpleNamespace(movie=movie,edge=160,fps=30,tolerance=68,
                                      color=None,roi=(0,0,1,1),no_flow=True)
            study.scan(options,dest)
            report = json.loads((dest/"study.json").read_text())
            self.assertEqual(report["frames"],30)
            self.assertEqual(report["source"]["audioOffsetSeconds"],.2)
            audio = report["estimates"]["audio"]
            self.assertAlmostEqual(audio["onsets"][0]["frame"],6,delta=1)
            self.assertNotIn(str(movie),(dest/"measurements.js").read_text())
            self.assertNotIn("target",report["measured"][0])

    def test_only_standalone_reference_media(self):
        with tempfile.TemporaryDirectory() as folder:
            dest = Path(folder)
            movie = dest/"ref.mp4"
            subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","color=s=160x90:r=30:d=1",
                            "-c:v","mpeg4",str(movie)],check=True)
            info = study.probe(movie,160)
            listing = dest/"list.mp4"
            listing.write_text("ffconcat version 1.0\nfile 'ref.mp4'\n")
            with self.assertRaisesRegex(ValueError, "standalone movie"):
                study.probe(listing,160)
            args=SimpleNamespace(movie=listing, edge=160, fps=30, tolerance=68,
                                 color=None, roi=(0,0,1,1), no_flow=True)
            with patch.object(study,"probe",return_value=info), self.assertRaises(ValueError):
                study.scan(args,dest)
            self.assertFalse((dest/"study.json").exists())


if __name__=="__main__":
    unittest.main()

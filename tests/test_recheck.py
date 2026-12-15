"""Use a known pixel change and a separate audio edit to exercise the revision checks."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPTS=Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"
sys.path.insert(0,str(SCRIPTS))
import recheck


def warning(a,b,name="screen",**extra):
    return dict(code="stroke_loss",frame=a,end_frame=b,shot="intro",subjects=[name],
                severity="major",message="Original reading",**extra)


class AlertTests(unittest.TestCase):
    def test_shifted_warning_is_partitioned_by_coverage(self):
        left=[warning(2,9),warning(7,9),warning(13,14)]
        right=[warning(5,9),warning(9,11),warning(15,16)]
        right[0]["message"]="Different reading"
        result=recheck.warning_ranges(left,right)
        self.assertEqual([(r["state"],r["start"],r["end"]) for r in result],
            [("before_only",2,5),("both",5,9),("after_only",9,11),
             ("before_only",13,14),("after_only",15,16)])

    def test_keep_different_subjects_and_severity_apart(self):
        a=warning(9,10)
        for change in (dict(code="read"),dict(shot="end"),dict(subjects=["card"]),dict(severity="minor")):
            entries=recheck.warning_ranges([a],[{**a,**change}])
            self.assertCountEqual([r["state"] for r in entries],["before_only","after_only"])

    def test_pick_limit_counts_omissions_and_leads_with_new_alerts(self):
        data=dict(frames=310, shots=[], cues=[], changed=[[0,310]], outside=[],
                  alerts=[dict(state="before_only",start=1,end=5),
                          dict(state="after_only",start=54,end=55)])
        self.assertEqual(recheck.focus_points(data,1)[0],[54])
        full, _=recheck.focus_points(data)
        self.assertEqual(recheck.focus_points(data,1)[1],len(full)-1)
        self.assertIn(309,full)

    def test_duplicate_stroke_detail(self):
        outliers=[dict(id="question",frame=2,rect=[1,2,3,4]),dict(id="end",frame=20,rect=[5,6,7,8])]
        r=dict(video_analysis=dict(strokes=dict(outliers=outliers)))
        self.assertEqual(recheck.details([r,r],{2}),{2:[dict(id="question",rect=[1,2,3,4])]})

    def test_incomplete_hash_set_rejected(self):
        for text in ("", "# metadata", "0,0,0,1,3,fake", "0,0,0,1,1,"+"0"*64):
            with patch.object(recheck.review,"run",return_value=subprocess.CompletedProcess([],0,text)):
                with self.assertRaises(ValueError):
                    recheck.pictures("unused",dict(width=1,height=1,frames=1))


class RevisionTests(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)/"两 版"
        self.root.mkdir()
        self.plan=dict(title="Test </script><script>alert(1)</script>",width=160,height=90,fps=25,
                       audio="required",shots=[dict(id="intro",frames=9,expect="Circle"),
                                                dict(id="close",frames=11,expect="Motion")])
        self.left=self.movie("before.mkv")

    def movie(self,name,*,pitch=400,mark=False,offset=0):
        out=self.root/name
        cmd=["ffmpeg","-nostdin","-v","error","-f","lavfi","-i","testsrc2=s=160x90:r=25:d=0.8",
             "-itsoffset",str(offset),"-f","lavfi","-i",f"sine=f={pitch}:r=48000:d=0.8"]
        if mark:
            cmd+=["-vf","drawbox=x=14:y=18:w=25:h=20:c=white:t=fill:enable='between(n,7,10)+eq(n,18)'"]
        subprocess.run([*cmd,"-c:v","ffv1","-c:a","pcm_s16le",out],check=True)
        return out

    def compare(self,right,name="report",**options):
        return recheck.build(self.plan,self.left,right,self.root/name,**options)

    def test_picture_ranges_and_local_assets(self):
        after=self.movie("marked.mkv",mark=True)
        r=self.compare(after,edits=[[7,11],[18,19]],keep_audio=True)
        self.assertEqual(r["changed"],[[7,11],[18,19]])
        self.assertEqual(r["changed_frames"],5)
        self.assertEqual(r["violations"],[])
        self.assertTrue(r["audio_equal"])
        root=self.root/"report"
        self.assertEqual(json.loads((root/"changes.json").read_text()),r)
        self.assertIn("editorial_review",r)
        self.assertNotIn("<script>alert(1)",(root/"index.html").read_text())
        pairs=json.loads((root/"pictures/pairs.json").read_text())
        self.assertTrue({7,10,18}<=set(r["pairs"]))
        for row in pairs["pairs"]:
            self.assertEqual(row["a"],row["b"])
            self.assertTrue((root/"pictures"/row["difference"]).is_file())
        for name in ("a/index.html","b/index.html","LICENSE-motion-director.txt"):
            self.assertTrue((root/name).is_file())
        with self.assertRaisesRegex(ValueError,"fresh"):
            self.compare(after)
        r=self.compare(after,"partial",edits=[[8,10]])
        self.assertEqual(r["violations"],["picture"])
        self.assertEqual(r["outside"],[[7,8],[10,11],[18,19]])

    def test_audio_only_edit_and_audio_lock(self):
        r=self.compare(self.movie("remix.mkv",pitch=530),edits=[],keep_audio=True)
        self.assertEqual(r["changed"],[])
        self.assertFalse(r["audio_equal"])
        self.assertEqual(r["violations"],["audio"])
        a,b=[x["sound"] for x in r["sources"]]
        self.assertEqual(a["clock_sha256"],b["clock_sha256"])
        self.assertNotEqual(a["pcm_sha256"],b["pcm_sha256"])

    def test_same_audio_content_at_later_time(self):
        report=dict(audio_tracks=1,video_start_seconds=0)
        a=recheck.audio(self.left,report)
        b=recheck.audio(self.movie("offset.mkv",offset=.08),report)
        self.assertEqual(a["pcm_sha256"],b["pcm_sha256"])
        self.assertNotEqual(a["clock_sha256"],b["clock_sha256"])
        self.assertEqual(b["start"]-a["start"],3840)

    def test_invalid_inputs_never_publish_intermediate_work(self):
        for patching in (dict(edits=[[0,21]]),dict(edits=[[False,2]]),dict(labels=["only"]),dict(edge=-2)):
            with self.subTest(patching=patching),self.assertRaises(ValueError):
                self.compare(self.left,**patching)
        bad=self.root/"bad.mkv"
        bad.write_bytes(b"not a movie")
        with self.assertRaises(ValueError):
            self.compare(bad)
        self.assertFalse((self.root/"report").exists())
        self.assertFalse(list(self.root.glob(".recheck-*")))

    def test_technical_failure_does_not_claim_no_differences(self):
        self.plan["width"]=180
        r=self.compare(self.left)
        self.assertEqual(r["violations"],["technical"])
        self.assertNotIn("changed",r)
        self.assertFalse((self.root/"report"/"pictures").exists())
        self.assertTrue((self.root/"report"/"index.html").is_file())


if __name__=="__main__":
    unittest.main()

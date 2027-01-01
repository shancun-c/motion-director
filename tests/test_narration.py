import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import unittest
import wave

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "skills/motion-director/scripts/narration.py"


class NarrationTests(unittest.TestCase):
    def test_cli_exact_placement_and_reject_overlong(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            plan = dict(title="Fixture", width=320, height=180, fps=30, audio="none",
                        style="alloy", shots=[dict(id="one", frames=30, expect="Fixture")],
                        captions=dict(file="draft.json", mode="sidecar"))
            (root/"plan.json").write_text(json.dumps(plan), encoding="utf-8")
            (root/"draft.json").write_text(json.dumps(dict(version=1, fps=30, cues=[
                dict(start=3,end=8,text="One"),dict(start=10,end=14,text="Two")])), encoding="utf-8")
            def clip(name, n):
                with wave.open(str(root/name), "wb") as w:
                    w.setparams((1,2,48000,n,"NONE","not compressed"))
                    w.writeframes(struct.pack("<h",1000)*n)
            clip("cue-1.wav", 1000)
            clip("cue-2.wav", 2000)
            before = (root/"plan.json").read_bytes()
            def run(out):
                return subprocess.run([sys.executable,*["-O"]*sys.flags.optimize,str(SCRIPT),
                    str(root/"plan.json"),"--clips",str(root),"--out",str(root/out)],capture_output=True)
            result=run("out")
            self.assertEqual(result.returncode,0,result.stderr)
            with wave.open(str(root/"out/narration.wav")) as w:
                self.assertEqual(w.getnframes(),48000)
                samples=struct.unpack("<48000h",w.readframes(48000))
            self.assertEqual(samples[:4800],(0,)*4800)
            self.assertEqual(samples[4800:5800],(1000,)*1000)
            self.assertEqual(samples[5800:16000],(0,)*10200)
            self.assertEqual(samples[16000:18000],(1000,)*2000)
            self.assertEqual(samples[18000:],(0,)*30000)
            receipt=json.loads((root/"out/narration-receipt.json").read_text())
            self.assertEqual(receipt["clips"][1]["startSample"],16000)
            self.assertEqual(receipt["clips"][1]["paddingSamples"],4400)
            self.assertEqual((root/"plan.json").read_bytes(),before)
            clip("cue-2.wav",6401)
            self.assertNotEqual(run("bad").returncode,0)
            self.assertFalse((root/"bad").exists())

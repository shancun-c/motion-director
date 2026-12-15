"""Independently decode the local web payload and bind a picture to the exact score."""
from base64 import b64decode
from copy import deepcopy
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import audition
import media
import sound


class AuditionTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.film = self.root/"同一时刻"
        self.out = self.root/"听 审"
        self.render = self.root/"export"
        self.film.mkdir()
        self.plan = dict(title="Dusk", width=160, height=90, fps=24, audio="required",
                         shots=[dict(id="sky", frames=20, expect="Sunset"),
                                dict(id="sea", frames=28, expect="Night")],
                         qc=dict(cues=[dict(id="waves", frame=24),dict(id="gull", frame=6)]))
        self.score = dict(version=1, events=[
            dict(sound="felt", at=0, frames=48), dict(sound="click", at=[6,24])])
        self.write()

    def write(self):
        for name in ("plan","score"):
            (self.film/(name+".json")).write_text(json.dumps(getattr(self,name)),encoding="utf-8")

    def export(self):
        folder = self.render/"composition"
        folder.mkdir(parents=True)
        source = self.film/"plan.json"
        (folder/"plan.json").write_bytes(source.read_bytes())
        mix, report = sound.compose(self.plan,self.score,self.film)
        sound.save_wav(folder/"score.wav",sound.master(mix,self.score,report))
        movie = self.render/"master.mp4"
        subprocess.run(["ffmpeg","-nostdin","-v","error","-f","lavfi","-i","color=s=160x90:r=24:d=2",
                        "-i",folder/"score.wav","-c:v","libx264","-c:a","aac",movie], check=True)
        receipt = dict(format="motion-director-render/1",master=media.digest(movie),
                       composition={f.name:media.digest(f) for f in folder.iterdir()})
        (self.render/"receipt.json").write_text(json.dumps(receipt),encoding="utf-8")

    def test_samples_boundaries_roles_and_timeline(self):
        self.plan.update(fps="24000/1001")
        self.write()
        data = audition.build(self.film,self.out)
        self.assertEqual(data["fps"],"24000/1001")
        self.assertEqual(data["samples"],96096)
        self.assertEqual(data["shots"][-1],dict(name="sea", start=20, end=48))
        self.assertEqual([q["frame"] for q in data["cues"]],[6,24])
        self.assertEqual(data["roles"],["music","effect"])
        self.assertIsNone(data["picture"])
        self.assertNotIn(str(self.film),(self.out/"session.js").read_text())
        self.assertTrue((self.out/"LICENSE-motion-director.txt").exists())
        script = (self.out/"audio.js").read_text()
        parts = {}
        for role,tick,block in re.findall(r'MD_CHUNK\("(\w+)",(\d+),"([^"]+)"\);',script):
            stride = 4 if role=="master" else 8
            samples = parts.setdefault(role,bytearray())
            self.assertEqual(len(samples),int(tick)*stride)
            samples.extend(b64decode(block,validate=True))
        self.assertEqual(set(parts),{"master","music","effect"})
        check = self.root/"independent"
        sound.stems(self.plan,self.score,self.film,check)
        for role,raw in parts.items():
            source = (check/(role+".wav")).read_bytes()
            self.assertEqual(bytes(raw),source[44 if role=="master" else 58:])
        with self.assertRaisesRegex(ValueError, "fresh"):
            audition.build(self.film,self.out)

    def test_picture_has_no_competing_sound(self):
        self.export()
        data = audition.build(self.film,self.out,self.render)
        self.assertEqual(data["picture"]["sha256"],media.digest(self.render/"master.mp4"))
        probe = subprocess.check_output(["ffprobe","-v","error","-of","json","-show_streams",
                                          self.out/"picture.mp4"])
        streams = json.loads(probe)["streams"]
        self.assertEqual([s["codec_type"] for s in streams],["video"])
        self.assertEqual(streams[0]["nb_frames"],"48")

    def test_reject_wrong_mix_timing_and_changed_files(self):
        self.export()
        old = deepcopy(self.plan)
        self.score["events"][0]["gainDb"] = -9
        self.write()
        with self.assertRaisesRegex(ValueError,"score differs"):
            audition.build(self.film,self.out,self.render)
        del self.score["events"][0]["gainDb"]
        self.plan["qc"]["cues"][0]["frame"] += 1
        self.write()
        with self.assertRaisesRegex(ValueError,"timing differs"):
            audition.build(self.film,self.out,self.render)
        self.plan = old
        self.write()
        (self.render/"master.mp4").write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError,"Master differs"):
            audition.build(self.film,self.out,self.render)
        (self.render/"composition"/"plan.json").write_text("{}")
        with self.assertRaisesRegex(ValueError,"plan changed"):
            audition.build(self.film,self.out,self.render)
        self.assertFalse(self.out.exists())
        self.assertFalse(list(self.root.glob(".audition-*")))

    def test_audio_only_room_keeps_unused_material_out(self):
        (self.film/"other.wav").write_text("unrelated")
        self.score["events"].pop()
        self.write()
        result=audition.build(self.film,self.out)
        self.assertEqual(result["roles"],["music"])
        self.assertFalse((self.out/"other.wav").exists())
        self.assertFalse((self.out/"picture.mp4").exists())

    def test_invalid_external_tracks_and_missing_payload(self):
        for track in [None,{},{"file":"a.wav"},{"file":"../secret.wav"},{"file":".hidden"}]:
            self.score.update(tracks=[track])
            self.write()
            with self.subTest(track=track),self.assertRaises(ValueError):
                audition.build(self.film,self.out)
        data = self.root/"fakes"
        data.mkdir()
        (data/"master.wav").write_bytes(b"truncated")
        with self.assertRaisesRegex(ValueError, "header"):
            audition.pack_audio(data,self.root,dict(samples=1,stems=dict(files={})))
        self.assertFalse(self.out.exists())


if __name__=="__main__":
    unittest.main()

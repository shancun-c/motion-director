"""Contracts for the kinetic sculpture rig, its framing evidence and a CPU export."""
from array import array
import json
import math
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
import wave

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import qc_layout
import space
import space_layout


def read_project(path=space.ASSETS/"study"):
    return [json.loads((path/name).read_text(encoding="utf-8"))
            for name in ("plan.json", "scene.json")]


class RigTests(unittest.TestCase):
    def test_track_holds_turns_and_seeks(self):
        track = space.Track([[2, 3], [4, -1], [9, 0], [10, 6]], "angle", 1, 12)
        self.assertEqual(track.at(0), [3])
        self.assertEqual(track.at(11), [6])
        left = [track.at(i/8)[0] for i in range(16, 33)]
        right = [track.at(i/8)[0] for i in range(32, 81)]
        self.assertEqual(left, sorted(left, reverse=True))
        self.assertEqual(right, sorted(right))
        self.assertEqual(track.at(4), [-1])
        for keys in ([], [[True, 0]], [[0, 1], [0, 0]], [[1, None]], [[1, 0, 1]], [[12, 0]]):
            with self.subTest(keys=keys), self.assertRaises(ValueError):
                space.Track(keys, "angle", 1, 12)

    def test_solar_loom_contacts_and_clock(self):
        scene = space.Scene(*read_project(ROOT/"examples/sculpture"))
        self.assertEqual(scene.cuts, [0, 120, 240, 360, 510, 600])
        for cut in scene.cuts[1:-1]:
            self.assertEqual(scene.packet(cut-1, .49), scene.packet(cut-1))
            self.assertEqual(scene.packet(cut, -.49), scene.packet(cut))
        contact = scene.packet(30)
        self.assertEqual(len(contact), 4*(space.HEADER+scene.count))
        bead_x, y, z = contact[48:51]
        plate_x, cs, sn, _ = contact[52:56]
        self.assertAlmostEqual(plate_x - bead_x, scene.radius + scene.thickness/2, places=5)
        y -= scene.height
        rho = math.hypot((cs*y+sn*z)/scene.major, (cs*z-sn*y)/scene.minor)
        self.assertTrue(scene.aperture < rho < 1)
        self.assertGreater(scene.packet(360)[0], scene.packet(360)[-4])
        self.assertLess(scene.packet(490)[0], scene.packet(490)[52])
        self.assertAlmostEqual(scene.packet(555)[53], -1)
        self.assertEqual(scene.packet(30), contact)
        with self.assertRaises(ValueError):
            scene.packet(600)

    def test_invalid_parameters(self):
        for name, field, value in (
            ("geometry", "profile", [1]), ("geometry", "plates", 129),
            ("geometry", "thickness", .141), ("geometry", "major", 3),
            ("light", "power", float("nan")), ("light", "sun", [1, -1, 1]),
            ("materials", "bead", "amber"), ("rotor", "rise", False),
            ("rotor", "keys", [[0, 0, 0, 0, 0, 0, 1.1]]),
        ):
            plan, data = read_project()
            data[name][field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                space.Scene(plan, data)
        plan, data = read_project()
        with self.assertRaisesRegex(ValueError, "even plan dimensions"):
            space.Scene({**plan, "height": 719}, data)

    def test_physical_clearance(self):
        for pos, message in (([0, 3, 0], "Bead clearance"), ([0, 0, 1], "studio floor"),
                             ([-5.27, 3.10, 5.12], "Lens touches bead")):
            plan, data = read_project()
            data["bead"]["keys"] = [[0, *pos]]
            with self.subTest(pos=pos), self.assertRaisesRegex(ValueError, message):
                space.Scene(plan, data).packet(0)
        plan, data = read_project()
        data["camera"]["seed"][0][1:4] = [0, 3, .05]
        with self.assertRaisesRegex(ValueError, "Camera clearance"):
            space.Scene(plan, data).packet(0)

    def test_projection_matches_dense_ellipse(self):
        args = (-2.8, 4, .3, -.7, -.6, .9)
        low, high = space_layout.tangent_limits(*args)
        x, d, u, v, p, q = args
        samples = []
        for step in range(3600):
            a = math.tau * step/3600
            c, s = math.cos(a), math.sin(a)
            samples.append((x + u*c + v*s)/(d + p*c + q*s))
        self.assertAlmostEqual(low, min(samples), places=6)
        self.assertAlmostEqual(high, max(samples), places=6)
        self.assertIsNone(space_layout.tangent_limits(1, .5, 0, .5, .5, .5))

    def test_framing_selects_intended_subjects(self):
        plan, data = read_project(ROOT/"examples/sculpture")
        scene = space.Scene(plan, data)
        self.assertTrue(space_layout.project_box(scene, scene.packet(450), "stack")["clipped"])
        audit = qc_layout.Audit(plan, scene.rate)
        result = qc_layout.check_layout(space_layout.layout(scene), audit)
        self.assertEqual((result["frames"], result["boxes"]), (450, 660))
        self.assertEqual(result["shot_samples"]["eye"], 0)
        self.assertFalse(audit.warnings)
        for framing in ({}, {"typo": ["stack"]}, {"eye": []}, {"eye": ["bad"]},
                        {"tide": ["bead", "bead"]}):
            with self.subTest(framing=framing), self.assertRaises(ValueError):
                space.Scene(plan, {**data, "framing": framing})

    def test_portrait_regression_between_keys(self):
        plan, data = read_project()
        plan["width"], plan["height"] = 720, 1280
        data["camera"]["seed"] = [
            [0, -5.18, 6.02, 3.46, -.12, 1.62, 0, 44, .033, 6.7, 32],
            [57, -3.57, 8.83, 1.55, -.32, 1.65, 0, 45, .028, 7.5, 11],
            [119, -5.72, 5.72, 2.6, -.22, 1.63, 0, 43, .03, 6.54, 28],
        ]
        scene = space.Scene(plan, data)
        audit = qc_layout.Audit(plan, scene.rate)
        qc_layout.check_layout(space_layout.layout(scene), audit)
        clipped = [item for item in audit.warnings if item["code"] == "clipped"]
        self.assertTrue(any(w["frame"] <= 70 < w["end_frame"] for w in clipped))
        for key in (0, 57, 60, 119):
            self.assertFalse(any(w["frame"] <= key < w["end_frame"] for w in clipped))


class SpaceCliTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.folder = self.root/"片 段"

    def cli(self, *args, code=0):
        result = subprocess.run([sys.executable, SCRIPTS/"space.py", *args], cwd=self.root,
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, code, result.stdout + result.stderr)
        self.assertNotIn("Traceback", result.stderr)
        return result

    def test_editable_studies_and_layout(self):
        cameras = []
        for portrait in (False, True):
            folder = self.folder/str(portrait)
            self.cli("--init", folder, *(["--portrait"] if portrait else []))
            self.cli("--init", folder, code=2)
            plan, data = read_project(folder)
            self.assertEqual(plan["height"] > plan["width"], portrait)
            cameras.append(data["camera"])
            report = folder/"review"/"layout.json"
            self.cli(folder/"scene.json", "--layout", report)
            self.cli(folder/"scene.json", "--layout", report, code=2)
            audit = qc_layout.Audit(plan, plan["fps"])
            result = qc_layout.check_layout(json.loads(report.read_text()), audit)
            self.assertEqual((result["frames"], result["boxes"]), (120, 240))
            self.assertFalse(audit.warnings)
        self.assertNotEqual(*cameras)

    def test_invalid_render_inputs_and_existing_output(self):
        self.cli("--init", self.folder)
        scene = self.folder/"scene.json"
        for args in (("--frame", "-1", "--out", "a.png"), ("--frame", "1", "--out", "a.mp4"),
                     ("--shot", "bad", "--out", "a.mp4"), ("--width", "15", "--out", "a.mp4"),
                     ("--audio", "wrong.wav", "--out", "a.mp4"), ("--frame", "0"),
                     ("--portrait",), ("--samples", "0", "--out", "a.mp4")):
            with self.subTest(args=args):
                self.cli(scene, *args, code=2)
        dest = self.folder/"prev.mp4"
        dest.write_bytes(b"retain")
        self.cli(scene, "--out", dest, code=2)
        self.assertEqual(dest.read_bytes(), b"retain")

    @unittest.skipUnless(shutil.which("clang++"), "Native frame pipe requires clang++")
    def test_cpu_pipe_preserves_lf_bytes(self):
        plan, data = read_project()
        data["light"]["exposure"] = .25  # Put 0x0a in the pixel values.
        scene = space.Scene(plan, data)
        packet = self.root/"frames.bin"
        frames = (0, 1, 57, 58)
        with packet.open("wb") as output:
            for frame in frames:
                for offset in (-.25, .25):
                    scene.packet(frame, offset).tofile(output)
        binary = space.build(self.root, "cpu")
        raw = subprocess.check_output([binary, space.ASSETS/"loom.metal", packet, "320", "180",
                                       "2", str(space.HEADER+scene.count), str(len(frames))])
        self.assertEqual(len(raw), 320*180*4*len(frames))
        self.assertGreater(raw.count(b"\n"), 0)
        self.assertEqual(set(raw[3::4]), {255})

    @unittest.skipUnless(all(shutil.which(x) for x in ("clang++", "ffmpeg", "ffprobe")),
                         "Native smoke test requires clang++, ffmpeg and ffprobe")
    def test_cpu_still_and_absolute_shot_audio(self):
        self.folder.mkdir()
        plan, data = read_project()
        plan.update(width=160, height=90, audio="required", fps=24, shots=[
            dict(id="a", frames=6, expect="Opening"), dict(id="b", frames=6, expect="Return")])
        keys = data["camera"]["seed"]
        data["camera"] = {"a": [keys[0]], "b": [[0, *keys[1][1:]]]}
        data["geometry"]["pitch"] = .25
        data["rotor"]["keys"] = [data["rotor"]["keys"][0]]
        data["bead"]["keys"] = [[0, -1.95, 1.7, 0]]
        for name, item in (("plan", plan), ("scene", data)):
            (self.folder/(name+".json")).write_text(json.dumps(item), encoding="utf-8")
        wav = self.folder/"cue.wav"
        clip, still = self.folder/"shot.mp4", self.folder/"still.png"
        args = (self.folder/"scene.json", "--backend", "cpu", "--samples", "2")

        def write_audio(samples):
            with wave.open(str(wav), "wb") as pcm:
                pcm.setparams((1, 2, 48000, 0, "NONE", "none"))
                pcm.writeframes(array("h", samples).tobytes())

        write_audio([0]*12000)
        wrong = self.cli(*args, "--audio", wav, "--out", clip, code=2)
        self.assertIn("WAV duration", wrong.stderr)
        write_audio([0]*24000)
        wav.write_bytes(wav.read_bytes()[:-128])
        truncated = self.cli(*args, "--audio", wav, "--out", clip, code=2)
        self.assertIn("Truncated WAV data", truncated.stderr)
        # First half silent. The second shot must carry only the tone.
        write_audio([0]*12000 + [int(14000*math.sin(math.tau*i/100)) for i in range(12000)])
        self.cli(*args, "--shot", "b", "--audio", wav, "--out", clip)
        self.cli(*args, "--frame", "6", "--out", still)
        streams = json.loads(subprocess.check_output([
            "ffprobe", "-v", "error", "-show_streams", "-of", "json", clip]))["streams"]
        video, sound = streams
        self.assertEqual((video["width"], video["height"], int(video["nb_frames"])), (160, 90, 6))
        self.assertEqual(video["color_range"], "tv")
        for key in ("color_space", "color_transfer", "color_primaries"):
            self.assertEqual(video[key], "bt709")
        self.assertAlmostEqual(float(sound["duration"]), .25, places=3)
        audio = subprocess.check_output(["ffmpeg", "-nostdin", "-v", "error", "-i", clip,
                                         "-map", "0:a:0", "-f", "s16le", "pipe:1"])
        self.assertGreater(max(array("h", audio)), 6000)

        def pixels(path):
            return subprocess.check_output(["ffmpeg", "-nostdin", "-v", "error", "-i", path,
                                            "-frames:v", "1", "-pix_fmt", "rgb24",
                                            "-f", "rawvideo", "pipe:1"])

        first, selected = pixels(clip), pixels(still)
        self.assertEqual(len(first), 160*90*3)
        self.assertEqual(len(selected), len(first))
        self.assertGreater(max(selected)-min(selected), 120)
        self.assertLess(sum(abs(a-b) for a, b in zip(first, selected))/len(first), 6)
        self.assertFalse(list(self.folder.glob(".space-*")))

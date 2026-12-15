"""Self-generated 25 fps flashes and synchronous clicks cut on a 30 fps edit."""
from array import array
from base64 import b64decode
from fractions import Fraction
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import wave

SCRIPTS = Path(__file__).resolve().parents[1] / "skills/motion-director/scripts"
sys.path.insert(0, str(SCRIPTS))
import media
import sound

FLASHES = (15, 30, 45)


class PictureTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name) / "同 期"
        self.folder.mkdir()
        self.plan = dict(width=320, height=180, fps=30, audio="required",
                         shots=[dict(id="test", frames=90, expect="Flash on each click")])

    def source(self, video=0, audio=0, codec="pcm_s16le", rate=48000):
        """Stream in-points in milliseconds. A 200 ms video shift is exactly five frames."""
        samples = array("h", [0]) * (3 * rate)
        for frame in FLASHES:
            peak = round((frame / 25 + (video - audio) / 1000) * rate)
            for j in range(-96, 97):
                samples[peak + j] = round(24000 * math.exp(-abs(j) / 32) * math.cos(math.tau * j / 40))
        if sys.byteorder != "little":
            samples.byteswap()
        with wave.open(str(self.folder / "dry.wav"), "wb") as f:
            f.setparams((1, 2, rate, 0, "NONE", "NONE"))
            f.writeframes(samples.tobytes())
        pictures = b"".join(bytes([255 if i in FLASHES else 0]) * 1024 for i in range(75))
        subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-itsoffset", str(video / 1000),
                        "-f", "rawvideo", "-s", "32x32", "-pix_fmt", "gray", "-framerate", "25", "-i", "pipe:0",
                        "-itsoffset", str(audio / 1000), "-i", "dry.wav", "-fps_mode:v", "passthrough",
                        "-movie_timescale", "240000", "-c:v", "png", "-c:a", codec, "test.mov"],
                       input=pictures, cwd=self.folder, check=True)

    def mix(self, **settings):
        track = {"file": "test.mov", "clock": "picture", "at": 9, "from": 2, "frames": 56, **settings}
        samples, report = sound.compose(self.plan, dict(version=1, tracks=[track]), self.folder)
        return samples, report["tracks"][0]

    def check_peaks(self, buf, first, tolerance=0):
        left = buf[::2]
        for frame in FLASHES:
            expected = frame * 1920 + (9 - first) * 1600
            peak = max(range(expected - 48, expected + 49), key=lambda i: abs(left[i]))
            self.assertGreater(abs(left[peak]), .2)
            self.assertLessEqual(abs(peak - expected), tolerance)

    def test_leading_late_and_subframe_offsets_with_two_trims(self):
        for v, a in ((0, 200), (200, 0), (0, 115), (200, 85), (200, 200)):
            self.source(v, a)
            for first in (2, 13):
                with self.subTest(video=v, audio=a, first=first):
                    mix, mark = self.mix(**{"from": first})
                    self.check_peaks(mix, first)
                    self.assertEqual(mark["clock"], "picture")
                    self.assertEqual(mark["audioOffsetSeconds"], (a - v) / 1000)
                    self.assertEqual(mark["audioOffsetSamples"], (a - v) * 48)
                    trim = first * 1600 - (a - v) * 48
                    self.assertEqual(mark["paddedSamples"], max(0, -trim))
                    self.assertEqual(mark["trimmedSamples"], max(0, trim))
                    self.assertEqual(mark["samples"], 56 * 1600)

    def test_aac_uses_encoded_timestamps_and_resampling_precedes_trim(self):
        for codec, rate in (("aac", 48000), ("pcm_s16le", 44100)):
            with self.subTest(codec=codec):
                self.source(audio=200, codec=codec, rate=rate)
                for first in (2, 13):
                    mix, mark = self.mix(**{"from": first})
                    self.check_peaks(mix, first, tolerance=2)
                    self.assertEqual(mark["samples"], 56 * 1600)

    def test_prepared_picture_indices_agree_with_clicks_after_fps_conversion(self):
        self.source(audio=115)
        mix, _ = self.mix()
        clip = {"id": "roll", "kind": "video", "file": "test.mov", "start": 9, "from": 2, "frames": 56}
        media.prepare(dict(self.plan, assets=[clip]), self.folder, self.folder)
        encoded = bytearray()
        for i in range(clip["frames"]):
            payload = (self.folder / f"media/roll/{i}.js").read_text(encoding="ascii")
            encoded.extend(b64decode(payload.split("base64,")[1].split('"')[0], validate=True))
        pixels = subprocess.check_output(["ffmpeg", "-v", "error", "-f", "image2pipe", "-c:v", "png",
                                          "-i", "pipe:0", "-pix_fmt", "gray", "-f", "rawvideo", "pipe:1"],
                                         input=encoded)
        lit = [i + clip["start"] for i, x in enumerate(pixels[::1024]) if x > 128]
        self.assertEqual(lit, [25, 43, 61])
        for frame in lit:
            self.assertGreater(abs(mix[frame * 3200]), .2)

    def test_audio_clock_is_unchanged_and_never_probes(self):
        self.source(audio=200)
        with patch.object(sound, "picture_offset", side_effect=AssertionError):
            for name in ("dry.wav", "test.mov"):
                track = dict(file=name, at=4, frames=64)
                old = sound.compose(self.plan, dict(version=1, tracks=[track]), self.folder)
                track["clock"] = "audio"
                current = sound.compose(self.plan, dict(version=1, tracks=[track]), self.folder)
                self.assertEqual(old, current)
                self.assertNotIn("clock", current[1]["tracks"][0])

    def test_clip_before_audio_is_silent_and_missing_tail_still_fails(self):
        self.source(audio=200)
        mix, mark = self.mix(frames=3)
        self.assertFalse(any(mix))
        self.assertEqual(mark["paddedSamples"], 4800)
        with self.assertRaisesRegex(ValueError, "shorter"):
            self.mix(**{"from": 73, "frames": 33})

    def test_missing_timestamps_attached_cover_and_wrong_clock(self):
        movie = self.folder / "test.mov"
        movie.touch()
        for invalid in (None, True, "video", [], {}):
            with self.subTest(clock=invalid), self.assertRaisesRegex(ValueError, "clock"):
                self.mix(clock=invalid)
        video = dict(codec_type="video", start_pts=0, time_base="1/25")
        audio = dict(codec_type="audio", start_pts=0, time_base="1/48000")
        for bad in ([audio], [video], [audio, dict(video, disposition=dict(attached_pic=1))],
                    [video, dict(audio, start_pts="N/A")], [video, dict(audio, time_base="1/0")],
                    [video, dict(audio, time_base="0/1")]):
            probe = subprocess.CompletedProcess([], 0, json.dumps(dict(streams=bad)).encode())
            with self.subTest(streams=bad), patch.object(sound.subprocess, "run", return_value=probe):
                with self.assertRaises(ValueError):
                    self.mix()

    def test_standalone_movie_restriction_on_probe_and_decode(self):
        self.source()
        with self.assertRaisesRegex(ValueError, "standalone movie"):
            self.mix(file="dry.wav")
        (self.folder / "list.mov").write_text("ffconcat version 1.0\nfile 'test.mov'\n")
        with self.assertRaisesRegex(ValueError, "standalone movie"):
            self.mix(file="list.mov")
        with self.assertRaisesRegex(ValueError, "ffmpeg failed"):
            self.mix(file="list.mov", clock="audio")
        with patch.object(sound, "picture_offset", return_value=Fraction(0)):
            with self.assertRaisesRegex(ValueError, "ffmpeg failed"):
                self.mix(file="list.mov")


if __name__ == "__main__":
    unittest.main()

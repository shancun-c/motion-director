"""Render a kinetic sculpture from a local scene and sibling frame plan."""
import argparse
from array import array
import bisect
import json
import math
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import time
import wave

from review import positive, require, timeline
from space_layout import layout


ASSETS = Path(__file__).resolve().parents[1] / "assets" / "space"
HEADER = 13  # float4 rows in loom.metal, followed by one row per rotor


def number(value, name, low, high):
    require(type(value) in (float, int) and low <= value <= high,
            f"{name} must be a number in [{low}, {high}]")
    return value


def unit(v):
    n = math.hypot(*v)
    require(n > 1e-7 and math.isfinite(n), "Degenerate direction vector")
    return tuple(x / n for x in v)


def cross(a, b):
    return tuple(a[i-2] * b[i-1] - a[i-1] * b[i-2] for i in range(3))


def linear_rgb(value):
    require(isinstance(value, str) and re.fullmatch("#[A-Fa-f0-9]{6}", value),
            "Materials must be #rrggbb strings")
    channels = (int(value[i:i+2], 16) / 255 for i in (1, 3, 5))
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055)**2.4 for x in channels)


class Track:
    """Interpolate frame keys independently with shape-preserving cubic tangents."""

    def __init__(self, keys, name, columns, frames):
        require(isinstance(keys, list) and keys, f"{name} needs at least one key")
        last = -1
        for row in keys:
            require(isinstance(row, list) and len(row) == columns + 1,
                    f"Each {name} key needs a frame and {columns} values")
            require(type(row[0]) is int and last < row[0] < frames,
                    f"{name} frames must increase from 0 to at most {frames-1}")
            for value in row[1:]:
                number(value, name, -10000, 10000)
            last = row[0]
        self.times = [row[0] for row in keys]
        self.values = [row[1:] for row in keys]
        self.slopes = []
        for i in range(len(keys)-1):
            dt = self.times[i+1] - self.times[i]
            self.slopes.append([(b-a)/dt for a, b in zip(self.values[i], self.values[i+1])])

    def at(self, frame):
        if frame <= self.times[0]:
            return self.values[0]
        if frame >= self.times[-1]:
            return self.values[-1]
        i = bisect.bisect_right(self.times, frame) - 1
        dt = self.times[i+1] - self.times[i]
        t = (frame-self.times[i])/dt
        s = t*t*(3-2*t)

        def tangent(index, col):
            if index == 0 or index == len(self.slopes):
                return self.slopes[i][col]
            p, q = self.slopes[index-1][col], self.slopes[index][col]
            return 0 if p*q <= 0 else 2*p*q/(p+q)

        return [
            a + (b-a)*s + dt*t*(1-t)*((1-t)*tangent(i, j) - t*tangent(i+1, j))
            for j, (a, b) in enumerate(zip(self.values[i], self.values[i+1]))
        ]


class Scene:
    """Map any absolute frame to camera, materials and independent 3D transforms."""

    def __init__(self, plan, data):
        self.rate, self.length, _ = timeline(plan)
        self.plan = plan
        require(isinstance(data, dict), "Scene should be a JSON object")
        require(all(16 <= plan[k] <= 8192 and plan[k] % 2 == 0 for k in ("width", "height")),
                "Space needs even plan dimensions between 16 and 8192")
        self.shutter = number(data["shutter"], "shutter", 0, 1)
        self.shutters = data.get("shot_shutters", {})
        require(isinstance(self.shutters, dict), "shot_shutters must be an object")
        self.ids = [shot["id"] for shot in plan["shots"]]
        self.framing = data.get("framing", {name: ["stack", "bead"] for name in self.ids})
        require(isinstance(self.framing, dict) and self.framing,
                "framing must map at least one shot id to a list of subjects")
        for name, subjects in self.framing.items():
            require(name in self.ids, f"No shot named {name}")
            require(isinstance(subjects, list) and subjects
                    and all(s in ("bead", "stack") for s in subjects)
                    and len(set(subjects)) == len(subjects),
                    f"Use bead, stack or both once in framing.{name}")
        for name, value in self.shutters.items():
            require(name in self.ids, f"No shot named {name}")
            number(value, f"shutter for {name}", 0, 1)
        self.cuts = []
        self.cameras = []
        first = 0
        for shot in plan["shots"]:
            self.cuts.append(first)
            keys = data["camera"][shot["id"]]
            self.cameras.append(Track(keys, f"camera.{shot['id']}", 10, shot["frames"]))
            for k in keys:
                number(k[7], "vertical field of view", 5, 145)
                number(k[8], "lens radius", 0, 1)
                number(k[9], "focus distance", .001, 1000)
            first += shot["frames"]
        self.cuts.append(first)
        g, light, mats = data["geometry"], data["light"], data["materials"]
        self.count = positive(g["plates"], "plates")
        require(self.count <= 128, "Use at most 128 plates")
        self.profile = g.get("profile", [1] * self.count)
        require(isinstance(self.profile, list) and len(self.profile) == self.count,
                "Geometry profile needs one radius multiplier per plate")
        for value in self.profile:
            number(value, "profile", .05, 1)
        pitches = g["pitch"] if isinstance(g["pitch"], list) else [[0, g["pitch"]]]
        self.pitch = Track(pitches, "pitch", 1, self.length)
        for _, value in pitches:
            number(value, "pitch", .01, 2)
        self.height = number(g["height"], "height", .01, 20)
        self.major = number(g["major"], "major", .01, self.height)
        self.minor = number(g["minor"], "minor", .01, self.major)
        self.aperture = number(g["aperture"], "aperture", .1, .99)
        self.thickness = number(g["thickness"], "thickness", .001,
                                min(v for _, v in pitches)*.99)
        self.radius = number(data["bead"]["radius"], "radius", .001, 2)
        self.bead = Track(data["bead"]["keys"], "bead", 3, self.length)
        rotor = data["rotor"]
        self.start = number(rotor["start"], "start", -10000, self.length)
        self.delay = number(rotor["delay"], "delay", 0, 10000)
        self.rise = number(rotor["rise"], "rise", 0, 10000)
        self.initial = number(rotor["initial"], "initial", -10000, 10000)
        self.rotation = Track(rotor["keys"], "rotor", 6, self.length)
        for row in rotor["keys"]:
            number(row[-1], "bead tracking", 0, 1)
        require(isinstance(light["sun"], list) and len(light["sun"]) == 3,
                "Supply a sun direction [x,y,z]")
        sun = unit([number(x, "sun", -100, 100) for x in light["sun"]])
        require(sun[1] > 0, "Sun must be above the ground plane")
        self.constants = (
            *sun, number(light["radius"], "sun radius", 0, .2),
            *linear_rgb(mats["ceramic"]), number(light["power"], "sun power", 0, 20),
            *linear_rgb(mats["brass"]), number(light["fill"], "fill", 0, 5),
            *linear_rgb(mats["bead"]), self.radius,
            *linear_rgb(mats["plaster"]), number(light["exposure"], "exposure", .01, 10),
            self.major, self.minor, self.aperture, self.thickness/2,
        )
        self.glaze = (*linear_rgb(mats["glaze"]), number(light.get("falloff", 0), "falloff", 0, 1))

    def packet(self, frame, offset=0):
        """Clip the shutter at cuts so separate camera setups never mix."""
        require(0 <= frame < self.length, f"Frame outside [0,{self.length-1}]")
        index = bisect.bisect_right(self.cuts, frame)-1
        first, end = self.cuts[index:index+2]
        shutter = self.shutters.get(self.ids[index], self.shutter)
        t = max(first, min(end-1, frame+shutter*offset))
        key = self.cameras[index].at(t-first)
        eye = key[:3]
        front = unit([a-b for a, b in zip(key[3:6], eye)])
        roll = math.radians(key[9])
        right = unit(cross(front, (0, 1, 0)))
        up = cross(right, front)
        right = tuple(x*math.cos(roll) + y*math.sin(roll) for x, y in zip(right, up))
        up = cross(right, front)
        bead = self.bead.at(t)
        require(eye[1] > key[7], f"Lens below the studio floor at {t:.3f}")
        require(bead[1] >= self.radius, f"Bead intersects the studio floor at {t:.3f}")
        require(math.dist(eye, bead) > self.radius + key[7], f"Lens touches bead at {t:.3f}")
        pitch = self.pitch.at(t)[0]
        packet = array("f", (
            *eye, key[7], *front, key[8],
            *right, math.tan(math.radians(key[6]*.5)), *up, 0,
            *self.constants, self.count, pitch, self.height, .5*pitch*(self.count-1),
            *self.glaze, *bead, 0,
        ))
        spin, twist, amplitude, cycles, phase, follow = self.rotation.at(t)
        span = pitch * max(self.count-1, 1)
        anchor = follow * min(1, max(0, .5+bead[0]/span))
        for i, scale in enumerate(self.profile):
            u = i / max(self.count-1, 1)
            elapsed = t - self.start - u*self.delay
            r = min(1, max(0, elapsed/self.rise)) if self.rise else int(elapsed >= 0)
            r = r*r*r*(10 + r*(6*r-15))
            wave = math.sin(math.tau*(u-anchor)*cycles + math.radians(phase))
            degrees = spin + twist*(u-anchor) + amplitude*wave
            angle = math.radians(self.initial + (degrees - self.initial)*r)
            x = (i-.5*(self.count-1))*pitch
            cs, sn = math.cos(angle), math.sin(angle)
            # Test a conservative sphere around the lens, including its aperture.
            # A cap tangent is valid. Use the cross section that reaches this slab.
            for pos, radius, label in ((eye, key[7], "Camera"), (bead, self.radius, "Bead")):
                gap = abs(pos[0]-x) - self.thickness/2
                if gap >= radius - 1e-9:
                    continue
                y, z = pos[1]-self.height, pos[2]
                section = math.sqrt(max(0, radius**2 - max(0, gap)**2))
                if math.hypot(y, z) > self.major*scale + section:
                    continue
                rho = math.hypot((cs*y+sn*z)/self.major, (cs*z-sn*y)/self.minor)/scale
                padding = section / (self.minor*scale)
                require(rho + padding < self.aperture or rho - padding > 1,
                        f"{label} clearance uncertain at frame {t:.3f}, plate {i}")
            packet.extend((x, cs, sn, scale))
        return packet


def build(temp, backend):
    compiler = shutil.which("clang++")
    require(compiler, "Install clang++ (Apple command line tools on macOS)")
    binary = temp / "space"
    args = [compiler, "-std=c++17", "-O3"]
    if backend == "metal":
        require(sys.platform == "darwin", "Metal requires macOS")
        args.extend(["-DMD_METAL", "-fobjc-arc", "-framework", "Foundation", "-framework", "Metal"])
    else:
        args.extend(["-x", "c++", "-pthread"])
    env = dict(os.environ, TMPDIR=str(temp), CLANG_MODULE_CACHE_PATH=str(temp/"modules"))
    subprocess.run([*args, str(ASSETS/"host.mm"), "-o", str(binary)], check=True, env=env)
    return binary


def study(directory, portrait=False):
    """Create an independent, local scene without installing or running a compiler."""
    require(not directory.exists(), "Choose a new study directory to preserve existing edits")
    plan = json.loads((ASSETS/"study/plan.json").read_text(encoding="utf-8"))
    data = json.loads((ASSETS/"study/scene.json").read_text(encoding="utf-8"))
    if portrait:
        plan["width"], plan["height"] = plan["height"], plan["width"]
        data["camera"] = json.loads((ASSETS/"portrait-camera.json").read_text(encoding="utf-8"))
    Scene(plan, data)
    directory.mkdir(parents=True)
    for name, item in (("plan.json", plan), ("scene.json", data)):
        text = json.dumps(item, indent=2, ensure_ascii=False)
        if name == "scene.json":
            # Keep numeric keyframes on one line each for editing.
            text = re.sub(r"\[[\s,0-9.\-]+\]", lambda m: json.dumps(json.loads(m[0])), text)
        with (directory/name).open("x", encoding="utf-8") as output:
            output.write(text + "\n")
    print(directory/"scene.json")


def render(scene, args):
    dest = args.out.absolute()
    require(not dest.exists(), "Output already exists. Keep previous cuts in separate files.")
    still = args.frame is not None
    require(dest.suffix.lower() == (".png" if still else ".mp4"),
            "Use .png for a single frame and .mp4 for a movie")
    require(not (still and args.audio), "A single frame cannot carry an audio track")
    start, stop = (args.frame, args.frame+1) if still else (0, scene.length)
    if args.shot is not None:
        require(args.shot in scene.ids, f"No shot named {args.shot}")
        index = scene.ids.index(args.shot)
        start, stop = scene.cuts[index:index+2]
    require(0 <= start < stop <= scene.length, "Requested frame is outside plan")
    samples = number(args.samples, "samples", 1, 128)
    width = scene.plan["width"] if args.width is None else args.width
    height = scene.plan["height"]
    if args.width is not None:
        height = round(width*height/scene.plan["width"]/2)*2
    require(width % 2 == 0 and height % 2 == 0 and 16 <= width <= 8192 and 16 <= height <= 8192,
            "Use even dimensions between 16 and 8192")
    if args.audio:
        require(scene.plan["audio"] != "none", "The plan forbids audio")
        with wave.open(str(args.audio), "rb") as sound:
            samples_per_frame = sound.getframerate()/scene.rate
            expected = scene.length*samples_per_frame
            frames = sound.getnframes()
            require(frames and abs(frames - expected) <= 1, "WAV duration must match the plan")
            # A short file can still advertise the requested length in its header.
            sound.setpos(frames-1)
            require(len(sound.readframes(1)) == sound.getnchannels()*sound.getsampwidth(),
                    "Truncated WAV data")
    elif not still and scene.plan["audio"] == "required":
        print("Silent intermediate. Add --audio with the planned WAV for delivery.", file=sys.stderr)
    require(shutil.which("ffmpeg"), "ffmpeg missing from PATH")
    backend = args.backend
    if backend == "auto":
        backend = "metal" if sys.platform == "darwin" and platform.machine() == "arm64" else "cpu"
    dest.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(prefix=".space-", dir=dest.parent) as scratch:
        temp = Path(scratch)
        path = temp/dest.name
        data = temp/"frames.bin"
        with data.open("wb") as f:
            for frame in range(start, stop):
                for i in range(samples):
                    scene.packet(frame, (i+.5)/samples-.5).tofile(f)
        binary = build(temp, backend)
        host = [str(binary), str(ASSETS/"loom.metal"), str(data), str(width), str(height),
                str(samples), str(HEADER+scene.count), str(stop-start)]
        encode = ["ffmpeg", "-v", "error", "-nostdin", "-xerror", "-f", "rawvideo",
                  "-pixel_format", "rgba", "-video_size", f"{width}x{height}",
                  "-framerate", str(scene.rate), "-i", "pipe:0"]
        if args.audio:
            encode.extend(["-i", str(args.audio.absolute()), "-map", "0:v", "-map", "1:a",
                           "-c:a", "aac", "-b:a", "256k"])
            if args.shot is not None:
                a, b = round(start*samples_per_frame), round(stop*samples_per_frame)
                encode.extend(["-af", f"atrim=start_sample={a}:end_sample={b},asetpts=PTS-STARTPTS"])
        if still:
            encode.extend(["-frames:v", "1", "-pix_fmt", "rgb24", "-update", "1"])
        else:
            # Set frame properties after RGB conversion. Some encoders inherit
            # unknown primaries and transfer from rawvideo despite stream options.
            convert = ("scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,"
                       "setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709")
            encode.extend(["-vf", convert,
                           "-c:v", "libx264", "-crf", "15", "-preset", "medium",
                           "-colorspace", "bt709", "-color_trc", "bt709",
                           "-color_primaries", "bt709", "-movflags", "+faststart"])
        print(f"{backend} {width}×{height} · {samples} samples · {stop-start} frames", flush=True)
        before = time.monotonic()
        with subprocess.Popen(host, stdout=subprocess.PIPE) as producer:
            try:
                result = subprocess.run([*encode, str(path)], stdin=producer.stdout)
            finally:
                producer.stdout.close()
            require(producer.wait() == 0, "3D renderer failed. See native diagnostic above.")
            result.check_returncode()
        require(path.is_file() and path.stat().st_size, "No output from encoder")
        os.link(path, dest)
        print(f"{dest} ({time.monotonic()-before:.2f}s)")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scene", nargs="?", type=Path)
    parser.add_argument("--init", type=Path, metavar="DIRECTORY", help="Create an editable study")
    parser.add_argument("--portrait", action="store_true", help="Use the study's vertical camera")
    result = parser.add_mutually_exclusive_group()
    result.add_argument("--out", type=Path, help="Fresh MP4, or PNG with --frame")
    result.add_argument("--layout", type=Path, help="Export frame-centre bounds for review.py")
    segment = parser.add_mutually_exclusive_group()
    segment.add_argument("--frame", type=int, help="Single zero-based frame number")
    segment.add_argument("--shot", help="Render just one shot by plan id, retaining absolute timing")
    parser.add_argument("--width", type=int, help="Override width, retaining aspect")
    parser.add_argument("--samples", type=int, default=16, help="Samples per pixel, 1–128")
    parser.add_argument("--backend", choices=["auto", "metal", "cpu"], default="auto")
    parser.add_argument("--audio", type=Path, help="Optional full-length PCM WAV")
    args = parser.parse_args()
    try:
        if args.init:
            require(not any((args.scene, args.out, args.layout, args.shot is not None, args.frame is not None,
                             args.width is not None, args.audio)),
                    "Use --init DIRECTORY [--portrait] separately from rendering")
            study(args.init, args.portrait)
            return 0
        require(args.scene, "Provide a scene.json or use --init DIRECTORY")
        require(not args.portrait, "Use --portrait with --init. Recompose existing shots in the scene.")
        plan = json.loads(args.scene.with_name("plan.json").read_text(encoding="utf-8"))
        scene = Scene(plan, json.loads(args.scene.read_text(encoding="utf-8")))
        if args.out:
            render(scene, args)
        else:
            require(args.frame is None and args.shot is None and args.audio is None and args.width is None,
                    "Supply --out when rendering")
            if args.layout:
                require(args.layout.suffix.lower() == ".json", "Use a new .json file for --layout")
                report = layout(scene)
                args.layout.parent.mkdir(exist_ok=True, parents=True)
                with args.layout.open("x", encoding="utf-8") as output:
                    json.dump(report, output, ensure_ascii=False, allow_nan=False)
                    output.write("\n")
                print(f"Saved projections for {len(report['frames'])}/{scene.length} frames.")
            else:
                for frame in range(scene.length):
                    scene.packet(frame)
            print(f"Checked {scene.length} frame centres. Rendering and editorial review pending.")
    except (KeyError, OSError, TypeError, OverflowError, ValueError, ZeroDivisionError,
            subprocess.CalledProcessError, wave.Error, EOFError) as exc:
        print(f"Space failed: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())

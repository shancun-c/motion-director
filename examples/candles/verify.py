"""Film-specific independent checks against decoded HD pixels, using only Python's standard library."""
import argparse
from array import array
import math
import sys
import hashlib
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent
W, H = 1920, 1080
BLACK = bytes(int(i >= 120) for i in range(256))
BRIGHT = bytes(int(i >= 145) for i in range(256))


def series(file):
    # Parse data as JSON. No project JS, Studio runtime, or render metadata enters the calculations.
    text = file.read_text(encoding="utf-8").split("globalThis.CANDLE_PATHS =", 1)[1]
    raw = json.loads(text.strip().removesuffix(";"))
    for side in ("A", "B"):
        a = raw[side]
        if len(a) != 277 or any(type(n) is not int or n < 880 or n > 1120 for n in a):
            raise ValueError("Expected 277 integer prices in tenths within the fixed scale")
        if (a[0], max(a), min(a), a[-1]) != (1000, 1100, 900, 1040):
            raise ValueError("The two examples must share the four stated prices")
        order = (80+a.index(max(a)), 80+a.index(min(a)))
        if order != ((160, 276) if side == "A" else (276, 160)) or a[136] != 1000:
            raise ValueError("Unexpected order of extrema or value at f216")
    return raw


def ohlc(ticks):
    return dict(open=ticks[0], high=max(ticks), low=min(ticks), close=ticks[-1])


def cost(a, b):
    return (a ^ b).bit_count() / max(1, (a | b).bit_count())


class Proof:
    def __init__(self, glyphs, layout=None):
        self.layout = layout
        self.failures = []
        self.stats = dict(frames=0, quotes=0, cells=0, sourceLabels=0, candles=0, flat=0,
                          heads=0, historicalPoints=0, futureLocations=0, worstEdgeErrorPx=0,
                          worstGlyphError=0, smallestGlyphMargin=1, errors=0)
        self.samples = {}
        self.glyphs = glyphs["cells"]
        for cell in self.glyphs:
            cell["masks"] = {
                key: int.from_bytes(bytes(ord(c)-48 for c in mask), "little")
                for key, mask in cell["masks"].items()
            }

    def check(self, condition, what):
        if condition:
            return
        self.stats["errors"] += 1
        if len(self.failures) < 16:
            self.failures.append(dict(frame=self.f, error=what))

    def number(self, right, baseline):
        # Read all five cells, including the point and a possible leading blank.
        out = ""
        for cell in self.glyphs:
            x = right+cell["left"]
            width = cell["right"]-cell["left"]
            start = (baseline+cell["top"])*W+x
            pixels = b"".join(self.g[i:i+width] for i in range(
                start, start + W*(cell["bottom"]-cell["top"]), W))
            mask = int.from_bytes(pixels.translate(BLACK), "little")
            best, runner = sorted((cost(m, mask), d) for d, m in cell["masks"].items())[:2]
            margin = runner[0]-best[0]
            self.stats["cells"] += 1
            self.stats["worstGlyphError"] = max(self.stats["worstGlyphError"], best[0])
            self.stats["smallestGlyphMargin"] = min(self.stats["smallestGlyphMargin"], margin)
            self.check(best[0] <= .18 and margin >= .05, f"Unclear digit at ({x},{baseline})")
            out += best[1]
        return out

    def read(self, key, expected, x, y):
        value = self.number(x, y)
        text = f"{expected//10}.{expected%10}"
        self.stats["quotes"] += 1
        self.check(value == text.rjust(5), f"{key} decoded {value!r}, expected {text}")
        if self.layout is not None:
            self.stats["sourceLabels"] += 1
            self.check(self.labels.get(key) == text, f"{key} source layout differs from expected value")
        return value.strip()

    def edges(self, strip, start, actual, axis):
        on = strip.translate(BRIGHT)
        if b"\1" not in on:
            self.check(False, f"No {axis} at {start}")
            return None
        measured = (start+on.index(1), start+on.rindex(1)+1)
        error = max(abs(i-j) for i, j in zip(measured, actual))
        self.stats["worstEdgeErrorPx"] = max(self.stats["worstEdgeErrorPx"], error)
        self.check(error <= 1.25, f"{axis} measured {measured}, expected {actual}")
        return measured

    def bar(self, prices, cx, detail=False):
        # All bounds are pixel edges. A flat body is a horizontal doji line, including at the open.
        self.stats["candles"] += 1
        unit, half_body, half_wick = (3.1, 92, 6) if detail else (2.2, 53, 4)
        top, bottom = (180, 913) if detail else (280, 815)
        def y(k):
            return 548-unit*(prices[k]-1000)
        u, v = sorted((y("open"), y("close")))
        if u == v:
            self.stats["flat"] += 1
            u -= half_wick
            v += half_wick
        # The candle red channel is bright in every state. The open guide stays below threshold.
        # Sample the left of the candle, opposite the leader lines on the finished close-up.
        def vertical(x):
            return self.rgb[(top*W+x)*3:(bottom*W+x)*3:W*3]
        span = self.edges(vertical(cx-1), top, (min(u, y("high")), max(v, y("low"))), "full height")
        body = self.edges(vertical(cx-27), top, (u, v), "body height")
        def width(a, b, half, label):
            if b-a < 2:
                return
            row = int((a+b)/2)*W
            lo = cx-half-7
            self.edges(self.rgb[3*(row+lo):3*(row+cx+half+7):3], lo, (cx-half, cx+half), label)
        width(u, v, half_body, "body width")
        width(y("high"), u, half_wick, "upper wick")
        width(v, y("low"), half_wick, "lower wick")
        return dict(span=span, body=body)

    def line(self, side, dx, raw, k):
        def point(i):
            return 144+dx+2*i, round(548-2.2*(raw[i]-1000))
        def visible(i):
            x, y = point(i)
            j = 3*(W*y+x)
            r, g = self.rgb[j], self.rgb[j+1]
            return (g >= 165 and g-r >= 75) if side == "A" else (r >= 185 and r-g >= 62)
        x, y = point(k)
        j = 3*(W*y+x+3)
        self.check(min(self.rgb[j:j+3]) > 185, f"{side} cursor absent at {(x,y)}")
        self.stats["heads"] += 1
        # Exclude a 20 px cursor radius and a 104 px safety margin for the expanding impact rings.
        for i in range(k-9):
            self.check(visible(i), f"{side} trace missing at sample {i}")
            self.stats["historicalPoints"] += 1
        for i in range(k+52, len(raw)):
            self.check(not visible(i), f"{side} future point {i} already lit")
            self.stats["futureLocations"] += 1

    def frame(self, f, rgb, raw):
        self.stats["frames"] += 1
        self.f, self.rgb = f, rgb
        if self.layout is not None:
            self.labels = {b["id"]: b["text"] for b in self.layout[f]["boxes"]}
            self.check(self.labels.get("simulation") == "教学模拟", "Simulation marker missing")
        if not (80 <= f < 396 or 474 <= f < 570):
            return
        self.g = rgb[1::3]
        sample = {}
        if f < 396:
            k = min(f-80, 276)
            for side, dx in (("A", 0), ("B", 936)):
                prices = ohlc(raw[side][:k+1])
                numbers = {key: self.read(side+"-"+key, value, 298+dx+i*192, 956)
                           for i, (key, value) in enumerate(prices.items())}
                sample[side] = {**numbers, **self.bar(prices, 812+dx)}
                self.line(side, dx, raw[side], k)
        else:
            prices = ohlc(raw["A"])
            sample = {key: self.read("final-"+key, value, 1766, 566-(value-1000)*31//10)
                      for key, value in prices.items()}
            sample.update(self.bar(prices, 1280, True))
        if f in (80, 159, 160, 161, 216, 275, 276, 277, 355, 356, 395, 474, 569):
            self.samples[f] = sample


def stereo(movie):
    """Measure the two changing pitch positions in the first decoded audio track."""
    raw = array("h")
    raw.frombytes(subprocess.check_output([
        "ffmpeg", "-v", "error", "-nostdin", "-i", movie, "-map", "0:a:0",
        "-ar", "48000", "-ac", "2", "-f", "s16le", "-"]))
    if sys.byteorder != "little":
        raw.byteswap()
    # Hann-windowed tone measurement from 10 ms to 260 ms after each accent.
    results = []
    for frame, pitch, side in ((160, 659.2551, "left"), (160, 146.8324, "right"),
                               (276, 659.2551, "right"), (276, 146.8324, "left"),
                               (356, 293.6648, "center"), (448, 293.6648, "center")):
        start = 2*(frame*1600+480)
        band = raw[start:start+24000]
        if len(band) != 24000:
            raise ValueError("Short stereo track")
        coeff = []
        for j in range(12000):
            phase = math.tau*pitch*j/48000
            window = .5-.5*math.cos(math.tau*j/11999)
            coeff.append(window*complex(math.cos(phase), math.sin(phase)))
        levels = [abs(sum(x*c for x, c in zip(band[ch::2], coeff)))/32768/3000 for ch in (0, 1)]
        delta = 20*math.log10((levels[0]+1e-9)/(levels[1]+1e-9))
        located = {"left": delta >= 6, "right": delta <= -6, "center": abs(delta) <= 2}[side]
        results.append(dict(frame=frame, hz=pitch, expected=side, leftMinusRightDb=round(delta, 2),
                            matched=located and max(levels) > .01))
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("master", type=Path)
    parser.add_argument("--paths", type=Path, default=ROOT/"paths.js")
    parser.add_argument("--layout", type=Path)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--tools", type=Path, help="Studio tools containing puppeteer-core")
    group.add_argument("--glyphs", type=Path, help="Saved output of digits.cjs")
    args = parser.parse_args()
    raw = series(args.paths)
    glyphs = (json.loads(args.glyphs.read_text()) if args.glyphs else
              json.loads(subprocess.check_output(["node", ROOT/"digits.cjs", args.tools])))
    metadata = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
        "stream=width,height,avg_frame_rate", "-of", "json", args.master]))["streams"][0]
    if (metadata["width"], metadata["height"], metadata["avg_frame_rate"]) != (W, H, "30/1"):
        raise SystemExit("Expected the 1920 × 1080, 30 fps master")
    layout = json.loads(args.layout.read_text())["frames"] if args.layout else None
    if layout is not None and [frame["frame"] for frame in layout] != list(range(570)):
        raise SystemExit("Expected a complete, ordered layout")
    proof = Proof(glyphs, layout)
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-i", args.master, "-map", "0:v:0",
           "-fps_mode", "passthrough", "-pix_fmt", "rgb24", "-f", "rawvideo", "-"]
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as process:
        for f in range(570):
            frame = process.stdout.read(W*H*3)
            if len(frame) != W*H*3:
                raise SystemExit(f"Missing or short decoded frame {f}")
            proof.frame(f, frame, raw)
        if process.stdout.read(1):
            raise SystemExit("Extra decoded frames")
        if process.wait() != 0:
            raise SystemExit("FFmpeg decode failed")
    sound = stereo(args.master)
    for cue in sound:
        proof.f = cue["frame"]
        proof.check(cue["matched"], f"Pitch position {cue['hz']} Hz")
    print(json.dumps(dict(masterSha256=hashlib.sha256(args.master.read_bytes()).hexdigest(),
                          pathsSha256=hashlib.sha256(args.paths.read_bytes()).hexdigest(),
                          fontAdvance=glyphs["advance"], stats=proof.stats, samples=proof.samples,
                          stereo=sound, failures=proof.failures), ensure_ascii=False, indent=2))
    return int(bool(proof.failures))


if __name__ == "__main__":
    raise SystemExit(main())

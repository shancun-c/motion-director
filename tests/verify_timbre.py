"""Check the four recorded notes and trimmed waveform on a decoded Timbre master."""
from argparse import ArgumentParser
from array import array
import json
from math import cos, sin, hypot, sqrt, tau
from pathlib import Path
from statistics import mean
import subprocess
import sys


NOTES = (("D4", 293.665, 150), ("A4", 440, 171), ("E4", 329.628, 195), ("B4", 493.883, 222))
RATE = 48000
STEP = RATE // 30


def decode(path, *args):
    return subprocess.check_output(["ffmpeg", "-v", "error", "-nostdin", "-i", path, *args, "-"])


def note_power(samples, hz):
    # Compare four candidate pitches over the first 100 ms. No score file as input.
    step = tau * hz / RATE
    return hypot(sum(v*cos(step*i) for i, v in enumerate(samples)),
                 sum(v*sin(step*i) for i, v in enumerate(samples))) / len(samples)


def hear(path):
    pcm = array("f", decode(path, "-map", "0:a:0", "-ac", "1", "-ar", str(RATE), "-f", "f32le"))
    if sys.byteorder == "big":
        pcm.byteswap()
    for offset in (0, 390):
        for label, _, frame in NOTES:
            j = (frame+offset)*STEP
            sample = pcm[j:j+STEP*3]
            levels = {name: note_power(sample, freq) for name, freq, _ in NOTES}
            if len(sample) != STEP*3 or max(levels, key=levels.get) != label:
                raise ValueError(f"Check note {label} at {frame+offset}, measured {levels}")
    peaks = [max(map(abs, pcm[i*STEP:(i+1)*STEP])) for i in range(134, 255)]
    loudest = max(peaks)
    if loudest < .01:
        raise ValueError("No take to compare")
    return [sqrt(v/loudest) for v in peaks]


def bars(rgb, width, height, n, device):
    if len(rgb) != width*height*3:
        raise ValueError("Incomplete crop")
    if device:
        unit = .9*width/1104
        left, span, center = width*.05+65*unit, 970*unit, height/2-2*unit
        maximum, floor = 151*unit, 4*unit
    else:
        tall = width < height
        left, center, maximum, floor = (84, 880, 464, 6) if tall else (158, 542, 345, 6)
        span = width-2*left
    result = []
    for i in range(n):
        x = int(left+(i+.5)*span/n)
        column = []
        for y in range(int(center-maximum/2)-4, int(center+maximum/2)+5):
            k = 3*(x+width*y)
            r, g, b = rgb[k:k+3]
            if r > g+45 and g > b+7:
                column.append(y)
        length = column[-1]+1-column[0] if column else 0
        result.append((length-floor)/(maximum-floor))
    return result


def verify(folder):
    movie = folder/"master.mp4"
    info = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,r_frame_rate,nb_frames", "-of", "json", movie]))["streams"][0]
    w, h = info["width"], info["height"]
    if ((w, h) not in ((1920,1080),(1080,1920)) or info["r_frame_rate"] != "30/1" or
            info["nb_frames"] != "780"):
        raise ValueError("Expected a full HD 780-frame export at 30 fps")

    wave = hear(movie)
    # The exact mouth of each match cut, plus the editor on either side of Trim.
    frames = (254, 255, 290, 480, 655, 656)
    select = "+".join(f"eq(n,{i})" for i in frames)
    raw = decode(movie, "-map", "0:v:0", "-vf", f"select='{select}'", "-fps_mode", "passthrough",
                 "-pix_fmt", "rgb24", "-f", "rawvideo")
    print(f"{w}×{h} D4 A4 E4 B4 at 150 171 195 222 and +390")
    for j, frame in enumerate(frames):
        recorded = frame < 420
        part = wave if recorded else wave[14:114]
        size = 3*w*h
        actual = bars(raw[j*size:(j+1)*size], w, h, len(part), frame not in (290, 480))
        # The grips intentionally cover a few samples at the edges of the selection.
        margin = 4 if frame == 290 else 0
        errors = [abs(u-v) for u,v in zip(actual,part)][margin:len(part)-margin]
        origin = 134 if recorded else 148
        attacks = [i+origin for i in range(margin+1,len(part)-margin) if actual[i]-actual[i-1] > .37]
        # Allow resampling, AAC and edge quantization. One missing note is always an error.
        if attacks != [f for _, _, f in NOTES] or mean(errors) > .025 or max(errors) > .08:
            raise ValueError(f"Check waveform at {frame}, attacks {attacks}, max error {max(errors):.3f}")
        print(f"  {frame} · {len(errors)} strokes · mean {mean(errors):.4f} · max {max(errors):.4f}")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("renders", type=Path, nargs="+")
    for directory in parser.parse_args().renders:
        verify(directory)

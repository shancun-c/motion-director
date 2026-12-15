"""Count solid units on the decoded percentage film, independently of its drawing code."""
from argparse import ArgumentParser
import json
from pathlib import Path
import re
import subprocess

# At 200 px the stroke of an empty cell covers at most two rows. Count vertical
# spans of at least nine pixels through the middle of each of the ten columns.
# A moving tile starts contributing at around half scale.
SOLID = re.compile(rb"[\x00-\x81]{9,}")
SIZE = 200
START, END = 105, 720


def counts(pixels):
    if len(pixels) != SIZE*SIZE*3:
        raise ValueError("Incomplete chart crop")
    base, loss, gain = 0, 0, 0
    for x in range(10,SIZE,20):
        strip = pixels[3*x+1::SIZE*3]
        for run in SOLID.finditer(strip):
            row = (run.start()+run.end())//2
            i = 3*(row*SIZE+x)
            r, g, b = pixels[i:i+3]
            if r > g+50:
                gain += 1
            elif g > 68 and g > r+30:
                loss += 1
            else:
                base += 1
    return base, loss, gain


def check(totals):
    begin, low, trial, restored = (80,20,0), (80,0,0), (80,0,16), (80,0,20)
    for start,end,expected in ((105,136,begin), (195,286,low), (345,406,trial),
                               (435,586,low), (645,720,restored)):
        for f in range(start,end):
            if totals[f] != expected:
                raise ValueError(f"Frame {f} expected base, loss, gain {expected}, got {totals[f]}")
    for start,end,direction in ((135,195,-1),(285,345,1),(405,435,-1),(585,645,1)):
        for f in range(start+1,end+1):
            base, loss, gain = totals[f]
            if base != 80 or (gain if end == 195 else loss) != 0:
                raise ValueError(f"Frame {f} unexpectedly changed the base or color")
            if (sum(totals[f])-sum(totals[f-1]))*direction < 0:
                raise ValueError(f"Frame {f} reversed the cell count unexpectedly")


def verify(out):
    layout = json.loads((out/"layout.json").read_text(encoding="utf-8"))
    w, h = layout["width"], layout["height"]
    if (w,h) not in ((1920,1080),(1080,1920)):
        raise ValueError("This check expects a full HD export")
    # Fixed by the storyboard. Do not ask scene.js for the expected positions or values.
    rect = "660:660:1024:256" if w>h else "748:748:86:988"
    filters = f"trim=start_frame={START},setpts=PTS-STARTPTS,crop={rect},scale={SIZE}:{SIZE}:flags=area"
    data = subprocess.check_output(["ffmpeg","-v","error","-i",str(out/"master.mp4"),
                                    "-vf",filters,"-fps_mode","passthrough","-f","rawvideo","-pix_fmt","rgb24","-"])
    stride = SIZE*SIZE*3
    if len(data) != (END-START)*stride:
        raise ValueError("Unexpected chart duration")
    totals = {START+i:counts(data[offset:offset+stride])
              for i,offset in enumerate(range(0,len(data),stride))}
    check(totals)
    print(f"{w}x{h} · {len(totals)} chart frames · settled counts",
          [sum(totals[f]) for f in (135,195,345,435,645)], "· four monotonic changes")
    return totals


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("renders", type=Path, nargs="+")
    for root in parser.parse_args().renders:
        verify(root)

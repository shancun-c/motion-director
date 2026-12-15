"""Compare decoded motion to original plates, independent of Studio, for this 30 fps edit."""
from argparse import ArgumentParser
import json
from pathlib import Path

import cv2
import numpy as np

# Approved cut points, picture in-points and dissolve lengths, independent of plan.json.
CUTS = [
    (0, "red", 0, 0), (45, "stamp", 36, 0), (99, "lake", 90, 0),
    (219, "train", 302, 0), (252, "room", 335, 0), (309, "lights", 492, 10),
    (344, "rings", 385, 9), (414, "bars", 555, 5), (465, "return", 612, 0),
    (508, "device", 0, 0), (558, "claim", 0, 6)]


def lens(keys, frames):
    """Vector form of a monotone cubic with rest at the ends."""
    points = np.array(keys or [[0, .5, .5, 1]], np.float64)
    x, y = points[:, 0], points[:, 1:]
    values = np.tile(y[-1], (frames, 1))
    speeds = np.zeros_like(y)
    widths = np.diff(x)
    slopes = np.diff(y, axis=0) / widths[:, None]
    for i in range(1, len(x)-1):
        a, b = widths[i-1:i+1]
        for j, (l, r) in enumerate(zip(slopes[i-1], slopes[i])):
            if l*r > 0:
                speeds[i, j] = 3*(a+b)*l*r/((a+2*b)*r + (b+2*a)*l)
    for k, width in enumerate(widths):
        times = np.arange(int(x[k]), min(frames, int(x[k+1])))
        t = ((times-x[k])/width)[:, None]
        # The corresponding cubic Bezier control points.
        p, q = y[k], y[k+1]
        a, b = p+speeds[k]*width/3, q-speeds[k+1]*width/3
        values[times] = ((1-t)**3*p + 3*t*(1-t)**2*a + 3*t*t*(1-t)*b + t**3*q)
    return values


def read(video, name, frame):
    ok, img = video.read()
    if not ok:
        raise ValueError(f"Missing frame {frame} in {name}")
    return img


def projected(image, camera, size):
    w, h = size
    ih, iw = image.shape[:2]
    u, v, z = camera
    scale = max(w/iw, h/ih) * z
    dx, dy = w/scale, h/scale
    left = max(0, min(iw-dx, u*iw-dx/2))
    top = max(0, min(ih-dy, v*ih-dy/2))
    crop = image[round(top):round(top+dy), round(left):round(left+dx)]
    return cv2.resize(crop, size, interpolation=cv2.INTER_AREA).astype(np.float32)


def reference(folder, tall, size):
    edits = json.loads((Path(__file__).parent/"edit.json").read_text(encoding="utf-8"))
    spec = {shot["id"]:shot for shot in edits["shots"]}
    frames = []
    for i, (start, name, first, n) in enumerate(CUTS):
        if name == "claim":
            layer = [np.array([233,236,236], np.float32)] * n
        else:
            to, _, _, handle = CUTS[i+1]
            shot = spec[name]
            clip = shot["picture"]
            key = clip.get("portrait",clip) if tall else clip
            path = folder/key["file"]
            video = cv2.VideoCapture(str(path))
            try:
                if first:
                    video.set(cv2.CAP_PROP_POS_FRAMES, first)
                keys = (tall and shot.get("portraitLens")) or shot.get("lens")
                poses = lens(keys, to-start+handle)
                layer = [projected(read(video,path.name,first+j), p, size) for j,p in enumerate(poses)]
            finally:
                video.release()
        if len(frames) != start+n:
            raise ValueError("Handle count differs from approved edit")
        for j, frame in enumerate(layer):
            if j<n:
                incoming = (j+1)/(n+1)
                frames[start+j] = incoming*frame + (1-incoming)*frames[start+j]
            else:
                frames.append(frame)
    return np.array(frames, dtype=np.float32)


def compare(actual, expected):
    if actual.shape != expected.shape:
        raise ValueError("Missing frames before the title")
    error = np.mean(np.abs(actual - expected), axis=(1,2,3))
    blends = [k+j for k,_,_,n in CUTS for j in range(n)]
    if np.max(error) > 10:
        raise ValueError(f"Wrong plate or framing near F{int(np.argmax(error))}. Mean channel error {error.max():.2f}")
    return dict(frames=len(error), mean=round(float(np.mean(error)),3),
                worstFrame=int(np.argmax(error)), maximum=round(float(np.max(error)),3),
                blendFrames=len(blends), blendMaximum=round(float(np.max(error[blends])),3))


def verify(folder, movie, tall):
    original = (1080,1920) if tall else (1920,1080)
    size = tuple(x//10 for x in original)
    video = cv2.VideoCapture(str(movie))
    samples = []
    try:
        if abs(video.get(cv2.CAP_PROP_FPS)-30) > .001:
            raise ValueError("Expected 30 fps")
        for i in range(630):
            frame = read(video,movie.name,i)
            if frame.shape[1::-1] != original:
                raise ValueError("Expected full HD in the requested orientation")
            if i<564:
                samples.append(cv2.resize(frame, size, interpolation=cv2.INTER_AREA))
        if video.read()[0]:
            raise ValueError("Unexpected extra picture")
    finally:
        video.release()
    actual = np.array(samples, dtype=np.float32)
    expected = reference(folder, tall, size)
    stats = compare(actual,expected)
    # Wrong frame and missing dissolve controls. Only expected failures count.
    for a, b in [(45,44),(52,50),(221,179),(349,344),(508,499),(559,563)]:
        altered = actual.copy()
        altered[a] = actual[b]
        try:
            compare(altered,expected)
        except ValueError as exc:
            if f"F{a}." in str(exc):
                continue
        raise ValueError(f"Verify the negative control at frame {a}")
    return stats


if __name__ == "__main__":
    p = ArgumentParser(description=__doc__)
    p.add_argument("project", type=Path)
    p.add_argument("wide", type=Path)
    p.add_argument("tall", type=Path)
    args = p.parse_args()
    for shape, file in [("wide",args.wide), ("tall",args.tall)]:
        print(shape, verify(args.project, file, shape=="tall"), flush=True)

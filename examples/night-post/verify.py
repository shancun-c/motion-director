"""Check Night Post cues on the decoded movie, independently of the render log.

Run with the optional Study packages. These are landmarks for this particular
edit and palette. They are not a general detector of objects or musical intent.
"""
import argparse
import json
from pathlib import Path

import cv2
import numpy as np


class Frame:
    def __init__(self, img):
        self.img = img
        self.k = img.shape[1] / 1920

    def patch(self, x, y, w, h):
        k = self.k
        return self.img[round(k*y):round(k*(y+h)), round(k*x):round(k*(x+w))]

    def find(self, area, test):
        x, y, w, h = area
        b, g, r = cv2.split(self.patch(x, y, w, h).astype(np.int16))
        rows, cols = np.nonzero(test(r, g, b))
        return (cols + round(x*self.k)+.5)/self.k, (rows + round(y*self.k)+.5)/self.k

    def edge(self, start, stop, reflected):
        b, g, r = cv2.split(self.patch(0, start, 1920, stop-start).astype(np.int16))
        if reflected:
            red = (r-b > 29) & (r-g > 37) & (r > 82)
            height = 3
        else:
            red = (r-b > 65) & (r-g > 68) & (r > 149)
            height = 9
        columns = np.flatnonzero(red.sum(axis=0) > height*self.k)
        return float((columns[-1]+.5)/self.k) if len(columns) else None


def distances(frame):
    contacts = (128, 154, 179, 202, 225)
    n = next(i for i in range(4) if contacts[i+1] > frame)
    fraction = n + (frame-contacts[n])/(contacts[n+1]-contacts[n])
    # The nose is 106 design units ahead of the axle. Coat paint ends
    # just short of the headlight. Camera travels 1.53 units each frame.
    return 185 + (106 + 1440*fraction)*.239 - (frame-128)*1.53 - 8


def require(ok, text):
    if not ok:
        raise ValueError(text)


def inspect(movie):
    cap = cv2.VideoCapture(str(movie))
    require(cap.isOpened(), "Could not open local movie")
    frames = (set(range(34, 39)) | set(range(128, 210)) | set(range(221, 229)) |
              set(range(343, 348)) | set(range(417, 424)) | set(range(535, 540)) |
              set(range(658, 663)) | set(range(673, 720)))
    stamps, nose, mirror, wheel, beam, lamp, gate, birds = ({}, [], [], {}, {}, {}, {}, [])
    try:
        w, h = (int(cap.get(c)) for c in (cv2.CAP_PROP_FRAME_WIDTH, cv2.CAP_PROP_FRAME_HEIGHT))
        require((w, h) in [(1280, 720), (1920, 1080)], "Use the 720p proof or the 1080p master")
        require(abs(cap.get(cv2.CAP_PROP_FPS) - 30) < .001, "Expected 30 fps")
        for f in range(720):
            require(cap.grab(), f"Movie ended before F{f}")
            if f not in frames:
                continue
            ok, img = cap.retrieve()
            require(ok, f"Cannot decode F{f}")
            a = Frame(img)
            if f < 39 or 658 <= f <= 662:
                region = (390, 362, 330, 279) if f < 39 else (300, 783, 526, 196)
                x, _ = a.find(region, lambda r, g, b: (r-g > 66) & (g < 122) & (r > 149))
                stamps[f] = len(x)/a.k**2 > 1300
            elif 128 <= f < 210:
                edge = a.edge(515, 578, False)
                reflected = a.edge(845, 897, True)
                require(edge is not None and reflected is not None, f"F{f} lost train or reflection")
                nose.append(edge)
                mirror.append(reflected)
            elif 221 <= f < 229:
                plate, _ = a.find((0, 910, 1920, 130), lambda r, g, b: (r-b > 39) & (r-g > 26) & (r > 121))
                hub, _ = a.find((1250, 844, 116, 33), lambda r, g, b: (g > 164) & (b > 198) & (r > 103))
                require(len(plate) > 500 and len(hub) > 50, f"F{f} lost the plate or the axle cap")
                wheel[f] = float(np.median(plate) - np.median(hub))
            elif 343 <= f < 348:
                row = a.patch(0, 510, 1920, 60).astype(np.int16)
                mask = (np.abs(row - [46, 19, 9]) < 13).all(axis=2).mean(axis=0) > .85
                starts = np.flatnonzero(mask & ~np.r_[False, mask[:-1]])
                stops = np.flatnonzero(mask & ~np.r_[mask[1:], False]) + 1
                require(len(starts), f"F{f} cannot locate the girder")
                j = (stops - starts).argmax()
                beam[f] = float((starts[j]+stops[j])*.5/a.k)
            elif 417 <= f < 424:
                # The bright yellow left pane moves in front of blue trees.
                x, _ = a.find((625, 301, 680, 56), lambda r, g, b: (r > 201) & (g > 208) & (b < 180))
                require(len(x) > 250, f"F{f} lost the lantern")
                lamp[f] = float(np.quantile(x, .05) + 40)
            elif 535 <= f < 540:
                # Keep the connected band containing the vanishing point. Detached
                # lamps and the repeating brass rim also satisfy the warm threshold.
                b, g, r = cv2.split(a.patch(0, 394, 1920, 84).astype(np.int16))
                warm = ((r > 186) & (g > 93) & (r-b > 50)).mean(axis=0)
                x = np.flatnonzero(warm > .13) / a.k
                bands = np.split(x, np.flatnonzero(np.diff(x) > 74)+1)
                middle = next((v for v in bands if len(v) and v[0] < 960 < v[-1]), None)
                require(middle is not None, f"F{f} lost the tunnel arch")
                gate[f] = float((middle[-1]-middle[0])/1920)
            elif f >= 673:
                # A narrow moving region within the printed landscape.
                birds.append(cv2.cvtColor(a.patch(1380, 278, 250, 109), cv2.COLOR_BGR2GRAY))
        require(not cap.grab(), "Extra picture after frame 719")
    finally:
        cap.release()
    residual = abs(np.asarray(nose) - [distances(f) for f in range(128, 210)])
    water = abs(np.asarray(mirror) - np.asarray(nose))
    movement = [int((cv2.absdiff(a,b) > 24).sum()) for a,b in zip(birds, birds[1:])]
    details = dict(frames_checked=len(frames), first_strikes=[i for i in stamps if stamps[i] and not stamps.get(i-1)],
                   train_samples=len(nose), nose_max_px=round(float(max(residual)), 2),
                   mirror_max_px=round(float(max(water)), 2), moving_pairs_in_stamp=sum(m > 2 for m in movement))
    for key, values in (("plate_minus_axle", wheel), ("girder", beam), ("lamp", lamp), ("opening", gate)):
        details[key] = {i: round(x, 3) for i, x in values.items()}
    return details


def check(details):
    require(details["first_strikes"] == [36, 660], "Unexpected postmark times")
    require(details["train_samples"] == 82 and details["nose_max_px"] < 9,
            "Engine displacement no longer follows the wheel score")
    require(details["mirror_max_px"] <= 34, "Reflection has drifted away from the train")
    for feature, frame, goal, tolerance in [
        ("plate_minus_axle", 225, 0, 6), ("girder", 345, 960, 14), ("lamp", 420, 960, 22)
    ]:
        group = details[feature]
        require(abs(group[frame]-goal) < tolerance and
                all(group[i] > group[i+1] for i in range(min(group), max(group))),
                f"F{frame} unexpected {feature} position or direction")
    gate = details["opening"]
    require(.45 <= gate[537] <= .50 and all(gate[i+1]-gate[i] > .025 for i in range(535, 539)),
            "The mouth of the tunnel is out of time")
    require(details["moving_pairs_in_stamp"] >= 36, "Check the living picture in the final stamp")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("movie", type=Path)
    args = cli.parse_args()
    try:
        require(args.movie.is_file(), "Supply an existing local file")
        details = inspect(args.movie)
        print(json.dumps(details, indent=2))
        check(details)
    except ValueError as exc:
        cli.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()

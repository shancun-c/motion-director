# Reference motion · 拆解与重演

只分析有权使用的本机片段。先描述要学习的动作、对象、转场或声音关系，记录来源、允许用途和限制。可以只交还分析。需要复用时，用原创画面重演可测的运动。参考只给了一张图时，可以研究色彩、光线、构图和层次，不能从中量出速度和声音落点。

## Choose the observation

Watch the whole action when possible. Pick one question a test can answer. Can a marker turn back without a jump? Does the world shift when the subject stops? Does a hit lead the change? Mark the ID of the object, framing layer and visible interval. Record speculation separately. Check the source's display cadence and the output clock.

Use a standalone movie such as MP4, MOV, MKV or WebM. Flatten a playlist to a single authorized local movie before analysis so its hash identifies the actual source.

A manual pass needs no computer vision installation. Use [review samples](review.md), mark frame numbers, compare positions normalized to the displayed frame and check synchronized audio. For a short local clip with one distinctive colored region, the optional workflow below also measures a trajectory. Use FFmpeg and ffprobe. Use a dedicated Python 3.12 environment for the pinned analysis packages. Studio, the gallery, audio and ordinary review have no dependency on these packages.

```sh
# SKILL is the absolute path to this installed skill. Work in the film workspace.
python3.12 -m venv .vision
.vision/bin/python -m pip install -r "$SKILL/scripts/study-requirements.txt"
.vision/bin/python "$SKILL/scripts/study.py" scan reference.mp4 --out probe \
  --fps 30 --edge 384 --color '#c02721' --tolerance 83
```

- Read `probe/index.html` locally. Select a shot, scrub the ruler and compare the curve with the original video. The optional file picker creates a local browser URL. Scrubbing is approximate in the player. Use frame extraction for a decision at a boundary. The suggested command assumes `SKILL` is set and you are in the directory containing `study.json`.
- `probe/study.json` contains the measured rows, estimates, settings, source hash and limitations. `measurements.js` mirrors this data for the local viewer. Neither includes the source path or its frames. Treat the measurements as project material. Keep them private unless distribution is authorized.
- The first displayed video frame is 0. FFmpeg samples on a uniform `--fps` clock, 30 by default. At 23.976 fps, variable cadence or another selected rate, use normalized frame indices for this workflow. Verify source time stamps separately for a cut to a native master. Split clips longer than five minutes. `--edge` sets the proxy's long side. Use more pixels for small targets.
- Omit `--color` for a general breakdown. Use `--roi X Y W H` in fractions of the displayed width and height to isolate one subject. Start with a small region and expand it to contain the full action. `--no-flow` skips coherent motion estimation. Color tolerance is an 8-bit per-channel allowance. Saturated colors also require channel separation to exclude neutral pixels.

## Read the evidence

| Evidence | Interpretation and limits |
| --- | --- |
| `change`, `histDistance`, `changeCenter` | Mean normalized absolute difference across RGB, distance between coarse color histograms and the intensity-weighted center of change. The white cross marks this change, including changes to lighting. |
| `palette` | The five most populated quantized bins on a sampled grid. Colors are bin means. Fractions describe the sample. These are approximations of encoded colors. |
| `target` | Largest connected color area of at least four proxy pixels. `x,y` measure its center in normalized display coordinates, positive right and down. `d` is an equal-area circle diameter divided by the short edge. A runner-up with at least 60% of its area makes a match ambiguous. Missing, ambiguous and edge-contact frames break the blue path. The algorithm has no persistent object identity. |
| `field` | Estimate of common motion from the previous frame to this one. `dx,dy` are displacements at the image center divided by width and height. `scale` is a ratio. Positive degrees turn clockwise. Inspect feature count and residuals. Empty fields indicate inadequate evidence or disabled flow. |
| `estimates` | Candidate cuts, one-frame excursions, ranges of high change, shot spans and nearest attacks. Offsets are signed in frames relative to shot start. Smooth edits can be missed. Subject motion or a flash can resemble a cut. An onset need not be an intended cue. |
| `unknown` | Actual layers, optical settings, original animation curves, motion under occlusion, intent, authorship and licensing all need independent evidence. |

The [OpenCV tracking interface](https://docs.opencv.org/4.13.0/dc/d6b/group__video__track.html) supplies bidirectional feature flow. A [robust partial affine fit](https://docs.opencv.org/4.13.0/d9/d0c/group__calib3d.html) rejects outliers. The color mask excludes the selected subject from the initial feature search. Compare motion at several depths and at least two stationary landmarks before inferring a camera pan or zoom. A rigid moving foreground can dominate even a high-support fit. To reason about layer order, inspect which edges disappear at intersections and whether they reappear consistently. Preserve ambiguity.

## Rebuild one visible span

```sh
python3 "$SKILL/scripts/study.py" rebuild probe/study.json \
  --start 240 --end 360 --error 0.85 --out take
python3 "$SKILL/scripts/studio.py" render take --tools "$TOOLS" \
  --short-side 720 --out test-cut
.vision/bin/python "$SKILL/scripts/study.py" scan test-cut/master.mp4 \
  --color '#164699' --tolerance 76 --edge 768 --no-flow --out second
python3 "$SKILL/scripts/study.py" compare probe/study.json second/study.json \
  --start 240 --max-px 1 --out check.json
```

This example uses the original Solar Loom film at 30 fps. Substitute the selected continuous range, starting color, output rate and new marker color for your own action. Start is inclusive and end exclusive. The example remake covers 120 frames. A crossing cut, missing sample or ambiguous match stops extraction. Split there, inspect, or narrow the color search. Never bridge an unseen motion and label it as measured.

The editable `motion.js` contains local keys `[frame,x,y,d]`. Reuse them with `shape.follow` and a different callback in `scene.js`. Inside the callback, the drawing origin sits on the path. `pose.d` uses the destination's short side. Set `facing:true` for a path tangent. Rotate independently when size or direction comes from another cue. `fit.json` compares several simple eases on the straight endpoint chord. Reject a poor or ambiguous fit. The actual keys retain turns, pauses and reversals even if the chord is short. Time-aware linear reduction limits combined center and diameter error at the measured samples.

`compare` uses the second scan's full duration, the same fps, and the requested offset into the first scan. The metric is **center error only** in first-proxy pixels. It returns 1 for missing matches or an excessive peak and 2 for invalid input. Verify scale, tangent, silhouette, motion feel and edge safety by eye. A small numeric error cannot validate the original track's identity. Save permission notes, supported sizes, the motion contract and proof beside the new project. Leave the source footage separate.

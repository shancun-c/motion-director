# Frame plan and review

## Technical pass

For a constant-frame-rate short, create `plan.json` from the approved edit before rendering. Keep a separate plan for each layout. The script uses Python 3.10+ and the standard library. Video checks also need FFmpeg and ffprobe on PATH.

```json
{
  "width": 1920, "height": 1080, "fps": 30, "audio": "required",
  "shots": [
    {"id": "points", "frames": 75, "expect": "Seven raw samples on a fixed axis"},
    {"id": "mean", "frames": 120, "expect": "Mean begins at sample three"},
    {"id": "hold", "frames": 105, "expect": "Readable takeaway, chord resolves at 210"}
  ]
}
```

Use an integer fps or a string such as `"30000/1001"`. Shot IDs are unique. Frame counts are positive integers in sequence order. The sum defines the master length. Audio policies are `required` (first track must have a measured peak above −90 dBFS), `none` (zero tracks) or `optional`. Set `SKILL` to the absolute path of this skill directory.

```sh
python3 "$SKILL/scripts/review.py" plan.json
python3 "$SKILL/scripts/review.py" plan.json renders/v1.mp4 --out review/v1
```

Use a fresh report folder. Exit 0 means the requested technical checks passed, 1 means a mismatch and 2 means invalid input or a tool failure. Inspect `report.json`. The checks cover a single video stream, encoded dimensions, rotation, average fps, decoded count, frame timestamps within 0.1 frame of the expected cadence, container length within about a frame and audio policy. Peak detection covers the first audio track only. Check channel routing, sync, sustained level and delivery loudness separately when relevant. Use a suitable external workflow for variable frame rate, large feature films or multi-stream masters.

On technical success the script extracts full-size PNGs from each shot's first, middle and last **visible** frame. It deduplicates short shots and records source timestamps. Add `--step 15` for additional half-second samples at 30 fps. The interval resets at each shot. Preview the count with the plan alone. Split large reviews into sections above 2,000 samples to limit disk and command size. A title may intentionally be invisible at the start of a fade. Inspect its landing and hold. Extract a particular zero-based frame with

```sh
ffmpeg -v error -i renders/v1.mp4 -vf 'select=eq(n\,89)' -frames:v 1 review/v1/detail-89.png
```

## Editorial pass

Open the samples and compare them to approved references. Verify copy, numbers, font fallback, contrast, caption margins, line wrapping and the transition between adjacent shots. Look at the smallest intended display size. Static samples cannot establish motion quality.

Play through at normal speed where possible. Review in two passes, first motion continuity and pacing, then sound, pronunciation, impact timing and quiet tails. Inspect suspect frames at full rate. Repeated pictures can be an intentional hold. Check the shot plan before treating them as dropped motion.

Keep the human or agent verdict separate from the generated report. Record evidence in a short table.

| Time / frame | Expected | Observed | Severity | Change and recheck |
| --- | --- | --- | --- | --- |
| 2.50 s / 75 | Axis stays fixed | Axis jumps left 8 px | Major | Pin chart domain and compare 74–76 |

Block delivery for wrong claims, unusable files, missing required content or unresolved rights. Treat distracting jumps, occlusion or sync errors as major. Label optional polish separately. Report partial review when playback, listening or source verification was unavailable.

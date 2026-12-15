# Direction and reuse

## From premise to shots

Make the action carry the point. For a film about noisy signals, a trace can settle into a readable curve, then become the underline of the conclusion. This gives the audience one object to follow across a cut.

Write the main beats in the project's preferred format. Here is an example for a fictional ten-second explanation at 30 fps. Ranges include the first frame and exclude the end. Put a dissolve inside the timeline once.

| Frames | Action and continuity | Copy and sound | Acceptance |
| --- | --- | --- | --- |
| 0–75 | A marker climbs seven raw samples. Keep the axis fixed. | “Seven observations” from frame 6. Soft ticks on arrival. | All seven points remain countable. |
| 75–195 | Hold raw points. Trace a trailing three-point mean starting at point three. | Introduce “3-point average” as the new line appears. | No line before sample three. Verify values against source. |
| 195–300 | Extend the last segment into a rule under the takeaway. | “Smoother, with a lag.” Resolve chord on 210. Hold last 60 frames. | Labels remain visible at phone size. |

For numeric stories retain source, timestamp, units, rounding and transformation. Mark simulated examples. Interpolate only the reveal when tweened values would misrepresent the observations. Test missing data and negative values. Align narration to the actual voice track before finalizing shot lengths.

## Compare visual directions

Use identical copy and the same narrative beat to judge alternatives. Change the visual logic. A macro lens following a moving pen, a fixed scientific plot and a field of moving particles solve different problems. Describe what each makes easier to understand, the cost in legibility or render time, and the one you recommend. For an approved style, take the essential decisions directly into the shot plan.

## Turn reference footage into a reusable move

1. Find the first change, peak speed, overshoot, rest, sound onset and cut. Record frame indices and reference fps. Distinguish measured timing from an estimate. Compare against normal playback to catch simultaneous motion.
2. Identify which layer owns the movement. Separate the camera, subject and mask. Fit a simple curve to positions at several points and inspect an overlay. Preserve motion intent with original assets and layouts.
3. Store one named move in the project's motion library. Document input units, duration, pivot, start/end states, stacking, safe range, sound offset and license. Keep copy, logos and file paths outside the move.
4. Render a short preview. Seek backwards and directly to the last frame. Try short and long text and another aspect ratio. Promote the move only when it works outside the source shot.

Example component contract for a reveal from below a baseline

- **Inputs** — start frame, span in frames, baseline and line height in scene pixels, foreground color, text.
- **Motion** — for frame `f` use `u = clamp((f - start) / max(1, span - 1), 0, 1)` and vertical offset `lineHeight × (1 - u)³`. For a single-frame move, cut directly to the end state at start.
- **Mask** — clip to the final line box with room for descenders. Keep the neighboring line still. Land the accent on the first fully readable frame.
- **Test** — inspect the frame before entry, midpoint and landing with both “Ag” and “量价关系”. Check the mask at the actual export resolution.

If a reference is inaccessible, state what was observed and work from permitted stills or a description. Do not infer audio or exact easing from one still.

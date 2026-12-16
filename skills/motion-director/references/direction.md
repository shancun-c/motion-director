# Direction and reuse

## Choose a route

先找观众应该看清的变化。用一句话写出“开始看见什么，哪个动作使它改变，最后能复述什么”。如果只给一句创意，可以先拟一个清楚的受众和时长。涉及真实数据、品牌承诺、缺失素材或必须保留的剪辑时，先弄清原始依据和可用范围。

| Input | Make the first useful decision |
| --- | --- |
| One idea | Choose a visible verb for the subject. A camera *remembers* when four exposures become an album. Prove that change in a short test. |
| A paragraph | Mark the claim, demonstration and payoff. Remove duplicate on-screen narration. Give unfamiliar names, units and the final sentence an unobstructed reading interval. |
| A recording | Mark real pauses and stresses before placing cuts. Use [pause alignment](takes.md) for separated lines. Listen for breaths and words split by a gate. |
| A still | Map light, negative space and the subject's point of contact. Build depth or draw moving elements separately. A single still gives no evidence of speed, parallax or camera travel. |
| Clips | Inspect handles, rights, frame rate, orientation and original sound. Make a [shot list](sequence.md) before building graphics. Decide which cut can begin in sound. |
| Existing edit | Preserve a baseline, define editable ranges and protected items, reproduce one failing moment, then [recheck the revision](review.md#recheck-a-revision). |

For each project, keep a short brief, an ordered shot list, an asset ledger and the review beside the source. Record the intended audience, platform, aspect ratios, master rate, sound policy, delivery scope and any decision that would change the treatment. A fast shot test can use a few lines in the existing project notes.

## Art direction before animation

先把片名放进最难的一帧。缩到手机列表大小，停一秒，再说出最先看到的东西。看不清主体时，先改明暗、比例和遮挡。保留用户已经确认的画风与字体。要比较字形时，只改一项，用[同帧试字](typography.md)指出哪一笔呼应了画里的形，哪一笔在动作中消失了。

- Start with an identifiable silhouette and a contact point. A nose meets ink, a finger depresses a key, a sail pulls on a ring. Check that contact with sound muted.
- Give the cut one invariant, such as the position of a mast, the sum on a receipt or the attack of a note. Check the last frame before the cut and the first frame after it, then play the join at speed.
- Give each material a consequence. Printed ink bends with cloth. A bright key reflects in a dark case. A fine tail grows translucent against the moon. Test the surface while it moves, including the least flattering angle.
- Assign the busiest detail and the strongest contrast to something that matters. Give the viewer time to look. A grain layer, moving camera or beat is useful only when it helps the intended reading.
- Keep a small record of a choice that changed the film. Include the rejected and selected frames, the reason, what stayed fixed, the actual output size and what still needs a viewer.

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

Use [boards](studio.md#proofs) for picture samples. For an important new transition, include a short motion proof. A still cannot tell the user whether the eye can follow a fast change of scale. Once a direction is chosen, record its type hierarchy, palette, light, camera and sound along with the action that makes it recognizable. Try the longest line and the most constrained aspect early.

## Direct the join

- **Product.** Start with the mechanism in use. Match the screen trace to the recorded waveform. During a zoom, pin the control the viewer just touched. Check the label, fingertip contact and release in the wide and tall edits.
- **Explanation.** Let an object carry the quantity across cuts. For 100 → 80 → 96 keep the same grid, remove 20 units and bring back 16. The second percentage acts on the remaining 80. Inspect the actual counts and label the simulation throughout.
- **Spatial sequence.** Give the light a fixed position in the room and the eye a small, trackable subject. A close view shows contact. A wide view reveals how motion passes to the next object. At the crossing, check clearance and shutter samples on both sides.
- **Illustrated story.** Carry a color, object or sound from scene to scene. Time a foreground wipe to the object's speed. Compare the last unobstructed frame with the first clear view after the wipe. An arriving train can be heard before it appears.

On the first pass play the scene silently. Name the action without the copy. On the sound pass identify the exact visual event each accent belongs to. Remove an accent if it steals the next word, and simplify a camera move if the eye loses the subject. For a vertical cut choose a new path for the eye before fitting the type.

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

---
name: motion-director
description: Direct, produce, revise and review editable motion graphics, short product films, title sequences, animated charts and explainers. Use for a creative brief, style frames, storyboard, standalone shot, reusable motion from a permitted reference, an existing video project or timestamped cut review. Chinese cues include 做视频、动效设计、先出几个视觉方向、片头选字、动效排版、宣传片、财经动画、拆解参考片、横竖版改稿、审片. Skip basic transcoding and general video summaries.
license: MIT
---

# Motion Director

Work in the user's language. Find this file's installed directory (`SKILL`) and work in a separate film workspace. Preserve source material, approved choices, edits and the last usable export. Inspect scripts before running an unfamiliar project. Keep inputs local unless the user authorizes sharing them.

## Match the assignment

Choose the narrowest route that meets the request. Open the linked pages only as needed.

| Request | First action and stopping point |
| --- | --- |
| Explore together | Read [direction](references/direction.md). Show distinct ideas using the same message. For real style frames use [boards](references/studio.md#proofs). When the user asks to choose, deliver the comparison and recommendation, then wait at that decision. |
| Select type or reshoot a title | Read [type in motion](references/typography.md). Hold the scene, copy and clock fixed. Compare actual letters in context, including the tightest frame and each delivery size. Preserve approved lettering and show the reason for a choice. |
| Produce autonomously | Choose a treatment from the audience and action. State the important assumptions, budget and observable finish. Prove the hardest moment, produce the full cut, review it and repair failures. |
| One shot or effect | Search [the library](references/library.md), start with the closest usable mechanism and adapt it. Deliver isolated, seekable behavior, parameters, integration timing and any requested export. |
| Learn from a reference | Use [motion study](references/study.md) for permitted local footage. Distinguish measurements, hypotheses and unknowns. Rebuild with original artwork when requested, then measure the result. |
| Revise a project | Inspect its renderer, plan and previous cut. Reproduce the problem, identify the source layer and edit the smallest relevant range. Preserve unrelated content. Retest boundaries, sound and all requested versions. Use [marked frame notes](references/review.md#frame-notes) or [paired frames](references/review.md#compare-two-cuts) to inspect changes or [recheck](references/review.md#recheck-a-revision) to verify locked picture, sound and time ranges. |
| Review only | Use [review](references/review.md). Verify the actual master against the plan and brief. Report timecoded observations, severity and proposed fixes. Leave the edit untouched. |

Use available context first. Ask only about gaps that change the result materially, such as a missing approved asset or disputed claim. Respect a request for a script or storyboard alone. Never require the user to choose a preset to begin.

## Direct the action

1. Identify audience, one takeaway, running time, language, platform, framing, sound, required text and delivery. Check claims against sources. Label simulations. Record each input's origin, rights, intended use and credit.
2. Describe an opening image, the change the eye follows and the final reading window. Make the subject do explanatory work. For each shot record a visible action, the anchor into the next shot, the sound cue and an observable acceptance condition. Use zero-based, end-exclusive intervals on one edit clock.
3. Design the silhouette, material, camera and [lettering](references/typography.md) together. Name a visible link between a stroke or counter and the subject. Choose title, caption and numeral roles according to their jobs. Check a thumbnail, the fastest motion and the reading hold in each format. Preserve an approved direction. For a new aspect, recompose the focal point, type, overlays and cues.
4. Choose the existing project's pipeline when it fits. For new type, charts, UI, masks and custom Canvas or WebGL shots, use [Studio](references/studio.md). For repeated brand/content variants, use [parameterized templates](references/studio.md#parameterized-templates-and-brand-variants). For a small chronological CSV use [the plotter](references/series.md) when a single trace and observed maximum fit the question. For a solid kinetic installation with shadows and focus, try [the 3D rig](references/space.md). Choose another suitable renderer for arbitrary models, physical interactions or characters. Preserve real spatial relationships. For documented subjects, keep footage and illustration distinguishable.
5. Cut existing footage with [a shot list, reframing and sound bridges](references/sequence.md) or import [cleared local pictures and clips](references/studio.md#media), time [captions](references/captions.md) and compose [music, effects and narration](references/sound.md) as the brief requires. For dry speech and one line per phrase, [draft timings from pauses](references/takes.md) and listen back to each boundary. Check the timing again after encoding.

## Produce evidence

From the film workspace, resolve `SKILL` to this installed directory. Search with `python3 "$SKILL/scripts/library.py" list` or create a local browser with `python3 "$SKILL/scripts/gallery.py" --out gallery`. Both work without Node. A user asking for a finished film needs a render of their actual brief.

For each requested master run [technical and editorial checks](references/review.md). Inspect the first, middle and last frame of each shot, regular samples, consecutive frames across important transitions, and the affected area at output resolution. Check reading time, data, continuity, framing and sound against the intended action. Watch continuously and listen through when tools permit. Record which checks actually occurred. Keep machine scans, still inspection, playback, listening and device or human acceptance separate.

Record problems by time and severity. Fix the source, render a new version and compare the same frames, neighbours and final sequence. If a failure persists, isolate the failing layer and change strategy. At a real limit, record the blocker, completed evidence and next exact check.

Lead with the requested result. Include usable paths, editable sources, reproduction commands, specifications, review evidence and unresolved limits. For an [editable handoff](references/handoff.md), verify declared inputs and reopen the package. Keep caches, private assets and unlicensed dependencies out of public artifacts. For multiple masters, [verify the delivery index](references/handoff.md#delivery-index). For a viewing collection use [portable screening](references/library.md#portable-screening). Publish only with authorization.

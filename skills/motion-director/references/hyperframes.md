# Local HyperFrames study

Use a fresh scratch folder for the study. Existing projects keep their own dependency versions. Inspect local help before adapting these commands to another release. The study uses HyperFrames 0.10.46, GSAP 3.15.1, Node.js 22.19+ and Python 3.10+. Provide FFmpeg and ffprobe on PATH. The renderer uses Chromium. First use may download a browser. Set `HYPERFRAMES_BROWSER_PATH` to a compatible local executable to reuse it.

Set `SKILL` to the absolute skill folder. Install the two packages only in a workspace where installation is appropriate. The study has no hosted rendering or asset dependency. GSAP is copied from the local installation into the generated project. Retain its license and check redistribution terms for your use.

```sh
export HYPERFRAMES_NO_TELEMETRY=1
npm install --ignore-scripts --save-exact hyperframes@0.10.46 gsap@3.15.1
python3 "$SKILL/scripts/starter.py" study
python3 "$SKILL/scripts/review.py" study/plan.json
./node_modules/.bin/hyperframes lint study
./node_modules/.bin/hyperframes render study --strict --no-best-effort -o study.mp4
python3 "$SKILL/scripts/review.py" study/plan.json study.mp4 --out review/study
```

For the alternate layout use `starter.py vertical --portrait` and substitute `vertical` for `study` in subsequent paths. The generator refuses to overwrite a project. A generated study has a seekable canvas composition, a synthesized score and a three-shot plan. Change the narrative, art direction and audio for the real brief. Keep the plan synchronized with the edit.

## Render invariants

- Keep the root composition ID aligned with the paused timeline key in `window.__timelines`. Calculate motion from absolute time. Render the same frame after scrubbing backwards and forwards. Avoid accumulating per-frame state.
- Update the canvas backing size together with the composition dimensions. Recompute layout from scene geometry. Pin font files for typographically sensitive projects and check the final glyphs.
- Give timed media a unique ID and explicit start, duration and track. Check the final audio instead of relying on a preview. The study generates its own WAV and draws all imagery locally.
- If output is blank, check the timeline key, script loading, stage size and first visible state. If sound disappears, inspect media IDs, paths and track timing. If the browser fails, inspect `hyperframes doctor` and `hyperframes browser path` before changing dependencies. For memory pressure try `--workers 1`.
- For existing projects, consult the [HyperFrames source and docs](https://github.com/heygen-com/hyperframes) for the installed version. Keep untrusted media and projects isolated. Review project scripts before running them.

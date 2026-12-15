# Study 01 · The original HyperFrames project

Use [Studio](studio.md#first-proof) for the current workflow. This page reproduces the six-second v0.1.0 study. 它保留了最初的三镜曲线与原生时间轴，适合核查旧工程。

Use a fresh scratch folder for the study. Existing projects keep their own dependency versions. Inspect local help before adapting these commands to another release. The study uses HyperFrames 0.10.46, GSAP 3.15.1, Node.js 22.19+ and Python 3.10+. Provide FFmpeg and ffprobe on PATH. The renderer uses Chromium. First use may download a browser. Set `HYPERFRAMES_BROWSER_PATH` to a compatible local executable to reuse it.

Set `SKILL` to the absolute skill folder. Set `TOOLS` to your [project toolchain](studio.md#local-renderer). If it is already installed, skip `setup`. The study has no hosted rendering or asset dependency. GSAP is copied from the local installation into the generated project. Retain its license and check redistribution terms for your use.

```sh
export HYPERFRAMES_NO_TELEMETRY=1
export TOOLS="${TOOLS:-$PWD/renderer-tools}"
python3 "$SKILL/scripts/studio.py" setup --tools "$TOOLS"
python3 "$SKILL/scripts/studio.py" doctor --tools "$TOOLS"
python3 "$SKILL/scripts/starter.py" study --gsap "$TOOLS/node_modules/gsap/dist/gsap.min.js"
python3 "$SKILL/scripts/review.py" study/plan.json
node "$TOOLS/node_modules/hyperframes/bin/hyperframes.mjs" lint study
node "$TOOLS/node_modules/hyperframes/bin/hyperframes.mjs" render study --strict --no-best-effort --workers 2 -o study.mp4
python3 "$SKILL/scripts/review.py" study/plan.json study.mp4 --out review/study --step 15 --handles 4 --evidence
```

For the alternate layout use `starter.py vertical --portrait` with the same `--gsap` argument and substitute `vertical` for `study` in subsequent paths. The generator refuses to overwrite a project. A generated study has a seekable canvas composition, a synthesized score and a three-shot plan. Change the narrative, art direction and audio for the real brief. Keep the plan synchronized with the edit.

## Render invariants

- Keep the root composition ID aligned with the paused timeline key in `window.__timelines`. Calculate motion from absolute time. Render the same frame after scrubbing backwards and forwards. Avoid accumulating per-frame state.
- Update the canvas backing size together with the composition dimensions. Recompute layout from scene geometry. Pin font files for typographically sensitive projects and check the final glyphs.
- Give timed media a unique ID and explicit start, duration and track. Check the final audio instead of relying on a preview. The study generates its own WAV and draws all imagery locally.
- If output is blank, check the timeline key, script loading, stage size and first visible state. If sound disappears, inspect media IDs, paths and track timing. If the browser fails, inspect `hyperframes doctor` and `hyperframes browser path` before changing dependencies. For memory pressure try `--workers 1`.
- For existing projects, consult the [HyperFrames source and docs](https://github.com/heygen-com/hyperframes) for the installed version. Keep untrusted media and projects isolated. Review project scripts before running them.

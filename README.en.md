# Motion Director

[中文](README.md) · [Download skill](https://github.com/shancun-c/motion-director/releases/download/v0.1.0/motion-director.zip) · [Landscape](https://github.com/shancun-c/motion-director/releases/download/v0.1.0/landscape.mp4) · [Portrait](https://github.com/shancun-c/motion-director/releases/download/v0.1.0/portrait.mp4)

A Codex skill for directing editable motion graphics. Take a brief through storyboarding, animation, rendering and review, or bring an existing film for a single pass.

[![Motion Director title with a sculptural knot of luminous filaments](docs/study.jpg)](https://github.com/shancun-c/motion-director/releases/tag/v0.1.0)

**Study 01** turns 96 filaments into a knot over six seconds. Three musical phrases mark the changes in geometry. The portrait layout moves the title above the action. The composition and synthesized score are editable.

## Install

Ask Codex to `Use $skill-installer to install skills/motion-director from https://github.com/shancun-c/motion-director`. For a pinned installation on macOS or Linux, run the following commands. They preserve an existing skill directory.

```sh
git clone --depth 1 --branch v0.1.0 https://github.com/shancun-c/motion-director.git
cd motion-director
dest="${CODEX_HOME:-$HOME/.codex}/skills"
mkdir -p "$dest"
test ! -e "$dest/motion-director" && cp -R skills/motion-director "$dest/"
```

Restart Codex and invoke `$motion-director` in your production project. Rendering dependencies are project-local and separate from the skill.

## Try a brief

- **Explore** — “$motion-director Design three opening frames for a recorder app. Turn a waveform into a sentence. Wait for my pick before animating.”
- **Produce** — “$motion-director Use my CSV to explain why a moving average lags. Keep the raw data visible. Deliver a 20-second portrait film at 30 fps with sound, editable source and a review log.”
- **Reuse** — “$motion-director Extract a reusable title reveal from my last film. Test both a short heading and a long one.”
- **Review** — “$motion-director Compare cut.mp4 with plan.json. Flag clipped titles, awkward cuts and mistimed cues by timestamp. Leave the original intact.”

## Run locally

Read [direction and component reuse](skills/motion-director/references/direction.md) for creative work. The [HyperFrames study](skills/motion-director/references/hyperframes.md) walks through a local render using Node.js 22.19+, GSAP, Chromium, Python and FFmpeg.

To inspect a constant-frame-rate short from any renderer, install Python 3.10+, FFmpeg and ffprobe. Follow the [plan format](skills/motion-director/references/review.md) and run from the repository root.

```sh
python3 skills/motion-director/scripts/review.py plan.json cut.mp4 --out review/v1 --step 15
```

The report checks dimensions, frame count, rate, timestamps, duration and audio policy. On success it includes PNGs at shot boundaries and midpoints, plus samples every 15 frames within each shot. Compare the actual frames, play the cut and listen. The script leaves editorial judgment pending.

## Development and license

Run `python3 -m unittest discover -s tests -v` with FFmpeg and ffprobe installed. Please remove client assets and personal data from bug reports.

[MIT](LICENSE) covers the original code and study. External tools, fonts and source assets retain their own terms. This independent project draws on [Dominik Kundel’s production notes](https://x.com/dkundel/status/2131522632688291959) and [slash1sol’s tutorial](https://x.com/slash1sol/status/2132187700958572639).

# Motion Director

**[▶ Watch online](https://shancun-c.github.io/motion-director/?lang=en)** · [中文](README.md) · [First film](#make-a-first-film) · [Example projects](#inside-twelve-productions) · [Motion library](skills/motion-director/references/library.md) · [Changelog](CHANGELOG.md)

A Codex skill for making editable motion graphics from a brief, a script or existing footage. Choose a direction with Codex or delegate the cut, sound, alternate layouts and timecoded review. You can also work on a single shot.

<a href="https://shancun-c.github.io/motion-director/?lang=en"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/premiere.jpg">
  <source type="image/webp" srcset="docs/premiere.webp">
  <img src="docs/premiere.jpg" alt="Three portrait films. Lettering ripples on a sail flag, two fish turn around a brush title and a recorder captures a sound." width="100%">
</picture></a>

Open the screening room above, watch [Homeward in portrait](https://shancun-c.github.io/motion-director/?lang=en#films/homeward/2) or [Signal in landscape](https://shancun-c.github.io/motion-director/?lang=en#films/signal), or [try your own title](https://shancun-c.github.io/motion-director/?lang=en#type/current/tall). Films load on demand. The offline screening ZIP contains the original masters.

[Upwind](examples/upwind/README.md) · [Homeward](examples/homeward/README.md) · [Signal](examples/signal/README.md)　Cut from the three portrait masters. [Still version](docs/premiere.jpg) · [Eight faces on one flag](docs/lettering.jpg) · [Art direction notes in Chinese](docs/art-direction.md)

**[Motion Director v0.2.0](https://github.com/shancun-c/motion-director/releases/tag/v0.2.0)** · 35 motion components, 8 visual directions, 15 included faces and 21 synthesized sounds.

| Goal | Download | After extraction |
| --- | --- | --- |
| Watch first | [Offline screening](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/motion-director-screening.zip) · about 1.05 GB | Open `motion-director-screening/index.html` for 38 films and titles, type comparisons and sound previews. |
| Make a film with Codex | [Skill package](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/motion-director.zip) | Place the `motion-director` folder in your skills directory using the instructions below. |
| Edit examples or contribute | [Complete source](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/motion-director-source.zip) | Start with `motion-director-source/README.en.md`. Includes 12 example projects and the test suite. |

[SHA-256 checksums](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/SHA256SUMS) · [Changes and upgrade notes](CHANGELOG.md) · [Original v0.1.0 study](https://github.com/shancun-c/motion-director/releases/tag/v0.1.0)

## Brief Codex

**Explore together**

> $motion-director Design an opening for the podcast Island Frequencies. Try three compositions with the same title. Show the entrance, turning point and final lockup for each one. Recommend a direction and wait for my pick.

**Choose a face in context**

> $motion-director Keep the two fish and the camera fixed. Compare brush lettering, a Song face and the system default for the title 洄游. Show the frame where the tail comes closest to the letters, then the final portrait composition.

**Deliver a cut**

> $motion-director Make a 20-second film about a fictional pocket recorder. One click should take us on a journey through the sounds it collects. Choose the treatment. Compose landscape and portrait versions separately. Deliver MP4s with sound, editable sources, key frames and a revision log.

**Request a specific pass**

- `$motion-director Plot the simulated temperature readings in readings.csv. Use the original date intervals, label degrees Celsius and leave gaps in the line. Check both movies against the table.`
- `$motion-director Animate two fingers trimming a waveform. Hold the selection for half a second after release. Give me a seekable preview and a reusable move.`
- `$motion-director Measure the subject's path through this cleared reference transition. Rebuild it with original shapes. Separate observations, inferences and unknowns.`
- `$motion-director Reflow the title across two lines in this project. Preserve the edit and sound. Save a new version and compare the picture and audio with the old cut.`
- `$motion-director Review cut.mp4 against plan.json. Return timestamps, impact, evidence and proposed fixes. Leave the original untouched.`

## Make a first film

### Install in Codex

Copy the complete [skills/motion-director](skills/motion-director/SKILL.md) directory from the source tree containing this page to your personal Codex skills directory. For a standalone skill ZIP, use the extracted `motion-director` directory. Restart Codex and invoke `$motion-director` in your film workspace.

On macOS or Linux, run the following from the **source root**. The copy stops if the destination exists. Preserve older versions and local changes when upgrading.

```sh
export SKILL="${CODEX_HOME:-$HOME/.codex}/skills/motion-director"
python3 -c 'import os, shutil
shutil.copytree("skills/motion-director", os.environ["SKILL"],
                ignore=shutil.ignore_patterns("__pycache__", "*.pyc", ".DS_Store"))'
```

For a trial directly from source, substitute `export SKILL="$PWD/skills/motion-director"` for the installation block. In the same shell, switch to an empty film workspace before continuing.

### Preview a title

Start with Python 3.10+ and a local browser. This first run works offline without npm.

```sh
python3 "$SKILL/scripts/gallery.py" --out gallery
python3 "$SKILL/scripts/studio.py" new island --style nocturne \
  --title "Island Frequencies" --subtitle "A field recording"
python3 "$SKILL/scripts/studio.py" preview island --out proof --short-side 540
```

Open `gallery/index.html`. Switch to English, try your title, play a sound, search for “waveform” or copy a component prompt. Open `proof/preview.html` and step through the four-second opening with the arrow keys. Edit `island/scene.js` for the picture, `plan.json` for timing and `score.json` for sound. Preview each revision in a fresh folder.

### See the letters move

Choose **Type** in the gallery. Enter your own title, scrub to a frame and compare pairings. Choose **Split view** and drag across the letters. The system rendering on the left follows your selection on the right through playback and seeking. The PNG contains only the selected design. Adjust each line’s face and tracking independently. Hold Shift for finer steps, click a value to reset it, or toggle system fonts to compare at the same frame. Copy the project command when ready. [Compare system type and the recommended pairings across eight shots.](docs/type-pairs.jpg)

A new title carries its own type, weight, spacing and notices. Eight Chinese subsets and seven Latin faces travel with the skill. Search 1,061 records from [free-font](https://github.com/jaywcjlove/free-font) offline. Other entries can be proofed individually after checking their original terms. Read [Type in motion](skills/motion-director/references/typography.md) to add characters or change one face in an existing film.

### Render and check the result

Install Node.js 22.19+, npm, Chrome or Chromium, FFmpeg and ffprobe. The setup step downloads locked dependencies into a new project directory. For later renders reuse `TOOLS` and start with `doctor`. See [Studio](skills/motion-director/references/studio.md#local-renderer) for versions and browser paths.

```sh
export TOOLS="$PWD/renderer-tools"
python3 "$SKILL/scripts/studio.py" setup --tools "$TOOLS"
python3 "$SKILL/scripts/studio.py" doctor --tools "$TOOLS"
python3 "$SKILL/scripts/studio.py" render island --tools "$TOOLS" --out wide
python3 "$SKILL/scripts/studio.py" render island --tools "$TOOLS" --portrait --out tall
python3 "$SKILL/scripts/handoff.py" pack island --render wide --out island-wide.zip
python3 "$SKILL/scripts/handoff.py" check island-wide.zip
```

1. Play `wide/master.mp4` and `tall/master.mp4`. Check the title, subject, margins and sound separately. The eight built-in titles have two layouts. Design the second layout yourself in custom scenes.
2. Open each `review/index.html`. Inspect shot entrances, middles, endings and consecutive frames across edits. Listen through and record decisions in `review/notes.md`. The technical report leaves `editorial_review` pending.
3. Extract `island-wide.zip` and check `source/` and `preview/preview.html`. This example packages the wide cut. Use `--portrait --render tall` and a new filename for the other one. Read the [handoff guide](skills/motion-director/references/handoff.md) before including media.

## Inside twelve productions

Each example contains an edit plan, editable picture and sound design, rebuild instructions and findings from the actual cut. The projects that use other films explain the build order.

| Project | Length and layout | A shot to study |
| --- | --- | --- |
| [Upwind](examples/upwind/README.md) | 15 s · both | Print a name on moving cloth. Match a small sail emblem to a boat at sea. |
| [Homeward](examples/homeward/README.md) | 16 s · both | Follow a drop of ink into moonlight. Let two fish circle a hand-drawn title and a seal. |
| [Timbre 01 · Signal](examples/signal/README.md) | 18 s · both | Four notes form a waveform on the device. Trim the selection and hear the melody return. |
| [Timbre 01](examples/timbre/README.md) | 26 s · both | Move from a WebGL pocket recorder through a button press into waveform editing. |
| [Island Tides](examples/plotter/README.md) | 18 s · both | Drive a pen, counter and score with two CSV columns. Keep the time intervals and skip missing observations. Simulated data. |
| [A Different Base](examples/basis/README.md) | 24 s · both | Explain 100 → 80 → 96 with discrete units and verify each base. Simulated data. |
| [Solar Loom](examples/sculpture/README.md) | 20 s · wide | Track a lacquer bead through forty cobalt rings with changing light and focus. |
| [Night Post](examples/night-post/README.md) | 24 s · wide | Let a passing girder carry the camera into the carriage. Tie the reflections and rhythm to the train. |
| [Take the Journey Home](examples/souvenir/README.md) | 21 s · both | Match a record button to a postmark. Recut three films with new pickups and sound bridges. |
| [Which Came First?](examples/candles/README.md) | 19 s · wide | Draw two different paths to the same candlestick. Verify the running extrema. Simulated data. |
| [Sprout Journal](examples/yali/README.md) | 9.6 s · tall | Open four exposures into an album and explain the feature with the sound off. |
| [Field Notes](examples/field-notes/README.md) | 16 s · wide | Compare two moving views and track a magnified detail against its source frame. |

To rebuild the first three films in both formats, set up `TOOLS` as above. Run this in the source checkout. The first pass renders six 1080p movies and keeps their review images. Reuse the render folder for matching receipts. Use a new folder after changing inputs or runtime code.

```sh
python3 tools/premiere.py --renders renders/masters --tools "$TOOLS" --out renders/screen
```

Open `renders/screen/index.html`, jump to a director’s note and switch formats to compare the framing. See also [stills from earlier projects](docs/screening.jpg).

## Pick a workflow

| Task | Guide |
| --- | --- |
| Turn a script into actions and compare directions | [Direction](skills/motion-director/references/direction.md) · [Boards](skills/motion-director/references/studio.md#proofs) |
| Find, extend and present moves | [Motion and style](skills/motion-director/references/library.md) · [Portable screening](skills/motion-director/references/library.md#portable-screening) |
| Make a film from a two-column selection | [CSV, scoring and verification](skills/motion-director/references/series.md) |
| Compose footage, cuts, typography and 3D | [Studio](skills/motion-director/references/studio.md) · [Shot list](skills/motion-director/references/sequence.md) · [Sculpture rig](skills/motion-director/references/space.md) |
| Score, audition and align a recording to captions | [Sound](skills/motion-director/references/sound.md) · [Pause alignment](skills/motion-director/references/takes.md) · [Captions](skills/motion-director/references/captions.md) |
| Study movement in a permitted reference | [Measure and reconstruct](skills/motion-director/references/study.md) |
| Find a defect and compare revisions | [Review](skills/motion-director/references/review.md) · [Frame notes](skills/motion-director/references/review.md#frame-notes) · [Visibility](skills/motion-director/references/visibility.md) · [Recheck](skills/motion-director/references/review.md#recheck-a-revision) |
| Verify movies, review PNGs and project archives | [Delivery index](skills/motion-director/references/handoff.md#delivery-index) |

## Development and licensing

See [verification and maintenance](docs/verification.md) for dependencies, troubleshooting, tests and packaging. The [release test results](docs/validation.md) cover reproduction and the four review flags kept for inspection. The [production notebook](docs/development.md) records failures, fixes and measurement limits in Chinese. Remove client material and personal information from issue reports. Include a small reproducer, environment and timecodes.

[MIT](LICENSE) covers the original code and examples. External tools, fonts and media keep their own terms. Install renderer dependencies in the workspace. Confirm rights to distribute original files, embedded fonts, client copy, images and sound before sharing. Only execute trusted projects.

### Frame-accurate dip transitions

Optional `plan.json` **transitions** entries: `{"after":"quotes","out":8,"in":8,"color":"#0B1B26","curve":"smooth"}`. Each side uses existing shot frames (at least two), not overlap trimming: first outgoing frame is clear, final outgoing and first incoming frames reach the same solid color, final incoming frame is clear. Monotonic linear/smooth/glide/sine easing; ordered unique cuts only, no overlapping handles. The director marker menu jumps to dip start, cut and end. Audio, captions, events, shot IDs and timeline length do not change; declared captions draw above the dip. The layout audit measures source geometry, **not** text visibility under the dip; leave sufficient clear reading time and visually review the transition samples.

### Chinese margin lesson
`skills/motion-director/assets/templates/margin-cn` is an original three-shot Chinese-language explanation of hypothetical notional value, initial margin (10% or 15%) and a 1% adverse price move for a long position. Run `python3 skills/motion-director/scripts/variants.py skills/motion-director/assets/templates/margin-cn skills/motion-director/assets/templates/margin-cn/batch.json --out renders/margin-cn --preview`. Local Chinese system fonts are selected through a fallback stack, never bundled; verify glyphs and reading time on the delivery host. The values are educational, not market quotes, actual margin rules or trading advice.

### Fit recorded narration to caption cues

Record each authored cue as `cue-1.wav`, `cue-2.wav`, etc. (48 kHz mono PCM16). Run `python3 skills/motion-director/scripts/narration.py project/plan.json --clips recordings --out narration-output`. The entire clip must fit its half-open caption interval; overlong, silent and overlapping inputs fail, rather than truncating words or retiming the edit. Short clips are padded with silence. Copy the generated narration.wav and score.json into a separate project copy, set plan.audio to required, then use studio.py preview. The receipt records frame/sample boundaries and PCM digests, not transcription or intelligibility. Listen before delivery.

### Review the score on the frame clock

A scored Studio preview shows the mastered PCM mono-mix peak envelope and authored caption coverage alongside the shot rail. Click anywhere in the waveform to seek the painted frame and pause/seek the local WAV; use the frame slider or arrow keys for exact keyboard navigation. The current frame reports its mono peak in dBFS, with zero explicitly distinguished from nonzero peaks. Long edits use maximum-bin display aggregation while seeking still uses every frame. This is not stereo loudness measurement, speech detection, or transcription; listen to the output to verify narration. Silent previews do not show a score waveform.

### Adjust caption timing without overwriting the source

Select a cue in the Studio caption inspector, enter its inclusive start and exclusive end frame, and choose Apply timing. The burned preview and review rail update immediately; frame order and edit bounds are validated. Existing overlaps are permitted and counted, not silently removed. Reset all timing restores the initial compiled cues. Download caption draft produces version-1 frame JSON, preserving original text and optional placement. Save it inside a separate project copy, update `plan.captions.file`, and run Studio preview or `captions.py` again to regenerate sidecars and reading/layout diagnostics. The score and WAV never change: recheck narration sync after retiming. This local timing editor does not edit text or replace source files. Inspired by the interactive caption inspector in [Remotion](https://www.remotion.dev/docs/captions/editing) and [Motion Canvas time events](https://motioncanvas.io/docs/time-events/), independently implemented.

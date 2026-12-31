# Canvas Studio · 可编辑制作

从工作目录运行命令。把 `SKILL` 设为已安装的 `motion-director` 目录的绝对路径。如果你在本仓库根目录，可以使用 `export SKILL="$PWD/skills/motion-director"`。所有输出目录使用新名称。已有工程先检查原引擎及依赖，保留修改前的版本。

## First proof

Start with Python 3.10+. A local browser can open the generated HTML directly. These commands need no npm installation, server or online assets. If installation is under `$HOME/.codex/skills`, the following path applies.

```sh
export SKILL="${SKILL:-${CODEX_HOME:-$HOME/.codex}/skills/motion-director}"
python3 "$SKILL/scripts/studio.py" new island --style nocturne \
  --title "岛的声音" --subtitle "Island Frequencies"
python3 "$SKILL/scripts/studio.py" preview island --out preview-v1 --short-side 540
```

Open `preview-v1/preview.html`. Drag, use the left and right arrows or press Space to play. A link ending in `#frame=62` starts on frame 62. Decoding and shaders can drop frames during playback. A proof at a short side of 540 is a fast layout check. Use the final export size for type, grain, thin lines and cropping.

`studio.py new` creates one four-second title with editable `scene.js`, `plan.json` and `score.json`. Pick a [style or individual move](library.md). The title accepts up to two lines. Omit the subtitle when supplying a custom title to remove the built-in tagline. Rewrite the narrative, visual subject and score for a commission. Rebuild into a fresh directory after edits. Generated previews are replaceable.

### Director timeline

The standalone player includes a proportional shot track, frame slider, current shot number, absolute range and the director's original shot expectation. Click a segment or select any shot using the native keyboard-accessible menu. Previous/next jumps to adjacent shot starts; **First**, **Middle**, and **Last frame** use the same exact samples as the technical review. Short one-frame edits remain selectable even when their proportional segment is tiny. The review marker menu jumps to the first and last inclusive frames of each declared reading window and to planned audio cues. A silent proof omits audio cue markers; the remaining reading markers are still available.

This is a non-destructive inspection timeline: visiting a frame does not modify the source, change the edit, or certify a rendered master. The full-size renderer uses the same pure frame evaluator without adding the player controls to the film. Rebuild from a revised plan to change shot lengths or markers. Use the existing `#frame=N` deep link to share an exact position in a portable preview.

New titles pair the actual copy with the style's [type direction](typography.md). The font files and notices travel in `type/`. Compare `--type-pair system` against the default to isolate the change. Explicit `--title-font` and `--subtitle-font` take built-in IDs. An existing plan keeps its declarations.

## Local renderer

Install Python, Node.js 22.19+ with npm, Chrome or Chromium, FFmpeg and ffprobe. The tested path used Node 22.22, Chrome and FFmpeg 8.1. Chrome must support Canvas 2D. WebGL 2 is needed only for shader projects.

```sh
export TOOLS="$PWD/renderer-tools"
python3 "$SKILL/scripts/studio.py" setup --tools "$TOOLS"
python3 "$SKILL/scripts/studio.py" doctor --tools "$TOOLS"
```

`setup` installs the bundled npm lockfile in a **new** folder with package lifecycle scripts disabled. It fetches packages. Use `--offline` when the full npm cache is available. Reuse a compatible tool directory with `--tools`. If detection fails, set `HYPERFRAMES_BROWSER_PATH` to the actual browser executable. For Chrome on macOS use `export HYPERFRAMES_BROWSER_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"`. Check versions and paths before troubleshooting the film.

## Proofs

When a user wants to choose, make the decision concrete. Compare one action and the same copy across genuinely different visual approaches. Use the same three sample times to compare what enters, what changes and what remains readable. Adapt the subjects and technology to the brief.

```sh
python3 "$SKILL/scripts/boards.py" --styles nocturne cutout press \
  --title "岛的声音" --subtitle "Island Frequencies" --frames 15 62 112 \
  --tools "$TOOLS" --out choices
python3 "$SKILL/scripts/boards.py" --projects island --step 15 \
  --handles 4 --tools "$TOOLS" --out stills
```

Open `choices/index.html` or `stills/index.html`. Click a sample to open the scene at its frame. Toggle the safe area, registered bounds or flagged samples. Use `--portrait` to request the tall composition and `--lang en` for the board interface. Generated directions are editable under `choices/source/<style>/`. To compare bespoke shots, pass one or more trusted project directories to `--projects`. Leave the title in each source plan. Default sampling includes every shot's first, middle and last frame. `--frames` selects exact absolute indices in every project and replaces regular sampling. Proofs use Chrome and puppeteer-core. They sample the source directly. Review encoded pictures separately.

For one shot and several lettering choices, use [a fixed-frame type comparison](typography.md#compare-a-shot). Test one existing font ID on cloth, a surface or a custom scene with `--projects PROJECT --replace-font EXISTING_ID FIRST SECOND`. Each trial creates a separate editable copy of the declared project inputs.

## Export

```sh
python3 "$SKILL/scripts/studio.py" render island --tools "$TOOLS" --out release-wide
python3 "$SKILL/scripts/studio.py" render island --portrait --tools "$TOOLS" --out release-tall
```

The CLI assembles a local composition, runs HyperFrames lint, probes registered boxes on every frame, checks direct and reverse seeks, validates the plan, renders in strict mode and invokes [review](review.md) with shot samples, four-frame cut handles, half-second steps and evidence. A nonzero exit can leave a useful failed build for investigation. Keep the last good render and retry into a fresh directory. Review candidates require inspection even when the command succeeds.

| Output | What to use it for |
| --- | --- |
| `master.mp4` | Check actual playback and sound. |
| `composition/preview.html` | Seek the assembled scene. |
| `receipt.json` | Match the composition, layout, report, master and evidence stills in an [editable handoff](handoff.md). |
| `composition/plan.json` | The resolved edit, including proof size and orientation. |
| `composition/mix.json` and `score.wav` | Sample positions, envelope and master levels when scored. |
| `layout.json` | All registered boxes and a sparse reference grid for encoded-picture comparisons. |
| `review/index.html`, `report.json`, `notes.md` | Inspect findings, samples and source guides. Record decisions with master identity and retest. |

Use `build` instead of `render` to obtain a HyperFrames composition without exporting a movie. It also includes `preview.html`. `--short-side N` uses a positive even pixel count. It scales the QC text minimum and region edges. `--silent` drops audio and its cue tests. The envelope is then absent, so audio-reactive graphics can change. `render --workers 1` lowers parallel load.

## Playback

For a scored Studio export, [audition the stems against the picture](sound.md#audition) before the final playback check.

For a real-time playback check, set `HYPERFRAMES_BROWSER_PATH` and run the following from the film workspace. This uses a fresh headless Chrome profile, a local video element and the tools installed above. No media is uploaded. It runs at 1×, muted, with one file at a time. Use short local MP4, M4V or WebM files supported by your browser.

```sh
node "$SKILL/scripts/playback.cjs" --tools "$TOOLS" --out observed.json release-wide/master.mp4
```

The JSON pairs each basename with a SHA-256, viewport, elapsed time, end state, frame counts and stalls after startup. Exit 0 means the browser reported no flags. Exit 1 keeps the measurements and flags. Exit 2 means the test could not complete. Use a fresh output name. If the run drops frames, inspect system load and test the target player separately. A callback may miss the first presentation or arrive late, so only the browser's playback-quality counters are used to count drops. Test dimensions are 1280 × 720 landscape and 390 × 844 portrait. A physical device needs a separate check.

实播检查只记录浏览器实际播放结果。核对文件指纹，再看是否播到结尾、浏览器报告了几帧和多少次丢帧。它不评价剪辑、可读性和声音。另行观看关键画面、核查连续帧并听成片，单独记录设备或平台验收。

## Author an edit

The [frame plan](review.md) sets the dimensions, integer fps, audio policy and shots. For Studio add a `style` ID and any content fields your scene reads. Optional `modules` lists trusted JavaScript files by local filename in dependency order. These load before `scene.js`. Paths such as `../other.js` and reserved generated filenames are rejected. Optional `score.json` follows [the score contract](sound.md). An audio-required project needs this file. [Captions](captions.md) can be burned or delivered separately.

This original three-second example is a complete two-file source project. Save the JSON as `plan.json`.

```json
{
  "title": "夜航", "style": "nocturne",
  "width": 1920, "height": 1080, "fps": 30, "audio": "none",
  "shots": [{"id": "light", "frames": 90, "expect": "Title clears the moving light"}],
  "qc": {"min_text_px": 36}
}
```

Save this as `scene.js`. One absolute frame determines every visible property.

```js
globalThis.drawFrame = s => {
  const {w,h,theme:t}=s;
  const x=s.tall?w/2:w*.72;
  const y=s.tall?h*.35:h/2;
  s.use("fx.beam",{x,y,start:0,frames:90,curve:"sine",from:-.72,to:.35,
    length:w*.65,width:360,color:"#ffe4a2"});
  s.circle(x,y,18,t.accent);
  s.text(s.plan.title,s.tall?w/2:w*.1,s.tall?h*.72:h*.56,
    {id:"title",size:156,weight:600,align:s.tall?"center":"left",maxWidth:w*.52});
};
```

- Coordinates are design units. The short side is 1080. `s.w` and `s.h` change with aspect, `s.scale` converts design units to export pixels. `s.tall` means height exceeds width. `--portrait` swaps a wider plan's dimensions. The author is responsible for drawing a different arrangement. Recompose pixel-based QC regions for portrait. A wide plan may supply an optional top-level `portrait_qc` object replacing `regions`, `safe`, `reads`, `strokes` or `min_text_px` before proof scaling. When clearing all reading windows with `"reads": []`, also clear an inherited stroke check with `"strokes": false`. Replace each list in full. Each orientation is validated against its actual dimensions. A wide plan with regions requires explicit portrait regions or a separate portrait plan. The resolved `composition/plan.json` is the review input.
- `s.frame` is absolute, `s.local` starts at zero in the current `s.shot`, `s.time` is in seconds and `s.frames` is the total duration. `s.at(start,frames,curve)` maps the first sample to zero and the last to one. A one-frame span jumps to one. Timed components accept the same absolute frame arguments or explicit normalized `p`.
- Use `s.c` for Canvas 2D. `s.scope(c=>{...})` restores the drawing state and begins a clean path. Keep randomness keyed by object and frame with `MD.noise(index,seed)`. Register the text you need to read with `s.text(string,x,baseline,opts)`. Use `id`, `size`, `weight`, `align`, `font`, `maxWidth`, `tracking` in em and `color`. `s.measure` returns a fitted size and font metrics. `s.titleLines` balances one or two lines. Check unusually long copy, font fallbacks and script shaping at the export size.
- `s.reserve(id,x,y,w,h,opts)` reports a transformed protected rectangle such as a dial or logo. `safe:false` allows intentional bleed inside the canvas. `allow_overlap:true` excludes a box from pair checks. Use `audit:false` for decorative duplicate glyphs when the readable copy remains registered. Unregistered art, clipping masks and later overdraw still need visual inspection.
- For essential facts, names or source lines give each text element a stable ID and declare [reading windows](visibility.md). Studio checks exact wording and measures the ink on the finished source composite. Confirm actual glyphs in the encoded master.
- Keep the paused timeline and media contracts intact. See [HyperFrames](hyperframes.md) for the legacy study and engine checks. Never post generated dependencies, customer inputs or private timing data with public source by accident.

## Local type

Read [type in motion](typography.md) for the bundled fonts. Their stored maps are matched by file digest. For custom TTF or OTF files, external catalogue trials and new subsets, install the optional parser in a project environment.

```sh
python3 -m pip install -r "$SKILL/scripts/font-requirements.txt"
```

Add a `fonts` array to `plan.json`. This example uses the two files from the repository’s `examples/night-post/`.

```json
{
  "fonts": [{
    "id": "post",
    "file": "night-post.ttf",
    "roles": ["display"],
    "required": "夜邮 · NIGHT POST 24",
    "credit": "Original lettering · MIT",
    "notice": "LETTERING-LICENSE.txt"
  }]
}
```

```js
s.text("夜邮",s.w/2,680,{id:"title",font:s.font("post"),size:328,weight:400,align:"center"});
```

- Use project-relative standalone TTF or OTF files. The only supported WOFF2 files are the exact Chinese subsets in the installed set. The build embeds the **entire file** in `font-info.js`. Every worker loads the binary before drawing frame zero. No font installation is required on the viewer’s Mac or PC. Confirm the right to embed it before previewing. For [editable delivery](handoff.md) also confirm redistribution rights. Keep the notice alongside it. This is independent of the license on the code.
- `id` must be unique, start with a letter and contain only ASCII letters, digits, dashes and underscores. Optional `roles` prepend this face to `s.theme.display`, `sans` or `mono`. Assign each role once. `s.font(id)` selects the family directly. Supply matching CSS `weight` and `italic` to text calls to avoid synthesized faces. The default face description uses the font's OS/2 metadata. For a different declared instance set a numeric `weight` and `style` of `normal` or `italic`. Verify variable axes visually.
- A lowercase `sha256` pins the actual bytes. Inspect `fonts.json` for the digest, family, mappings and notice. `required` is always checked before drawing. `s.text` and `s.measure` also check the primary local face at the frame of use. A missing character stops the probe by default. Only when fallback is intended, set `strict` to `false` and inspect each `font_fallback` in the report. The fallback itself can vary between computers.
- 字体预检只能判断 Unicode 映射。手写 Canvas、轮廓图、原片里的字不会自动登记。字形质量、繁简与地区字形、连字、变体、组合符号、实际选中的字重及最终像素仍需看成片。只给展示字分配 `display`，避免把片名专用字用于字幕和整段正文。

## Media

Keep short, cleared SDR sources in the project. Add this optional field to a plan with at least 90 frames.

```json
{
  "assets": [
    {"id":"harbor","kind":"video","file":"media/harbor.mp4","start":6,"from":12,
     "frames":72,"format":"jpeg","credit":"Original footage, cleared for this cut"},
    {"id":"mark","kind":"image","file":"media/mark.png","maxSide":600,
     "credit":"Client logo, project use only"}
  ]
}
```

Draw `s.image("harbor",{x:0,y:0,w:s.w,h:s.h,fit:"cover",focus:[.6,.4]})` and `s.image("mark",{x:95,y:90,w:240,h:100,fit:"contain"})` in scene order. `focus` aligns the same fractional point of source and destination. Optional `radius` clips rounded corners. The returned visible rectangle uses local design units. `s.asset(id)` returns a decoded image or `null` outside its active interval. An undeclared ID throws. Plan other layers around the subject, check critical crops and reserve protected artwork.

For a horizontal plan, optional `"portrait":{"file":"media/harbor-tall.mp4","from":6,"credit":"Original tall take"}` on an asset selects a separate source with `--portrait`. Only `file`, `from`, `format`, `maxSide` and `credit` may vary. Declare the second credit explicitly. Both sources use the same ID, media kind, start and duration. To edit clips, stills and titles on a simple shared timeline, see [cut to picture](sequence.md).

### Keep annotations on cropped subjects

A center crop moves the subject relative to the frame. Normalize the measured point against the **displayed source picture**, after rotation and pixel-aspect correction. If a study records pixel indices, use the center of each sample, for example `u=(x+.5)/width`. Coordinates measured from the edges of the image already include that half pixel. Draw the marker under the same parent transform as the picture.

```js
const view = s.image("harbor", {
  x:100, y:180, w:720, h:620, radius:40, fit:"cover", focus:[.6,.4]
});
if (view) {
  const mark = view.project(.64, .32, 22);
  if (mark.visible) s.circle(mark.x, mark.y, 22, s.theme.accent);
}
```

`project(u,v,margin=0)` maps source fractions to local design coordinates. `unproject(x,y,margin=0)` maps back to `{u,v,visible}`. The visible flag includes the fitted bitmap, the crop and its rounded mask. The optional margin protects a circle of that radius in design units. An off-picture point still returns its position so a leader can be clipped deliberately. Other layers, ancestor masks, later transforms and frame edges outside the local picture need separate checks. Keep the original object to call the methods. Spreading it or saving as JSON preserves only the original visible rectangle.

裁切后标注跟着画面走。用原图的位置比例调用 `project`，不要直接把屏幕宽高乘上比例。若已经量出标记半径，把它作为第三个参数，避免圆环在边缘残缺。需要回到原图坐标时用 `unproject`。

- Supported inputs include PNG, JPG, single-frame WebP, MOV, MP4, M4V, MKV and WebM when FFmpeg has the codec. One image uses the first frame. A video requires `frames`. `start` and `from` count frames at the **project fps**. Images start from source zero. FFmpeg normalizes the displayed stream before trimming. A short source fails with the number of frames actually available. Route sound separately through `score.json` to avoid unplanned doubling.
- The build stores one local script per still or normalized clip frame, with compressed data decoded on demand. PNG preserves alpha. JPEG saves space on opaque footage. `maxSide` defaults to the larger output dimension. Retain enough detail for close crops. Per-frame PNGs and base64 can be large. Trim before import and use a smaller proof first. For a long live-action edit use the host renderer's native media pipeline.
- `media.json` records settings, bytes, SHA-256 and credit. Missing credit produces a reminder. Clear derivative and redistribution rights independently. Both the assembled scene and extracted pictures can carry sensitive material. Obtain permission before sharing a board.

## Troubleshooting

- Keep a compatible project toolchain. When npm is unavailable you can still write plans, audition generated sounds, create the gallery and run the standalone local preview. Do not claim a render.
- If a proof stalls, look for the first console error, missing generated media file, unsupported WebGL 2 or font. Resolve dependencies before changing the timeline. Check the selected frame before and after a reverse seek.
- If a whole-element read differs after a direct jump, remove incremental updates, wall-clock state, CSS animation and unseeded randomness. Check that images fully decode before drawing. Differences in fonts, browser versions, display scale and GPUs can affect pixels across machines.
- For cached art on a second Canvas, create its 2D context with `getContext("2d",{willReadFrequently:true})` on the very first call, matching the Studio stage. Repeated pixel reads can otherwise switch the backing used by a browser. A real thumbnail cache changed 661,528 pixels on a revisit to frame 115. Matching the context options eliminated the difference on that machine. Check each target browser again.
- If the layout is clear and a label is still covered, register a protected rectangle, then recheck the same frame in the master. If the source matches and the movie does not, inspect the clock, encoder, track duration and requested fps.

### Parameterized templates and brand variants

For repeated content, put a `parameters` object in a trusted Canvas template's
`plan.json`. Each name declares `type` and `default`. Text also needs
`maxLength` (1–500); colors use six-digit hex; integer and number require
finite `min` and `max` within ±1e9; boolean accepts only true/false.
The scene reads the validated, default-filled values from `s.plan.props`.
Direct preview/build also validates optional `plan.props` overrides. A
parameter cannot silently change timeline metadata, input paths or an existing
sequence: authors still explicitly design layout, reading windows and timing.

Try the bundled original silent teaching card with two different brand palettes
and copy:

```sh
SKILL=skills/motion-director
python3 "$SKILL/scripts/variants.py" "$SKILL/assets/templates/brand-card" \
  "$SKILL/assets/templates/brand-card/batch.json" --out brand-proofs --preview
```

The batch is an array of up to 32 unique lowercase variant IDs, with `props`
overrides only. Open each variant's `wide/preview.html` and
`portrait/preview.html`. The latter requires a landscape-authored source and
an explicitly responsive scene. Each `project/` holds a normal editable
Studio source, with only declared inputs copied, complete props and preserved
original shot plan. Preview generation is silent; omit `--preview` for editable
projects only, then preview or render each through the ordinary Studio CLI.
No original files are modified, and the output must be a new folder outside
the input project. `variants.json` records resolved props and source hashes.
Validation is not creative approval; review the actual frame, font coverage,
copy and layout for each variant. See the
[bundled plan](../assets/templates/brand-card/plan.json) and
[scene](../assets/templates/brand-card/scene.js) for an independently authored,
data-driven example inspired by composition input-property workflows.

### Visual template inspector

A preview of a plan declaring `parameters` now opens with a Template properties
inspector. Scrub the existing timeline to a meaningful frame, edit the typed
fields (text, color, number, integer, boolean), and observe that same frame
repaint. Edits pause playback, invalid values keep the last valid preview, and
Reset to source restores the resolved values originally loaded. Non-parameterized
scenes retain the read-only timeline. The inspector is preview-only and never
appears in encoded video.

Give the draft a portable variant ID and choose Download batch JSON. Use the
downloaded single-variant array as input to `variants.py SOURCE BATCH --out NEW
--preview`; this creates a new editable project and silent wide/portrait proofs,
without modifying the source. The browser does not write a project directly.
Properties affect only scene code explicitly reading them; the inspector is not
a freeform layer or keyframe editor.

### Named animation events

Inspired by [Motion Canvas time events](https://motioncanvas.io/docs/time-events/)
and shot-relative [OpenTimelineIO markers](https://opentimelineio.readthedocs.io/en/latest/tutorials/time-ranges.html),
a Studio plan can declare up to 128 distinct animation events:

```json
"events": [{"id":"bar-reveal","shot":"intro","offset":0}]
```

Offsets are zero-based whole frames within that shot. Use `s.event("bar-reveal")`
for its absolute frame or `s.atEvent("bar-reveal",30,"glide")` for a seekable
animation. Review samples now include the event and its immediate neighbours
inside the shot. Preview markers jump to the current event frame. In parameterized
templates the inspector edits event offsets, preserves the last valid frame
when input is invalid, and exports event overrides in the same variants batch.
Reset restores source offsets. Each output is a new editable project; this
only moves animation anchors, never stretches shots, changes media playback,
moves captions or retimes an audio score. Scene code must explicitly use the
event. Review any affected creative synchronization before final encoding.


### Numeric keyframes and curve choices

Declare finite, strictly increasing integer frame positions relative to a named
animation event. `stage.keyframes(eventId, points)` evaluates an authored numeric
channel directly at the current frame; it clamps to the first and last value
and hits each exact keyframe without accumulated state. Each incoming segment
can select an existing easing curve using its `curve` field. Numeric values are
bounded to ±1e9 and tracks have 2–256 points. For the original market-concepts
template, edit the midpoint frame and progress, entry and exit easing using
the inspector's typed controls, scrub the timeline, and download the ordinary
variant JSON to keep an independent editable project. The `choice` parameter
type takes 1–32 unique strings and renders a native select. It does not allow
arbitrary JavaScript expressions. Event-relative keyframes change animation
rhythm, not shot lengths, audio or captions.

This independent design is inspired by [Motion Canvas tweening](https://motioncanvas.io/docs/tweening/),
[Manim rate functions](https://docs.manim.community/en/stable/reference/manim.utils.rate_functions.html)
and [Remotion interactivity](https://www.remotion.dev/docs/studio/interactivity).
No dependency or code was imported from those projects.

### Three-scene Basis Lab

`assets/templates/basis-lab` uses a deliberately separate visual hierarchy
for quote comparison, signed basis calculation, and changes in the same
contract. The two variants use hypothetical CNY/tonne observations:
spot 1000, futures 1050 → 1020 (basis −50 → −20), or futures
950 → 980 (basis +50 → +20). These are explanatory values, not live
prices, trade instructions, or a claim about market direction. The price
gap rails share the same zero and scale. Control the scenario, accent
and easing in the existing inspector; named animation anchors can be
retimed without mutating the source project. Generate both orientations
and both scenario projects with:

```sh
python3 scripts/variants.py assets/templates/basis-lab assets/templates/basis-lab/batch.json --out /tmp/basis-lab --preview
```

Design inspiration (independently written scene and assets): [Manim scene
building blocks](https://docs.manim.community/en/stable/tutorials/building_blocks.html),
[Motion Canvas time events](https://motioncanvas.io/docs/time-events/), and
[Remotion composition schemas](https://www.remotion.dev/docs/schemas).

# Frame plan and review · 分镜与审片

横版、竖版分别用对应的分镜和布局文件验收。先检查尺寸、帧数与音轨。加上 `--evidence` 后，可打开 `index.html`，点击异常候选回到对应画面。用「辅助线」看安全边距和文字框，按左右键切换抽样帧。点画面可以定位问题并写下[画面批注](#frame-notes)。每条记录都要对照创作意图，最后再连续看一遍、单独听一遍。`editorial_review` 始终为 `pending`，结论另记在 `notes.md`。

## Run a review

Use Python 3.10+ and the standard library. Keep the `qc_*.py` helpers beside `review.py` and the `assets/review` templates in the installed skill. Checking a local constant-frame-rate short also needs FFmpeg and ffprobe on PATH. Set `SKILL` to the installed skill directory. Start a fresh report directory for each pass.

```sh
python3 "$SKILL/scripts/review.py" plan.json
python3 "$SKILL/scripts/review.py" plan.json renders/v1.mp4 --out review/v1
python3 "$SKILL/scripts/review.py" plan.json renders/v2.mp4 --out review/v2 \
  --step 15 --handles 4 --evidence
```

Use one self-contained local movie. The fingerprint covers that file alone. Review accepts the MOV/MP4, Matroska/WebM, MXF, AVI, MPEG, MPEG-TS, FLV, ASF, Ogg and NUT container families. Render a standalone movie before reviewing a playlist or a sequence.

Canvas Studio generates `composition/plan.json` and `layout.json` at the actual export size. Use those together. Other renderers can supply the same files. A movie alone cannot provide the source layout.

```sh
python3 "$SKILL/scripts/review.py" composition/plan.json --layout layout.json
python3 "$SKILL/scripts/review.py" composition/plan.json master.mp4 --out review/v3 \
  --layout layout.json --step 15 --handles 4 --evidence
```

| Option | Coverage |
| --- | --- |
| Plan only | Validate the plan and count proposed samples without FFmpeg. An optional `--layout` also checks the supplied boxes. |
| Movie and `--out` | Write `report.json`. On technical success export full-size PNGs of each shot's first, middle and last frame, deduplicated in frame order. |
| `--step 15` | Also sample every 15 frames, restarting at each shot. This is half a second at 30 fps. |
| `--handles 4` | Include four consecutive frames on each side of a cut. A cut at 75 includes 71–74 and 75–78 when available. |
| `--deep` | Scan the decoded picture and first audio track. Compare supplied source grids, stroke samples and active regions. Keep the requested still count. |
| `--evidence` | Include the deep scan, extra stills at findings, cue positions, required text boundaries and nearby frames, plus an offline viewer and editable review log. |

The 2,000-still limit protects disk space. Increase the step, reduce handles or review shorter sections if the plan exceeds it. Diagnostic frames use the remaining slots. `evidence.omitted_samples` counts skipped additions. All findings remain in the report.

## Plan the edit

Use one plan per layout. Save the approved edit as `plan.json`. The `qc` object and each of its fields are optional. The example thresholds below belong to this edit.

```json
{
  "width": 1920, "height": 1080, "fps": 30, "audio": "required",
  "shots": [
    {"id": "points", "frames": 75, "expect": "Seven samples on a fixed axis"},
    {"id": "mean", "frames": 120, "expect": "Mean begins at sample three"},
    {"id": "hold", "frames": 105, "expect": "Readable takeaway, then fade to black"}
  ],
  "qc": {
    "safe": [0.05, 0.05, 0.05, 0.09],
    "min_text_px": 28,
    "holds": [[240, 297]], "dark": [[297, 300]], "silence": [[280, 300]],
    "cues": [{"id": "reveal", "frame": 92, "tolerance": 2}],
    "loudness_lufs": [-20, -16], "max_true_peak_dbtp": -1,
    "regions": [
      {"id": "cursor", "x": 210, "y": 660, "w": 800, "h": 72,
       "start": 82, "end": 144, "max_hold_frames": 2}
    ]
  }
}
```

Use an integer fps or a rational string such as `"30000/1001"`, between 1 and 240 fps. Shot IDs are unique. Positive integer shot lengths add up to the master length. Describe a visible outcome in each `expect`. Every frame index is zero-based on the full edit. Ranges include the start and exclude the end. At 30 fps, `[240, 297]` covers frame 240 through frame 296.

- `audio` accepts `required`, `none` or `optional`. Required audio needs a measured peak above −90 dBFS on the first track. A silent export uses `none` and zero audio tracks.
- `holds`, `dark` and `silence` mark intentional intervals in frames. Declare them from the approved edit. Keep unexplained warnings visible until reviewed.
- Use `cues` for recognizable attacks with a unique ID and an expected frame. The default tolerance is two frames. Choose loudness and peak targets for the actual delivery. See [Sound and rhythm](sound.md) for authoring.
- Use `regions` for an area that should keep moving, such as a product cursor over an animated backdrop. Each rectangle uses integer export pixels and its own active interval. A `max_hold_frames` of 2 allows animation on twos. Keep the crop tight, exclude intentional pauses and recompose it when the aspect changes. Each region needs an extra decode.

## Supply a layout

`layout.json` can cover every frame or selected samples. Provide strictly increasing unique frame indices. Use the plan's export pixels, with the origin at the upper left. Give visible text or other critical items stable IDs, unique within each frame. Use final transformed bounds. Include an empty `boxes` list if no items are expected.

```json
{
  "width": 1920, "height": 1080,
  "frames": [
    {"frame": 74, "shot": "points", "boxes": []},
    {"frame": 75, "shot": "mean", "boxes": [
      {"id": "caption", "text": "Mean", "x": 112, "y": 780,
       "w": 370, "h": 62, "size": 48}
    ]}
  ]
}
```

- Optional `shot` is compared with the plan at that frame. Optional `text` helps a reader. `size` is the effective font size in output pixels. `layout` in the report counts frames, boxes, supplied sizes and shot IDs so coverage is explicit.
- `qc.safe` uses fractional left, top, right and bottom margins. The default is 5% on each side. `qc.min_text_px` defaults to the shorter edge divided by 45. Adjust for captions and target-platform controls.
- `safe: false` exempts a box from the margin check. `allow_overlap: true` exempts it from pairwise intersection checks, which flag more than one pixel on both axes. Off-canvas bounds and `clipped: true` still trigger a candidate. Flag unintended clipping by masks in the renderer. Check glyphs, masks, opacity and contrast on the actual PNGs.

### Check required text · 核对指定文案

在 `qc.reads` 填写已确认的文字和应显示的时间窗。按登记的文字框 ID 逐帧比对，保留全部空格与符号。只抽到部分帧时，未采样的区间单独列出。即使文字全部匹配，也要查看成片里的字形和遮挡。

Take the expected wording and timing from the approved script. For a title or a data label that changes, add the following field inside the plan's `qc` object.

```json
{
  "reads": [
    {"id": "caption", "text": "Mean", "start": 75, "end": 105},
    {"id": "caption", "text": "Mean = 7", "start": 105, "end": 195}
  ]
}
```

Each rule needs a stable box ID, a nonblank string and an integer interval inside the edit. Windows for the same ID may touch but cannot overlap. The first rule covers frames 75 through 104. Match the complete `text` of that box, including punctuation, spaces, case and Unicode characters. A different ID with the same words cannot substitute. For separate lines, give each box its own ID and rule. Outside a window the text is unrestricted.

Plan-only checks validate these rules. With `--layout`, the CLI shows each window's counts. The board's `audit.json` stores `coverage.reads`. A movie's `report.json` stores `reads` even when the layout was omitted. Every entry records the rule, `checked`, `matched`, `missing`, `mismatched` and `unchecked` ranges with exclusive ends.

| Status | Meaning |
| --- | --- |
| `matched` | Every frame in the window has the exact registered string. |
| `failed` | At least one recorded frame is missing the text or has different wording. Check `unchecked` for any additional gaps. |
| `partial` | All observed frames match, with gaps in the layout. |
| `unchecked` | No layout frames cover this window. |

The sample layout above covers one of the first 30 requested frames and none of the next 90. It gives `partial` and `unchecked`. A board only flags observed defects. A movie review also issues one `read_coverage` warning per incomplete window at its first gap.

In a recorded frame, an absent box, blank text or a missing string triggers `read_missing`. Other differences trigger `read_mismatch`. Adjacent faults of the same kind form one warning with the expected value and the first observed string in `first_text`. A missing string gives `null`. Gaps break a run. The first difference uses a one-based Unicode code point position. For example, `25%` turning into `28%` differs at character 2 (`U+0035 → U+0038`).

These are source records. The checker does no OCR and cannot verify the factual claim, reading comfort or visibility in the encoded movie. The media gate can pass while required text still needs correction. With `--evidence`, open **Registered text** and compare the PNGs at the first and last required frames. [Studio ink checks](visibility.md) separately sample source contrast. `layout.ink_boxes` counts measurable boxes and `layout.ink_unknown_boxes` counts attempts with no measurable core pixels. Missing ink data leaves the text counts unchanged.

### Compare strokes in the master

关键文字可在 `qc.reads` 旁加 `"strokes": true` 抽查成片。担心单帧缺字时用 `"strokes": "all"`，尝试逐帧检查指定阅读窗口。两种模式都只比对部分笔画与背景的亮度差，无法识别文字。请检查实际覆盖帧数，点击异常候选看成片局部，再对照完整 PNG 和批准稿。

Enable this before rebuilding the Studio layout. Inside `qc`, for example, request a check of the digit label on frames 30–89.

```json
{
  "reads": [{"id": "result", "text": "25%", "start": 30, "end": 90}],
  "strokes": true
}
```

Use the matching master and `--layout` with `--deep` or `--evidence`. Studio render already uses the latter. An old layout with only ink counts has no stroke references. Boards and plan-only checks never compare master pixels.

| `qc.strokes` | Frames targeted within active reading windows |
| --- | --- |
| Omitted or `false` | Off. Existing source checks are unchanged. |
| `true` | All source grid frames plus the first, middle and last frames of each window. Studio includes the cut handles and audio cues in its grid. Each selected frame samples every active ID. |
| `"all"` | Every frame of each window. Useful for brief defects between grid samples. |

The `--step` and `--handles` switches control PNG extraction. To change stroke coverage, regenerate the source layout.

The checker streams one additional native-resolution grayscale decode. At a sampled box, Studio pairs up to 192 core stroke pixels with nearby background pixels. It prefers well-supported interiors, avoids antialiased edges and requires an 8-bit luma difference of at least 64. For a weak match the checker moves each pair together up to one pixel per axis to allow for small registration changes.

- **`stroke_loss`** is a major review candidate. At least three of up to five nearby pairs retain at most 40% of their source difference in the original light/dark direction. The search includes the center point and uses a radius of about three sampling cells, limited to 12–80 export pixels. Isolated pair losses count in `lost_pairs` without generating a warning.
- **`stroke_coverage`** marks the first missing interval in a window. A box needs at least three usable pairs close enough to form a group. Missing layout data, tiny glyphs and low-contrast source text can leave gaps. Inspect these manually or rebuild the layout.

In `report.json`, `layout.stroke_reference_boxes` and `stroke_reference_frames` count capture attempts. `video_analysis.strokes` records the mode, distinct frames compared, box and pair counts, and one representative local group per suspect box and frame in `outliers`. Its `rect` uses export pixels `[x, y, width, height]`. Each `windows` entry gives the actual `checked` count, compared `ranges` and any `unchecked` **target** intervals, all with exclusive ends. In selected-frame mode an empty `unchecked` list can still leave most movie frames unsampled.

With `--evidence`, **Registered text** links the first, middle and last frames and gives the fraction checked. When the first frame of a loss has a diagnostic PNG, the candidate includes a crop of it. **Guides** outlines the suspect group in yellow. Open the full PNG to inspect the surrounding text. If the still cap is reached, use the frame numbers in the report.

Compression, grading, a different font or a spatial or temporal shift can change local contrast. A small erasure can escape the sample points. Mild fading, color-only changes and different characters with similar strokes can also go undetected. Even `"all"` samples only part of each glyph. Review the text, actual glyphs and reading time independently.

**For other renderers.** On a measured layout box, add `ink.pairs` alongside the [source ink counts](visibility.md). Supply inline Base64 only, up to 2,048 characters per box. Each eight-byte record holds absolute foreground x and y as little-endian unsigned 16-bit integers, signed 8-bit background offsets dx and dy, then foreground and background luma bytes. Both points must be inside the box and canvas, with `max(abs(dx), abs(dy))` between 2 and 32. Use unique foreground positions. An empty string records an unsuccessful capture. Studio uses mask alpha ≥224 for ink and ≤16 for background, plus a background within 24 luma levels of the same location under the suppressed stroke. Source luma is rounded from `(54R + 183G + 19B) / 256`.

### Optional source comparison

A renderer can include `grid: [32, 18]` at the top level, or `[18, 32]` for portrait. Use 2–64 columns and rows within the canvas. Add `rgb` to one or more frame records. For each cell, round the proportional pixel edges, average the composited 8-bit RGB channels and round each mean. Pack RGB triples left to right, top to bottom, then Base64-encode those bytes. Sample cuts, cue frames and moving passages. Use the same background, fonts and color treatment as the export.

In a deep scan, `video_analysis.reference` reports decoded mean absolute channel errors on a 0–255 scale. Large differences flag possible wrong versions, color changes or missed layers. One warning points to the worst frame per affected shot. All measured outliers remain in JSON.

| Signal | How to read it |
| --- | --- |
| `source_mismatch` / `source_tone` | A shot has a sample with at least 2.5% of channels differing by over 32, or a mean error of at least 10. Tone-only warnings use the mean criterion alone. |
| `source_box` | A local difference recurs around a supplied box at least five frames apart. It covers at least two cells, with overlap-weighted error at least 16 and at least triple the frame mean. Check the highlighted layer. |
| `source_shift` | At least three distinct anchors spanning five or more frames agree on a better match 1–4 frames away, with at least 70% of qualifying votes. A positive offset means the source image appears later in the movie. Check these frames before treating nearby box differences as missing content. |

Fine copy changes, small overlays, unsampled frames and similar-looking shots can escape this comparison. Font substitution, grading, compression and repeated motion can change the readings. It cannot read text or verify claims.

## Read the result

| Exit | Meaning |
| --- | --- |
| 0 | Requested technical checks passed. `warnings` may still contain major or minor candidates. |
| 1 | A technical mismatch is recorded in `errors`. The media scan and still extraction are skipped. A supplied layout can still have findings. |
| 2 | Invalid input, unsupported media, tool failure, a changing master or an existing output directory. No new report or sample set is published. |

Review a finished export. The script stages the report beside its destination and checks that the same file is still present with unchanged size and modification time before moving the completed folder into place.

The technical gate checks a single video stream, encoded and every decoded frame’s dimensions, rotation, average fps, decoded frame count, timestamps within 0.1 frame of expected cadence, container length within about a frame and the audio policy. Use a separate workflow for variable frame rate, long-form or multi-video masters.

`samples[].seconds` preserves the source video timestamp. Warnings and cue times are relative to the first video frame, whose timestamp is `video_start_seconds`. A warning gives the starting shot, `frame`, exclusive `end_frame`, matching seconds and the reason to inspect. Adjacent observations may be grouped. A null analysis means no reading was made.

### Deep scan

The following thresholds prioritize review. A warning alone cannot establish an editorial defect.

| Measurement | Review cue |
| --- | --- |
| Picture | [FFmpeg signalstats](https://ffmpeg.org/ffmpeg-filters.html#signalstats) on an 8-bit preview up to 160 px on its long edge. Near-black uses mean luma ≤7 and maximum ≤24. Non-square pixels warrant a display check. |
| Motion | Use the largest mean absolute frame difference across Y, U and V. Values ≤0.025 for at least 0.75 s suggest a hold. Check exact preview repeats amid movement and differences ≥32 away from cuts or black frames. Fast close-ups can trigger several consecutive changes. |
| Motion region | The change threshold adapts to the crop's 90th percentile and stays between 0.025 and 0.75 code values. Four or more equally long holds at regular intervals suggest a cadence issue. Check the individual ranges in `video_analysis.regions`. A single slowly moving pair at either edge with increasing motion toward the interior is recorded separately in `eased_pairs`. Noise and background motion can hide a stall. |
| Audio timing | [FFmpeg astats](https://ffmpeg.org/ffmpeg-filters.html#astats) measures about 10 ms per window. A start, end or timestamp jump exceeding the larger of 50 ms and one frame is flagged. A positive start offset means audio starts later. Silence uses RMS ≤−60 dBFS for at least 0.5 s. |
| Audio levels | [FFmpeg ebur128](https://ffmpeg.org/ffmpeg-filters.html#ebur128) reports integrated LUFS and true peak in dBTP. Check sample peaks ≥−0.05 dBFS, true peaks ≥0 dBTP and misses against declared targets. Whole-track levels have no exact impact frame. Very short or silent material may have no reading. |
| Cue matching | `nearby`, `outside` and `none` describe estimates from energy, bright transients or sustained rises. A positive `delta_frames` is late. Quiet swells can be missed and music can match a different sound. Listen to the cue in context. |

## Complete the editorial review

Open `index.html` locally. Use arrows for sampled frames, the shot list for expectations and a candidate to visit its evidence. **Guides** overlays dashed safe margins, cyan layout boxes and green active regions. Flagged boxes and individual suspect holds turn red. **Motion regions** links to the first 20 holds per region. Keep `notes.md` beside its linked stills.

**Load movie** verifies the selected file's SHA-256 locally before playback. Browser seeks are approximate. Use full-size PNGs for precise boundaries. A player with the required codec may be needed.

For a missing frame, extract it directly by zero-based index.

```sh
ffmpeg -v error -i renders/v1.mp4 -vf 'select=eq(n\,89)' -frames:v 1 review/v1/detail-89.png
```

1. Compare samples with approved references at delivery size and the smallest intended display. Verify claims, numbers, captions, glyphs, margins and line breaks.
2. Watch at normal speed for timing and continuity, then listen for speech, impact sync and tails. Inspect each suspect join frame by frame. Record any unavailable checks.
3. Keep a separate verdict in `notes.md` or the project's review log. Block delivery for wrong claims, missing required content, unusable files or unresolved rights. Record accepted holds and false alarms. Retest the changed shot, its neighbours and the whole master.

| Frame | Expected | Observed | Severity | Change and recheck |
| --- | --- | --- | --- | --- |
| 75 / 2.50 s | Axis stays fixed | Axis jumps left 8 px | Major | Pin chart domain and compare frames 74–76 |

## Frame notes

打开审片目录的 `index.html`。右上角切换中文或英文。点击时间码可取得该抽样帧的链接。比如在链接末尾加 `#frame=88&lang=zh`，前提是报告里有第 88 帧。点缩略图或用方向键逐张查看。需要核对母片时选择「载入成片」，浏览器在本地核对 SHA-256。视频播放器只能近似定位，切回静帧后才能写批注。

1. 在静帧上点选位置，或者展开「画面批注」直接输入。每张抽样帧保留一条意见，可多行记录。可选画面、文案、节奏或声音。坐标以原图左上角为零点。关闭面板能隐藏标记，去掉标记并清空文字即可删除该条。
2. 离开前导出 JSON。只在当前标签页保留编辑，导出后请确认下载成功。载入时核对影片摘要、规格、抽样列表和批注的镜头编号。批注冲突时保留当前内容。需要长期留档时，把批注与原报告以及最终审片结论一起保存。
3. 下一版用下方命令在相同时间轴上重看问题。A 为批注对应的旧片，B 为新版。加 `--around 2` 同看前后各两帧。不同画幅不会自动猜测新版同一物体的位置。画面批注可包含内部意见，检查分享范围。

Open the evidence directory's `index.html`. Switch languages without reloading, and follow a time link such as `#frame=88&lang=en` to revisit a sampled frame. Load the matching movie for a local hash check. Use the still for exact work. One optional pin and up to 1,600 UTF-16 code units of notes fit each sampled frame. Coordinates use the top-left pixel of the original picture as (0, 0). Pick a category, click the still to place or move a pin and close the section to hide it. Clear both the pin and text to remove a note. The next-note control wraps around.

Export the JSON before closing the tab. Loading checks the master digest, format, sample list and each marked shot. A conflict leaves local edits intact. Annotations are independent of the editable Markdown log and cannot grant approval. Keep all private remarks with their original evidence.

```sh
python3 "$SKILL/scripts/compare.py" before.mp4 after.mp4 --out fixes \
  --notes frames-0123456789ab.json --around 2 --edge 0 --difference
```

Replace the example name with your export. This adds marked frames within the selected span, with neighbours limited to the same span. The comparison includes the actual comments and coordinates. When both native sizes match it shows two crops at the original coordinates, even if the subject has moved. Use `--edge 0` for native detail. A pin is drawn only on A in side-by-side mode and can be hidden. Make new response notes in the comparison itself. Use `--report` as well to include every sample and verify the original list and shot IDs. Omit `--difference` for a different size or rate.

## Compare two cuts

用 `compare.py` 对照同一时刻的横竖构图、修订前后的局部或参考运动与重演。两侧由 FFmpeg 按显示顺序解码，图像是指定帧的 PNG。默认长边上限 1024 像素，查笔画时加 `--edge 0` 保留原始尺寸。显示的秒数从各片第一帧算起。A、B 的对齐点可不同。遇到不同帧率时取最接近的 B 帧，并标出舍入误差。箭头切换抽样，页面批注请在离开前手动导出。

```sh
# Two layouts on a common clock. Include the shot boundaries and their neighbours.
python3 "$SKILL/scripts/compare.py" wide.mp4 tall.mp4 --out versions \
  --plan wide/plan.json --handles 3 --frames 421 --labels "16 × 9" "9 × 16"

# A revision with the same dimensions and frame rate. Inspect a native-size interval.
python3 "$SKILL/scripts/compare.py" before.mp4 after.mp4 --out revision \
  --span 395 426 --step 1 --edge 0 --difference --labels "Before" "After"

# Match the four seconds at frame 240 in A with the opening of B, both at 30 fps.
python3 "$SKILL/scripts/compare.py" source.mp4 replay.mp4 --out study-pair \
  --span 240 360 --align 240 0 --step 3
```

Open `index.html` offline. Append `#frame=421` to jump to a sampled A frame. The wipe is available for matching aspect ratios. A comparison can be attached to [a gallery screening](library.md#screening-room) with the version's `compare` path.

- Use MP4, MOV, M4V, MKV or WebM containing one native-orientation CFR picture stream with square pixels. The tool checks decoded dimensions and presentation times. It rejects a variable clock outside a tenth of a frame. Inspect sound separately.
- `--span` uses zero-based half-open A frames. Combine `--frames`, `--step`, `--plan`, or `--report review/report.json` to make a union. A plan contributes the first, middle and final frame of each shot. A matching `review.py --evidence` report contributes samples, the first affected frame of each warning inside the span and cue codes. Use the matching A movie and actual export plan. Without a selection, the tool spreads up to 16 samples across the span. When using `--step` it includes the last frame. Use at most 2,000 pairs per run.
- `--align A_FRAME B_FRAME` maps by elapsed time at the two exact rates. Ties choose the later frame. If B runs slower, successive A frames may share a B image. The tool refuses to extend a short B by holding its last frame. Check `pairs.json` for anchors, timestamps, time bases, sources and SHA-256 values. A manual anchor is an editorial choice.
- `--difference` uses equal native dimensions and frame rates. The difference PNG shows four times the absolute per-channel change between exported 8-bit RGB images, clipped to 255. Resizing and codec noise both affect it. Neither visual differences nor the 5% guide prove a defect. Check critical details at native size. PNG sequences can be large.
- Notes remain in the open tab. Export JSON to retain them. Import checks both source hashes, anchors and all sampled frame numbers. Conflicts leave the current page intact. Keep review notes and stills local unless cleared for sharing. No export changes editorial status automatically.

## Recheck a revision

锁定时间轴后的修订可在相同条件下检查两次。指定统一的目标分镜和参考布局。只改声音时锁定画面。只补画面时可锁定声音，必要时限制允许修改的帧。若已重新剪辑或更换画幅，请分别审片，再按[对照工具](#compare-two-cuts)的时间原点配对。

```sh
python3 "$SKILL/scripts/recheck.py" release/composition/plan.json old.mp4 release/master.mp4 \
  --layout release/layout.json --keep-picture --out audio-revision
python3 "$SKILL/scripts/recheck.py" plan.json faulty.mp4 corrected.mp4 \
  --layout layout.json --keep-audio --edge 0 --labels "Test" "Final" --out repair
```

Open `index.html`. Both reports are new `--evidence` runs. Each side gets the same shot clock, warning thresholds, intended holds, copy and optional source guides. This is useful when a masking error, missing frame or changed mix is suspected. Check a fresh version of the **intended** reference first. Supplying one source layout means source boxes, words and guides are shared. The scan cannot recover either export's actual source layout from the movie. Keep each original review as well.

- **Every picture** gets a SHA-256 of the decoded 8-bit RGB samples at native size. One changed pixel counts. Lossy recompression can affect the entire movie. Different high-bit-depth values, metadata or underlying encodings can also produce the same RGB24. Do not use this as an HDR or color-management test.
- **`--keep-picture`** requires zero changed RGB24 frames. Instead, pass `--allow 9 10 --allow 13 20` to permit changes only in those half-open ranges. Omit both options to count all changes without enforcing a picture lock. Neither option requires that an intended fix actually happened.
- **`--keep-audio`** requires exactly one audio stream in each movie, equal native sample rate and channel format, equal decoded float PCM, and equal sample timing relative to the first picture. Coarse time bases and re-encoding can affect the result. With no audio lock the first stream is still compared if present. Check other tracks separately.
- Warning ranges are grouped by code, severity, starting shot and subjects, then split by coverage on the two clocks. A-only means no matching flag on B in that interval. A warning moving to another range can appear as two entries. No absence of warnings proves a repair. Read the original messages, inspect the highlighted crop and surrounding frames, and play through with sound.
- The picture picker includes at most 96 pairs, prioritizing new and persistent signals, then earlier signals, changed intervals, cues and shot boundaries. `changes.json` keeps the machine ranges and the count of omitted picks. Use `--edge 0` for native comparison pictures. The original sample PNGs in each review stay full size. Wipe views, the amplified difference and notes open at the selected frame.
- Exit 0 means the technical requirements and any requested locks were met. Exit 1 means a technical failure or a broken lock, with the two reports retained. A technical failure skips the comparison. Exit 2 means an input or tool error. Always use a new directory. As with the pairing tool, use short square-pixel, native orientation CFR MOV, MP4, M4V, MKV or WebM sources. Two full scans and native PNGs can require substantial time and disk space.

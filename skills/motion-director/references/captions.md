# Timed captions · 时间轴字幕

把有权使用的 UTF-8 字幕放在工程内，在 `plan.json` 加上 `captions` 即可。可选外挂、烧录或烧录并另存外挂。时间、文案与逐条位置都能回到帧级稿修改。这里导入已有时间轴，不做语音识别。片头副标题 `plan.subtitle` 仍然独立。

只有一份干声和逐句文稿时，先用[录音停顿起稿](takes.md)，再逐条复听、修改帧号。With separate dry speech and one line per phrase, try [timing from pauses](takes.md). Verify every pairing and leave reading time.

## Prepare the track

Use Python 3.10+ and the standard library. Set `SKILL` to the installed skill directory. Save an approved frame plan and the timed text in the same project. This three-second example runs without a renderer.

```json
{
  "width": 1920, "height": 1080, "fps": 30, "audio": "optional",
  "shots": [
    {"id": "edit", "frames": 90, "expect": "Both labels stay clear of the trim button"}
  ],
  "qc": {"safe": [0.06, 0.06, 0.06, 0.10], "min_text_px": 28},
  "captions": {
    "file": "speech.srt", "mode": "both", "position": "bottom",
    "size": 48, "maxLines": 2, "maxCps": 18
  }
}
```

Save this as `speech.srt` next to `plan.json`.

```text
1
00:00:00,100 --> 00:00:01,400
录下四个音符。

2
00:00:01,400 --> 00:00:02,900
轻按 Trim。
Trim the edges.
```

```sh
python3 "$SKILL/scripts/captions.py" plan.json --out captions-v1
```

Use fresh output folders. The command writes an editable `captions.json` and any requested sidecars. It exits 0 after preparation, including when there are review candidates, and 2 for invalid input or a file error. It does not encode a movie.

In a Canvas Studio project with `scene.js`, build or render as usual. Studio reads `captions.file` during each build. Check `preview.html` first. For a Studio render, find the caption files in `composition/`.

| `mode` | Canvas picture | Files alongside `captions.json` |
| --- | --- | --- |
| `both` (default) | Captions burned in | `captions.srt` and `captions.vtt` |
| `sidecar` | Clean picture | `captions.srt` and `captions.vtt` |
| `burn` | Captions burned in | No external subtitle files |

For both a clean movie and a captioned movie, render twice into separate folders. Attach a sidecar to the clean movie in a supporting player to avoid double captions. These files remain separate from the MP4 streams.

## Edit by frame

Copy the generated draft into your source project, for example as `draft.json`. Set `captions.file` to that name. This minimal draft also works with the plan above.

```json
{
  "version": 1, "fps": "30",
  "cues": [
    {"start": 3, "end": 42, "text": "录下四个音符。"},
    {"start": 42, "end": 87, "text": "轻按 Trim。\nTrim the edges.", "position": "top"}
  ]
}
```

Edit `start`, `end`, `text` and optional `position`. Frame zero is the first image. A cue from 3 to 42 appears on frames 3 through 41. Put cues in start order. A draft must match the plan fps. Rebuilding regenerates cue IDs, wrapped lines, speed estimates and warnings. The plan supplies the default position, size, review limits and delivery mode.

`position` uses `top` or `bottom`, with `bottom` as the default. An individual draft cue can move to the opposite side to clear a title or control. Active cues on the same side stack in one plate. Opposite sides have separate plates. Position applies to the Canvas overlay. External players control their own placement and typography.

## Supported input

Use a path relative to the project, including subfolders. An absolute path or link outside the project is rejected. A UTF-8 byte order mark is accepted. Separate cues with a blank line. The following plain WebVTT excerpt can replace the SRT when saved as `speech.vtt`.

```text
WEBVTT

opening
00:00.100 --> 00:01.400
录下四个音符。

00:01.400 --> 00:02.900
轻按 Trim。
Trim the edges.
```

- SRT uses `HH:MM:SS,mmm` and optional numeric cue labels. WebVTT starts with `WEBVTT` and a blank line, accepts cue labels and uses `HH:MM:SS.mmm` or `MM:SS.mmm`. Cue labels are renumbered on export.
- Use plain text and manual line breaks. For WebVTT, supported escapes are `&amp;`, `&lt;`, `&gt;` and `&nbsp;`. Convert tags, inline timestamps, style overrides, cue settings, comments, regions and header metadata before importing. The checker reports unsupported syntax.
- The standalone tool accepts [review plan rates](review.md) including `"30000/1001"`. Canvas Studio uses integer fps. Time boundaries round independently to the nearest frame, with exact ties going to the later frame. A positive cue that collapses during rounding is shown for one frame and flagged. Cues must fit the edit. Exports convert the aligned boundaries back to milliseconds.

## Check the result

Only `file` is required. The other example values are defaults. Review targets are adjustable and do not truncate text.

- `size` uses a 1,080-unit short side. `maxLines` is the estimated line count target per cue. `maxCps` counts approximate visible characters per second, including punctuation and excluding whitespace. It cannot measure comprehension. Check `warnings` for overlap, less than half a second of exposure, speed, forced word splits, line count, size and safe-area estimates.
- Authored breaks take priority. The sidecar uses estimated character widths, favors phrase boundaries and avoids splitting a word when it fits on one line. A very long word can break across lines. Canvas measures the browser font and reflows oversize lines without shrinking them. Review small displays and each aspect separately.
- In the [layout review](review.md), `md-caption-area` covers the plate. An opposite-side plate adds a position suffix. Each text row has its own bounds for size and clipping checks. Registered titles, protected artwork and opposite plates can produce overlap candidates. Unregistered details, small engraved labels and real reading comfort still need visual review.

先逐帧核对入点、末帧和出点，再连续试看语速。底板遮住按钮时，可把对应字幕单独移到顶部，重做布局检查。外挂版还要在实际播放器检查换行和控件遮挡。

### Verify the edit in Studio

The Studio layout probe carries the prepared track into `layout.json`. Open **Captions** on the [review desk](review.md). Jump to the first and last visible frame of each cue. In a long edit the 2,000-still cap can leave a frame without a link. Keep an eye on reading speed and the next cut. Short cues, overlaps and other preparation warnings appear in the final report and notes with their original frame ranges.

For burned captions, the report compares `md-caption-<cue>-<row>` layout strings against the prepared text, accepting line breaks at word or glyph boundaries. It flags missing rows, altered copy, extra cues and browser reflow past the line target. A partial layout cannot establish full coverage. Sidecar mode checks for unintended registered subtitle rows and carries timing warnings. Test actual sidecar rendering in the intended player.

For exact stroke checks on a finished burn, first confirm the row breaks in the final layout. Specify a [text window](review.md) for each target row, including any punctuation. One unchanged line of the third cue could use `{"id":"md-caption-3-1","text":"嗯。","start":128,"end":146}` in `qc.reads` together with `"strokes":"all"` in `qc`. Recheck those rows after changing aspect or font. Stroke samples measure contrast and cannot recognize text or validate the transcription.

在审片页展开 Captions，点首末帧看实际画面。文案匹配只覆盖登记的字行。若只有旧版布局，没有原字幕轨，重新构建可恢复逐帧核对。警告出现在 `report.json`、审片页和 `notes.md`。外挂模式还需在交付播放器核对换行、文字与声音。

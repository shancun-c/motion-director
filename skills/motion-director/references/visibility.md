# Required copy and visible strokes · 关键文字与遮挡

把必须看清的内容写进分镜。例如片尾承诺保留“25%”，就在数字稳定后的阅读窗口指定文字、图层名和起止帧。Studio 先逐帧检查文字记录，再重画一版去掉该层的源画面。两版在原字形位置的差异能帮助发现盖住数字的色块、同色字和部分遮罩。成片仍要逐段检查。缺字、错字形、过快的阅读节奏和平台控件遮挡都可能躲过这些检查。

## Specify the reading window

Give each piece of required copy an explicit ID. Choose frames when the complete text should already be readable. Keep a sliding entrance outside the reading interval. A 30 fps example with at least 90 frames can declare the following in `plan.json`.

```json
{
  "qc": {
    "reads": [
      {"id":"result", "text":"25%", "start":30, "end":90}
    ]
  }
}
```

```js
s.use("type.mask", {id:"result", text:"25%", start:5, frames:20,
  x:s.w/2, y:s.h*.57, align:"center", size:240, weight:700});
```

A [proof board](studio.md#proofs) examines the selected frames only. `studio.py render` checks each frame in the window. Use [review](review.md) with the plan, final movie and the corresponding full layout. Read the exact-string coverage and contrast findings independently. An unchanged source string can be entirely hidden. Rebuild older projects with this version of Studio to add stroke measurements.

## How the check works

1. A separate Canvas stage reuses the same frame number, decoded assets, audio envelope and draw function. It keeps text metrics and layout, suppresses the target ink, and repaints subsequent graphics. Non-overlapping labels share a repaint. Overlapping labels are evaluated separately.
2. The probe draws the intended glyphs on a mask using the current transform, typography and alignment, without the scene's clipping path. Inside the reported rectangle it samples core pixels with mask alpha at least 200 of 255.
3. At each sample it compares the finished source pixel to the corresponding pixel without the text. It uses sRGB relative luminance and the contrast formula described in [W3C technique G18](https://www.w3.org/WAI/WCAG22/Techniques/general/G18). The following thresholds are review heuristics for this tool. They do not establish accessibility compliance.

| Candidate | Trigger | What to inspect |
| --- | --- | --- |
| `ink_obscured` | At least a quarter of core pixels have contrast below 1.2 to 1. | Later graphics, clipped paths, coincident colors, layer ordering and opacity. |
| `ink_contrast` | At least half have contrast below 3 to 1 and the previous rule did not fire. | Pale copy, bright footage, thin text on a pattern or a translucent scrim. |
| `ink_unknown` | A registered box produced no measurable core pixels. | Tiny or empty glyphs, a hand-registered box, or text inside a shutter pass. Review the rendered image directly. |

Counts appear as `ink.pixels`, `ink.faint` and `ink.weak` on each measured layout box. Faint pixels also count as weak. Overlapping shadows, outlines, filters, identical duplicated ink or frame-dependent drawing side effects can change the readings. Avoid redundant copies with one ID. Use `s.text` or a component that forwards its ID to `s.text`. Native `fillText` calls, rasterized text in footage and shader textures have no separate stroke record.

Ink measurements describe the Studio source composite. The encoded movie receives separate [picture checks](review.md#optional-source-comparison). Inspect a full-size extracted PNG and play the encoded cut at its intended display size. Confirm glyph shapes, reading time, line breaks, contrast against moving footage and any controls added by the target platform. A third or fourth render pass may be expensive on heavy scenes. Specify the copy that actually matters to this commission.

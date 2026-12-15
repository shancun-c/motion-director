# 审片记录 · A Different Base

帧号从 0 开始。以下比较同一段落的多轮版本。Renders use a zero-based, end-exclusive frame clock.

| 时间与问题 | 影响 | 修正和复核 |
| --- | --- | --- |
| 首稿 960×540，片头、翻数、问句 | 高。下伸数字压到分隔线，翻动时挤到标题。 | 调整字面和数字窗口。检查首稿 87 张图，再查有声版 79 张常规图和审片证据。 |
| 3.0–3.6 s · 由问句进入计算 | 中。标题列一度全空，竖版上半页尤其明显。 | 保留首行，缩成下一镜题头。复核横竖版 101–108 帧。 |
| 13.5–14.5 s · 从 96 回到 80 | 高。上一镜还差 4，下一镜突然缺 20。早期改稿还会短暂读成“回到跌后的 96”。 | 数字与红格同步倒带。新标题延迟至 426 帧开始进入。逐张检查 420–435 帧和稳定段。 |
| 高清稿 `[273,299)` · 9.10–9.97 s | 中。两个版式均报疑似冻结。新基数、标题和公式同时出现，最初几格运动很小。 | 先标 80，公式延至 276 帧。到 16 秒先留住减法，再引入除法。复查 273–280 和 488–495 帧，原提示消失。停顿阈值未放宽。 |
| 21.5–24 s · 片尾 | 中。初稿的加法无法同时回应开篇两条路径。 | 同一画面保留两种涨幅与终值。校对两个文字窗口到第 719 帧止。 |

## Final technical evidence

Both edits have 720 frames at 30 fps, 24 s, H.264 High, BT.709 limited range, AAC stereo at 48 kHz. Each measures −19.1 LUFS and −2.2 dBTP. All ten declared transients matched at the expected frame. Their decoded audio hashes agree.

| Measurement | 1920 × 1080 | 1080 × 1920 |
| --- | ---: | ---: |
| Layout frames · boxes | 720 · 4,756 | 720 · 4,756 |
| Exact wording windows · matched observations | 12 · 1,453 | 12 · 1,453 |
| Source boxes with measurable core ink | 1,453 | 1,453 |
| Source / movie reference frames | 86 | 86 |
| Largest mean channel error on the 8-bit comparison grid | 0.821 | 0.809 |
| Chart frames checked from the MP4 | 615 | 615 |
| Program warnings after correction | 0 | 0 |

After adding stroke checks, the full source layout and all recorded color grids matched the earlier probe after removing only the new ink fields. The final evidence added fifteen boundary stills to the original 95 in each edition. All 95 shared PNGs were byte-identical by frame. The text checks use the source. They cannot certify the glyphs in the encoded movie.

`tests/verify_basis.py` decodes the chart crop from frame 105 through 719. It measures long dark runs through the ten columns, separates the two highlight colors, checks for a stable base of 80 and tests the direction of each change. Both edits returned 100 → 80 → 96 → 80 → 100. A moving tile starts to count near half scale. This test is specific to these compositions.

## Editorial evidence

- 每版对照过 110 张成片定帧和另选的 32 帧局部连续序列，包含每镜首中末、每半秒和切点前后各四帧。阅读停留发生在问题、低点、比率和最终比较页。观察到 `[61,85)`、`[209,244)`、`[518,544)`、`[691,720)` 的低变化与预期阅读段相符。
- 听完 24 秒解码单声道版。终版再从竖版 MP4 分三段提取两声道 WAV，覆盖全片。拨弦方向、纸声转场、末尾和弦及余音可辨。工具回放无法代替监听音箱和目标手机上的立体声验收。
- Still sequences and audio audition were separate. The logs here make no claim of a human viewing, a physical device test or a simultaneous perceptual audio/video pass.

| SHA-256 | Master |
| --- | --- |
| `701c23def884c1294cbf19e7b2ca1f362ed693f72a423721d5bcdf1349195eda` | 16∶9 |
| `26c8079a68b62fdf2938aa0c1081bb20a61ab0c2c78d12ad7a3cc87757e3da15` | 9∶16 |

## 成片笔画复查 · Encoded type

启用 `qc.strokes: "all"`，按登记的阅读区间逐帧检查原有母片。横竖版各检查 720 帧、1,453 个框，分别测量 172,339 和 175,659 对笔画及背景采样点。两版各有 118 张审片定帧。故障副本只在第 88 帧遮住一个“学”字，点检未命中，逐帧检查捕获。原片未发现成组笔画丢失。此检查只比较局部亮度，无法辨认文字或排除全部遮挡。

Each version covered all 720 frames and 1,453 text observations. The single-frame fault in a modified copy at F88 was only detected by checking the entire reading window. The unchanged master showed no clustered stroke losses. This localized luma check cannot read the text or establish editorial approval.

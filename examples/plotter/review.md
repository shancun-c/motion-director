# 复查记录 · Review

## 从初稿到成片

- **初版 · 高优先级**　当横轴位置按不等时距排布时，移动的裁切边缘误用了小数下标。第 89 帧等多处提前露出后续点。改用时间比例计算裁切边缘。增加浏览器回跳与缺口测试。
- **试片 · 00:07.000**　横版 720p 的缺测翻纸声没有清楚的起音，最近一次检测到的瞬态提前 15 帧。单独加提笔声，错开纸声。重配低音、伴奏与盖章的峰值后，实测由 −21.8 调至 −18.7 LUFS。
- **试片 · 00:13.200 与 00:15.167**　笔头等候太久。末次读数后先提笔，回指最高点后退到纸边，明确留出最后 41 帧读数。另用首尾缺测的英文日期表测试，缺口改为逐步展开。末次读数位于顶边时，横向移开笔头再回指。
- **成片 · 00:16.667–00:18.000**　第 11 行连线的定点检查与红圈重合。放大验证，红圈两侧均有正确蓝线。改为沿线分布采样，跳过空心圆点和红色环带，再独立检查红圈。人为抹掉约四分之一的红圈，最初 8 个红色点的下限仍会放行。将下限调整为 12 点中至少 10 点，再次测试。

The first trace exposed future observations at fractional indices. The first mix obscured a missing-value cue. Later tests exposed a long return hold and a probe under the peak ring. Recovery checks use the same measurements plus deliberately damaged copies.

## 两版实测 · Both editions

| 项目 · Check | 每个画幅的结果 · Per cut |
| --- | --- |
| MP4 | 540 frames at 30 fps, 1920 × 1080 or 1080 × 1920. |
| 文字与布局 · Registered text | 2,940 matches across the requested reading windows. Inspect text and glyphs separately. |
| 图表 · Plot | 480 label sets, 627 visible and 1,697 unrevealed mark checks, 360 segment, 40 gap and 40 peak checks. Zero candidates. |
| 负对照 · Defect controls | Early point F34, erased point F68, blue ink in a gap F504, damaged peak circle F513, broken line F526. All five isolated to one frame in each altered copy. |
| 画面 · Frames | Inspected 80 scheduled samples plus 80 cropped frames in five consecutive runs covering pen contact, gap, restart, return and stamp. The sets overlap. |
| 声音 · Sound | −18.7 LUFS, −2.5 dBTP. All 13 cue attacks at the planned frame. Both soundtracks listened through in consecutive segments. |
| 播放 · Playback | Two separate 1× muted Chrome playbacks, each reporting 540 frames and 0 drops. |
| 交接 · Handoff | 110 files reread per full source and master package. The viewing gallery links smaller source packages. |

画面检查包括定帧和局部连续帧。播放器计数、分段听审和程序取色都不能替代真人、实机或目标平台验收。两版对照页提供 39 对同一时刻的画面。测试只针对内置图表的配色、机位和时钟。首发样片所用绘图源码保留在本次的工程包内。随后对末行贴近顶边的另一组输入补了侧移处理。

The pixel check assumes the factory composition. It cannot verify the source's truth, read arbitrary text or judge editorial quality. This run did not include a device, platform or human acceptance pass.

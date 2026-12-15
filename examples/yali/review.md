# 芽历 · 审片记录

从独立解包的 Skill `8cc4ec2` 开始。空缓存安装 80 个依赖约 29 秒。制作中只读安装后的说明，使用项目级工具目录。分镜与视觉、合成声源均从同一委托新建。以下记录区分冷启动时的验收和后来加入工具的检查。

| 时间 | 影响 | 修正及复核 |
| --- | --- | --- |
| 3.83 s · 第 115 帧 | 阻断导出。缓存缩略图后反向定位的画面变了。 | 离屏画布从第一次获取 2D 上下文就设置 `willReadFrequently:true`，与主画布一致。正反定位 288 个帧号后逐帧像素一致。 |
| 3.97 s · 第 119 帧 | 轻微。快门和缩略图向下退出时越过安全区。 | 将位移从 48 减至 12，复核 114、115、119 帧。 |
| 5.17–6.37 s · 相册 | 重要。拨弦时只有小星点在动，检测器报停帧。 | 让四张相纸分别抬起，留出四个日期同屏的阅读时间。复查无停帧警告。 |
| 6.73–7.20 s · 第四张照片 | 重要。放大时照片先越过了白边。 | 令边框与图像同步展开，回看 202、206、210 帧及相邻帧。 |
| 7.40 s · 片尾 | 重要。瓷音与和弦叠在一起，限制峰值后整片只有 −20.08 LUFS。 | 下调叠加声部。成片 −17.2 LUFS、−2.4 dBTP。四次快门与落版音都在指定帧附近检出，舍入误差为 0 帧。 |

## Evidence

The first production pass inspected 52 sampled thumbnails, a full 288-frame thumbnail sequence and selected full-size details. MP4 audio was heard in a 24 kHz mono downmix, with separate music and effect checks. Each decoded stereo channel correlated above 0.999 with the corresponding PCM channel. The video and audio clocks agreed at both ends.

The standalone player was checked at 390 × 844 and 1280 × 900 in Chrome. In a real-time pass the source preview showed 284 different frame numbers with a maximum step of two. All frames could be addressed while paused. The separate, muted MP4 test completed 288 frames at 1× with zero reported drops. This is browser evidence. A physical phone, speakers and distribution platform remain untested.

After importing the example, twelve text windows were added to the plan. Their 537 checked observations had measurable source strokes. All 288 frame layouts and all 48 recorded color grids agreed with the cold-start version after excluding the added stroke fields. The existing master passed the new checks. The expanded 64-still contact sheet was also inspected. The source clock and final copy remain the same.

MP4 SHA-256 · `f39102119b77dd5b1e88ddabc60cdd1698892866e6f73d19117e84cb9293b49e`

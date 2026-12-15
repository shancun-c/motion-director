# 日织 · Solar Loom review

**本次技术复查通过。** 终片做了抽帧、顺序缩略图检查和单声道听审。实时音画联播、立体声监听和实机观看仍待完成。所有帧号从 0 开始，秒数取自 30 fps 时间轴。

**Technical checks passed.** The picture was inspected through extracted frames and ordered thumbnails. The final AAC track was heard as a continuous mono downmix. Real-time audiovisual playback, stereo monitoring and viewing on target devices remain open.

## 问题、修复与复测 · Findings

| 版本与位置 | 程度 | 观察、处理与复测 |
| --- | --- | --- |
| 初稿 960 × 540，8 次采样，1.00 s / 30 | 主要 | 朱珠停在孔前，第一片已转动，触发关系不清。把珠子移到瓷面。终稿第 30 帧，珠心与首环中心的轴向距离为 0.2615，恰为球半径 0.218 加半片厚 0.0435。接触点归一化半径约 0.928，落在 0.825–1 的实体上。复查 25–34 帧及对应敲击。 |
| 初稿 6.03 s / 181 | 次要 | 蓝色过平，白边和半影噪点抢眼。叠加深浅釉色与局部纹理，增加邻片遮蔽、局部反射和固定斜窗影。终稿提升到每像素 128 次采样。原尺寸复看 180 帧，能辨出釉层、金线和独立投影。 |
| 初稿 11.00–11.97 s / 330–359 | 主要 | 珠子从左缘跑出，观众失去折返标记。俯拍镜头跟随珠子左移，再下降。对照终稿该段和 355–364 帧，珠子回到入口，整段 `tide` 珠子最小投影边距约 12.5%。 |
| 初稿 16.97–18.50 s / 509–555 | 主要 | 镜头停在装置内部，下一帧从另一端重新出现。末镜偏暗、轮廓贴边。延长穿越并在出口回望，沿同侧轴线后移。终稿第 490 帧镜头 X 为 −3.762，已超出最外片中心 −3.569 及半厚。复看 474–509 帧和下一镜，收束时整束瓷环最小边距约 8.3%。 |
| 二稿 960 × 540，16 次采样，1.50 s / 45 与 3.97–4.00 s / 119–120 | 次要 | 第 45 帧珠子下边距约 3.4%，切镜时中心横坐标从画宽 43.6% 跳至 20.2%。重新构图后下边距约 14.8%，切点从 25.9% 到 20.2%。复查 115–124 帧，保留远近变化。 |
| 二稿 16.97–17.00 s / 509–510 与 18.50 s / 555 | 次要 | 回望与拉远的镜头速度不接续，结尾珠子偏软，最后一音之后仍转得太多。衔接机位和视角，末段镜头半径收至 0.006。首环在 555 帧回正，回弹 1.7° 再归位。复查 505–514、550–559 和 599 帧。 |
| 三稿 1280 × 720，32 次采样，13.10–16.33 s / 393–490 | 主要 | 强反差缝隙快速交替，连续穿越段出现四组大幅帧间变化，共 93 帧。单独渲染八种变体，比较近景、珠子与出口。大光圈虽可压低差值，近景也失去结构。最终把间距从 0.206 收至 0.14 后复原，焦点跟珠，穿越快门取 0.92 帧。先复查 48 次采样的完整 5 秒镜头，再查终片。沿用原阈值，额外突变候选消失。 |
| 配乐初版 0–4 s、9–11 s | 次要 | 转轴颗粒压过陶瓷尾音。两段降低约 2 dB，柔化高频。重听修改版与终片的单声道混音，保留穿越时的风声和末端和弦。 |
| 首次封装 0–20 s | 次要 | 视频已按 BT.709 矩阵转换，原色与传递特性标签仍为空。保留初版，补写 H.264 码流和 MP4 容器标签，更新导出脚本。复查新文件的 600 帧解码画面与 938 块音频，逐帧校验值和时间戳均与原版一致。 |

The first draft lost the bead during the return and cut away before the camera had cleared the stack. The second exposed a framing jump. The third revealed alternating bright slits during the fly-through. Testing the passage in isolation led to animated plate spacing, a moving focus plane and longer exposure for this shot. The final cut preserves a fast exit and a brief defocused red sweep in the upper left around frame 450.

## 终片证据 · Master evidence

按 [复现步骤](README.md) 生成 `review/report.json`、`review/index.html`、`layout.json` 和 `mix.json`。以下为本次实测，渲染版本、编译器或编码器改变后应重新测量。

| 检查 · Check | 本次结果 · Observed |
| --- | --- |
| 封装与时钟 · File | H.264, 1920 × 1080, 4:2:0, BT.709, 30/1 fps, 600 decoded frames, 20.000 s. One stereo 48 kHz AAC track. |
| 画面 · Picture | 77 planned samples, 81 extracted stills with evidence. Inspected every shot's start, middle and end, half-second intervals, five frames on either side of each cut, key actions, and 600 ordered 160 × 90 thumbnails. Full-size checks included 180 and 555. |
| 变化 · Motion | The 160 × 90 scan found no near-black or stationary ranges and zero identical adjacent pairs. Large changes occurred at planned cuts 120, 240 and 360. Frame 510 continues the camera move with a mean 8-bit delta of 5.72. |
| 构图 · Framing | 660 projected boxes across 450 frames, with 5% margins. `glaze` and `tide` track the bead. `relay` and `solar` track both subjects. The 150-frame `eye` allows cropping and was inspected separately. No source RGB comparison was supplied. |
| 空间 · Clearance | All 600 frame centres and the sampled exposure times passed the rig checks. The camera crosses the entrance near 397. At 450 the lens sphere clears the bead by about 0.272 scene units. |
| 配乐 · Score | 57 synthesized events, no truncated voices, 960,000 PCM samples per channel. A second render gave the same WAV SHA-256. PCM measured −18.5 LUFS and −2.75 dBTP. |
| 终片声音 · Audio | AAC measured −18.4 LUFS and −2.8 dBTP. Start offset 0 s. Decoded end offset +0.010667 s within review tolerance. No detected silent span. Transient estimates at 30, 120, 240, 510 and 555 differed by zero frames. The wind at 360 and 450 was assessed separately by ear. |

本次检查的 MP4 共 34,597,217 字节，SHA-256 为 `4708ca4116f3565437204a4961401cb887822239ca0aaaa090613371e7966d63`。该值只标识本次审查的文件。The digest identifies this local encode. Other builds may differ.

The first mux omitted transfer and primary tags. A metadata-only correction preserved the decoded frames, audio and timestamps. The corrected H.264 stream and MP4 container both signal limited-range BT.709. A separate black and white encoding probe measured luma 16 and 235. The shader uses an artistic SDR tone curve. No calibrated-display comparison was performed.

## 复用与边界 · Reuse and limits

`--init` 的四秒练习把装置改为十三片渐变尺寸的绿釉圆盘。初稿竖构图在第 70 帧右缘超出约 0.97%，起中末三帧看不出。重设机位、视角和滚转后，竖版最小边距约 6.93%，横版约 6.87%。两个版本各用 CPU 渲染 120 帧，每像素 32 次采样。逐帧几何检查各覆盖 240 个框。复看顺序缩略图、关键姿态及边距最小处，两份视频技术检查都通过。

The independent 1280 × 720 and 720 × 1280 studies passed their own plans with no audio. Projection catches clipping between keyframes. It excludes occlusion, blur and shadows. The rapid turn and foreground blur are intentional. A lack of scan warnings leaves motion comfort, fine shimmer, spatial sound and device playback for a real-time review. The generated `editorial_review` field remains `pending`.

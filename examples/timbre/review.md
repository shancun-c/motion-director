# Timbre 01 · 审片与修订

以前后相接的 3D 屏幕和剪辑区为主检查点。第一轮先用单帧和短段局部证明，第二轮看 1280 × 720 的有声样片，再到两个独立构图的高清版本。帧号从 0 开始。

| 时间 | 问题 | 修正与验证 |
| --- | --- | --- |
| 8.47–8.53 s | 高。OLED 上出现二重波形，换画幅后位置也可能漂移。 | 令相机正对显示面，以 55.2 mm 的投影宽度换算编辑器的原点。接管时移除纹理里的波形。比较第 254、255 帧所有 121 条波峰。 |
| 10.50–12.00 s | 中。以截断替代舍入会把 14 帧显示成 0.46 秒。 | 按百分之一秒四舍五入，入点 0.47、出点 3.80，剩下 3.33 秒。两个手柄各自做局部运动检查。 |
| 12.27–13.77 s · 竖版 | 重要。手指离开以后约 1.5 秒没有新的视觉信息。 | 让选区两端向中间量出保留时长，显示 3.33 s。仅加细标尺在小屏幕上效果不明显，补上与标尺同向的内收高光。 |
| 13.93 s · 竖版第 418 帧 | 中。第一次触点压在 Trim 尾字上。2,993 个核心笔画像素中有 148 个偏淡。 | 初次移开后程序检出零个偏淡像素，放大后圆环仍与字母接近。再改为橙色小触点，检查 415–426 帧原尺寸局部和松手后的外环。 |
| 15.00、21.83 s | 重要。波形伸展成空间波杆，收回时中缝断开。 | 按总长度做一次端点内缩，并让最小高度跟随 OLED 缩放。检查剪切和返回交界，655、656 帧均保留 100 条。竖版旋转时用 9 次曝光取样。 |
| 22.97 s · 横版第 689 帧 | 重要。品牌字进入机身保护区。 | 机身外加 14 个设计单位的视觉间距，最终把入字从 688 移到 690。复看 686–693 帧，无重叠提示。 |

**保留的审片提示**　最终竖版在 `[393,417)` 即 13.10 至 13.90 秒有一次低变化提示。截取 389–420 帧可见选区时长已经出现，触点随后从按钮右下进入并按下。两处端点与保留时长需要同时可读。保留这个停顿与原始检测结果。横版此时有指针运动。

## Encoded checks

Both versions run 26 seconds, 780 frames, 30 fps. H.264 with BT.709 limited range and stereo AAC at 48 kHz. Measured −18.5 LUFS and −2.2 dBTP. All 18 planned cues had a nearby transient at a rounded distance of zero frames. Start offsets are zero. The AAC tail extends about 5.3 ms. Both decoded stereo PCM hashes agree.

| Measurement | 1920 × 1080 | 1080 × 1920 |
| --- | ---: | ---: |
| Layout frames · boxes | 780 · 2,925 | 780 · 2,853 |
| Exact copy windows · measured source boxes | 12 · 938 | 12 · 938 |
| Source vs master color grids | 101 | 101 |
| Largest mean channel error on the 8-bit grid | 0.789 | 0.541 |
| Motion regions with no reported stall | 2 | 2 |
| Automated candidates | 0 | 1 |
| Stills in the diagnostic review | 132 | 135 |
| Adjacent frames in supplemental transition strips | 60 | 60 |

The final portrait edits only affect the touch path. A fresh landscape build with the same source produced a byte-identical layout file, including reference grids. The review kept the earlier landscape MP4.

[The decoded comparison](../../tests/verify_timbre.py) reads the movie alone. It compares four candidate pitches over the first 100 ms of each accent at 150, 171, 195, 222 and again 390 frames later. In both masters the strongest of those candidates repeats D4, A4, E4 and B4. This test covers only those four candidate pitches. The score builds the reprise independently and changes the room and stereo spread.

Six RGB frames test the screen-to-editor joins, the selected take and the saved cut. Their orange heights are compared with the normalized square root of the decoded mono peaks. This yields 655 measured strokes per edit. Eight positions at frame 290 are excluded because the grips cover them. All four attacks remain in the right sample bins. The largest height deviations were 1.46% and 1.93% of the amplitude range. The test assumes the full-HD product geometry and orange color.

The 26-second MP4 mixes were heard in successive 24 kHz mono segments. The record catch punctuates a build, trimming has two distinct contacts and the four notes return with longer tails. Both edits were inspected using regular stills, adjacent frames and enlarged details. Live device playback, loudspeaker balance and human approval remain separate checks.

| Master | SHA-256 |
| --- | --- |
| Wide | `919148abac56ad150cd48e0d85168564a4b2502a59e0cedb736f15c30149f999` |
| Tall | `7c201c6fa9248690201227b60aa7748e0bd1f056ac38b72d199035b8e9ca9a0e` |

A negative control covered a 40 × 400 px slice at the first retained attack on frame 480 only. The test stopped at that frame and reported a displaced accent and a 0.968 normalized error. In a separate muted, 1× Chrome 159 run, each master completed all 780 frames with zero reported drops. The runs used 1280 × 720 and 390 × 844 viewports.

## 成片笔画复查 · Encoded type

启用 `qc.strokes: "all"`，按登记的阅读区间逐帧检查原有母片。横竖版各检查 325 帧、938 个文字框，分别测量 101,211 和 103,622 对笔画及背景采样点。共复查横版 139、竖版 142 张定帧，含此前相同的样张。原有竖版读数停留提示保留。故障副本的 Trim 首字母在 [317,333) 内被抹去，16 帧均命中。原片未发现成组笔画丢失。此检查只比较局部亮度，无法辨认文字或排除全部遮挡。

Across 325 frames per format, all 938 text observations had usable samples. A fault covering the T in Trim in a copy was detected on all 16 affected frames. The portrait hold remains flagged. The unchanged master showed no clustered stroke losses. This localized luma check cannot read the text or establish editorial approval.

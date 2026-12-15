# 审片与复现实测 · Checks and findings

## 标记为何错位 · A marker that missed its target

首轮 40 帧画板没有版面警告，F132 左边的白圈仍切进橙球，右边的白圈悬在橙球上方。使用显示框宽高换算原片坐标，漏掉了 `cover` 裁掉的部分。修正前后的标记位置分别相差约 77 和 54 个设计像素。

At frame 132 the left circle cut into the bead and the right one hovered above it. The first layout pass raised no warning. Using the visible box to map source positions ignored the crop. Correcting it moved the markers about 77 and 54 pixels on the 1920 × 1080 canvas.

[场景代码](scene.js)用 `s.image()` 返回的 `project` 映射原图两个角，恢复完整矩形交给 `shape.follow`。标记半径和箭头终点都留有保护边距。红框和右侧局部使用同一块原图。要复现这种错位，应把测试点放在远离画面正中的位置。

The scene projects the two source corners to recover the full image rectangle for `shape.follow`. It reserves room for the circle and arrow tip. The red rectangle and the detail pane use the same source crop. Test a point away from the center, where a mapping error is easier to see.

## 排除细金边 · Separating orange from gold

绿环上的细金边偶尔与橙球相连，低分辨率色块也会让标记跳动。分析时用 640 × 360 和 360 × 640 两种尺寸。在最大的橙色连通区域里去掉横纵坐标两端各 1% 的样本，再以对称五帧权重平滑球心和直径。

Fine gold edges sometimes joined the orange mask. The two studies are measured at 640 × 360 and 360 × 640. For the largest connected orange area, the script trims one percent from both ends of each coordinate distribution. A symmetric five-frame filter smooths the center and diameter.

[成片检测](check_edit.py)在两个固定区域内重新找橙球，用不同的颜色阈值和 0.5% 边缘剔除率。再用成片中白色弧线的像素拟合圆心，对照两者距离。下表取白弧完全展开的 67 帧，单位为像素。

The encoded movie is measured again in two fixed regions, with a different color threshold and a 0.5 percent trim. White arc pixels supply a fitted center. The table shows its mean distance from the detected bead center across 67 fully drawn frames, in pixels.

| 本机样本 · Local run | 左侧 · Left | 右侧 · Right |
| --- | --- | --- |
| 已修正坐标，尚未平滑 · After coordinate fix | 2.011 | 1.158 |
| 参考原片，平滑后 · Filtered reference | 0.834 | 0.422 |
| 三段以 16 次采样重渲染 · Fresh 16-sample renders | 0.852 | 0.409 |

## 重新生成 · New inputs

默认模式接受三份参考 MP4，重新封装后因摘要变化而拒绝。`--regenerated` 对相同画面重新封装的文件测出了相同轨迹，对从三维场景重新渲染的文件则生成了新轨迹。F132 的两条白线在原片上约为 8.20°、67.22°，本机新渲染约为 8.18°、67.21°。

Default mode accepted the reference files and rejected a remux with different hashes. In `--regenerated` mode that remux gave identical tracks. Rendering all three scenes again produced new tracks. At frame 132 the two image-space angles changed from 8.20° and 67.22° to 8.18° and 67.21°.

还实际测试了缺文件、尺寸错误、片长截断、24 fps、同尺寸同时长黑片、镜像绿环、已有轨迹和已有媒体目录。脚本拒绝了这些输入并保留原有文件。重新拍摄或者改变相机、配色时需要重新定义这些检查。

The script also rejected a missing movie, wrong dimensions, a shortened clip, 24 fps, a black clip with matching geometry and duration, a mirrored study, pre-existing signals and an existing media directory. Earlier files were preserved. Adapt the checks for changed cameras, colors or footage.

## 把成片与源画面对照 · Compare the final edit

- 六段素材共解码 612 帧，合成 480 帧。参考版离线预览约 128 MiB，本机 16 采样版约 168 MiB。Six asset windows decode 612 pictures to produce 480 frames. The local offline previews occupied about 128 MiB and 168 MiB respectively.
- 两版都检查了 F238 到 F286 的 49 帧放大图。将对应原片局部与相邻帧逐一比较，所有放大图均最接近正确的原帧。All 49 enlarged details in both runs were closest to the expected source frame when compared with its immediate neighbors.
- [浏览器测试](check_browser.cjs)逐帧比较正反向画布哈希，再用 64 × 36 分区检查预览与成片的色差。两次本地测试都能连续播放 480 帧。正逆向哈希相同，MP4 播放报告零掉帧。The browser checks found identical canvas hashes in both seek directions, compared a 64 × 36 RGB grid per frame and played each 480-frame MP4 without dropped frames on the test machine.

测试只覆盖本地 Chrome。小尺寸视口不能代表实体手机。压缩、字体、显卡和编解码器版本都可能影响结果。数字检查之后仍应检查字幕出入、投影位置和成片混音。

These tests cover local Chrome. A narrow viewport cannot establish phone performance. Compression, fonts, hardware and codec versions can alter the result. Inspect caption boundaries and the light detail, then listen to the final mix.

## 浏览器终点 · Playback endpoint

在本地 Chrome 中从片尾附近重复播放 36 次，全部到达第 479 帧和 16.000 秒。其中 19 次播放器已经暂停，音频的 `ended` 标志仍为假。浏览器测试因此记录该标志，并独立核对实际播放事件、末帧、控件状态与音频时钟。时钟容差是一个 48 kHz 样本。

In 36 short playback trials near the end, Chrome reached frame 479 and 16.000 seconds each time. In 19 trials, the monitor had paused with the audio element's `ended` flag still false. The browser check logs this flag and independently verifies the playing event, final frame, controls and audio clock within one 48 kHz sample.

按 README 在隔离工作目录重建相同的 16 采样版 MP4 后，单独播放时浏览器报告零丢帧。另一次同时渲染时播放，浏览器报告丢了 2 帧。复测时保留这两种条件，避免把系统负载当成母片缺帧。重新制作三份原片使用本机 Metal，CPU 另抽查 12 帧。未做完整 CPU 重渲。

An isolated run reproduced the 16-sample guide and reported zero dropped frames during standalone playback. A separate run while rendering dropped two frames in Chrome. Both results are retained. Metal rendered the three replacement clips. The CPU check sampled twelve frames.

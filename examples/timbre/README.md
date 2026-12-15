# Timbre 01 · Catch a sound.

**虚构便携录音器发布片 · 26 秒 · 780 帧 · 30 fps · 1920 × 1080 和 1080 × 1920**

给常在路上采集声音的人看。按下一枚橙色开关，记录四个音，剪掉两端的杂声。再听一遍时，听众能认出原来的乐句。让录音器的屏幕、剪辑界面和悬在空间里的波杆接力传递同一段波形。机身上的标记属于虚构产品设定。

A fictional launch film for people who collect sounds on the move. One orange switch captures a four-note phrase. The recorder, editor and sculptural reprise share one measured waveform. The return keeps the melody and rhythm but opens out into a wider stereo arrangement. It is a musical restaging of the cut.

## 分镜 · Shot plan

帧号从 0 起，区间不含末端。The edit uses zero-based half-open frame intervals.

| Frames | 动作与声音 · Action and sound | 验收 · Check |
| --- | --- | --- |
| `[0,120)` | 微距越过刻纹，按钮在第 45 帧压下。A mechanical catch against a low swell. | 金属外圈、按键与机壳分离。The key travels into its recess. |
| `[120,255)` | 镜头退至整机，四个音落在 150、171、195、222。Push into the display. | 屏幕跟着录音增长。The label clears the oncoming device. |
| `[255,390)` | 屏幕放大为编辑器。Close on the same samples, drag the in and out points at 315 and 360. | 头尾裁切不经过主音。Keep all four accents. |
| `[390,540)` | 点击剪切，边角落下，中间伸展。Trim on 420, settle at 450, confirm at 480, press Play at 510. | 原始 121 帧。选区 `[14,114)` 剩 100 帧。The first 14 and last 7 come off. |
| `[540,660)` | 余下波峰伸长变成可扭转的波杆。Repeat the four pitches 390 frames later. | 回放保留间隔 21、24、27 帧。Match the saved clip at 655–656. |
| `[660,780)` | 镜头退回机身，690 帧落下品牌和弦。The last chord dies into the lockup. | 商标、品类与整机分开。Keep the device clear of both lines. |

## 工程 · Project

- [plan.json](plan.json) 定义镜头、文案校对、触点与手柄检查框、18 个声音落点。[score.json](score.json) 含 D4、A4、E4、B4 四音动机与原创按键、敲击和过渡音。
- [product.js](product.js) builds a millimetre-scale signed-distance scene. Camera rays intersect the rounded shell, perforations, record key, level dial and recessed OLED. Procedural textures, focus samples and soft shadows keep the same part visible at different distances. Full HD uses 16 samples per shaded pixel. Use a WebGL 2 browser.
- [scene.js](scene.js) places type against the projected shell, without moving the lettering into the device footprint. [editor.js](editor.js) extends the OLED into an interactive demonstration. Landscape uses a pointer. Portrait uses fingertip contacts, a retained-time ruler and a rotation onto the vertical axis before playback.
- 使用 Alloy 风格，核心动作有 `type.mask`、`type.track`、`cut.match`、`ui.waveform`、`ui.trim`、`ui.cursor`、`ui.gesture`、`audio.pulse`、`audio.reeds`、`fx.shutter`。`surface` 和 `MD.perspective` 提供 WebGL 与二维排版共用的空间变换。声音包络由 48 kHz 合成立体声逐帧计算，显示前做平方根压缩。静音草稿使用示意峰值，审片用有声稿。
- All design, drawings, geometry, shaders and synthesized sounds originate in this project. Fonts resolve locally. No hardware endorsement or external recording is implied.

## 复现 · Reproduce

从仓库根目录运行。先按 [Studio 安装说明](../../skills/motion-director/references/studio.md#local-renderer) 准备工具目录。Use fresh output folders. Keep this edit at 30 fps. When changing the music, update the take boundaries, timing annotations and acceptance tests together.

```sh
SKILL=skills/motion-director
TOOLS="$PWD/renderer-tools"
python3 "$SKILL/scripts/studio.py" render examples/timbre --tools "$TOOLS" --out work/timbre-wide
python3 "$SKILL/scripts/studio.py" render examples/timbre --tools "$TOOLS" --portrait --out work/timbre-tall
python3 tests/verify_timbre.py work/timbre-wide work/timbre-tall
```

[审片与纠错 · Review log](review.md)

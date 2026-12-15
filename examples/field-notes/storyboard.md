# 分镜与实际组件

以成片第 0 帧为起点，所有区间都含起点、不含终点。30 帧等于一秒。三个文件使用原速，未反放。

| 时间 | 成片帧 | 源片与原始帧 | 画面动作 | 声音动作 |
| --- | --- | --- | --- | --- |
| 0 至 2.40 秒 | [0, 72) | `solar-loom.mp4` [0, 72) | 黑页占左，红球靠近蓝环。片名字距收紧，线环舒展，露出「从侧面到圆心」。 | D、A 两个持续音，短促瓷音立起第一拍。 |
| 2.40 至 6.40 秒 | [72, 192) | `landscape.mp4` 与 `portrait.mp4` 各 [0, 120) | 侧看与俯看同步。F80 起画白圈，F92 起画箭头，到 F112 两条线同时指向各自绿环的中心区域。F173 起只看原始运动。 | F72 短击，F80、F84 左右两次轻响，F112 扣合声。 |
| 6.40 至 9.80 秒 | [192, 294) | `solar-loom.mp4` [126, 240)，最后 12 帧留给下一个转场 | 先全景，再把地面框进红线。F209 开始移动分栏，F238 右边铺满同一帧的局部。 | F192 瓷音与底鼓落在换色处。F238 起四枚木槌音从右到左。 |
| 9.80 至 13.40 秒 | [294, 402) | `solar-loom.mp4` [360, 468) | 圆形开口覆盖上一镜。红球沿圆心靠近，F380 前后从左上掠过，字幕带随之退出，亮处留在中央。 | F294 扣合。弓弦持续，气流增强后收住。 |
| 13.40 至 16 秒 | [402, 480) | `solar-loom.mp4` [515, 593) | 正面蓝环和红球在左，黑页移到右边。两行「一排环，」「一只眼。」从 F419 同时完整保留到 F479。 | F402 由瓷音接住画面，最后 22 帧淡出。 |

以 [plan.json](plan.json) 中六个 `assets` 为准。两个绿环片段同时占用 120 帧，蓝环两段在 [294, 306) 同时激活 12 帧。共解码 612 帧素材，合成 480 帧。转场的终点已经由后一个画面完全覆盖。

## 五句原生导览

| 成片帧 | 画面文字 | 阅读速度，字每秒 |
| --- | --- | --- |
| [74, 112) | 从橙球出发，顺着绿环看。 | 9.47 |
| [112, 162) | 左边近乎水平，右边斜向上。 | 7.80 |
| [196, 238) | 再看蓝环脚下。 | 5.00 |
| [238, 292) | 光穿过缝隙，在地上织出亮斑。 | 7.78 |
| [306, 380) | 沿着圆心，往里看。 | 3.65 |

[guide.json](guide.json) 是原稿。Studio 的 `captions.mode = "both"` 负责把同一份画面导览烧录进视频，并写出 SRT 与 VTT。成片已经有字，播放器无需再次挂载外挂字幕。声音只有音乐和动作声。

## 实际调用

| 位置 | 调用 | 工作内容 |
| --- | --- | --- |
| [plan.json](plan.json) | `assets`、`modules`、`captions`、`qc` | 六段视频，按帧加载轨迹和字幕，登记 11 个阅读窗口、4 个运动区、6 个声音动作。 |
| [prepare.py](prepare.py) | FFmpeg 和 Python 标准库 | 先验证三份原片，再从绿环画面测量球心、直径和绿色像素重心。生成的 `signals.js` 只存数字。 |
| [scene.js](scene.js) 的 `cover`、`eye` | `type.track`、`type.mask`、`s.text`、`s.reserve` | 片名收字、遮罩出字、刊头和保护区域。环形小标与十六条变化的椭圆用 Canvas 路径绘制。 |
| `views`、`direction` | `s.image`、`project`、`shape.follow`、`shape.pen` | 先取实际裁切后的坐标，再跟随轨迹画白圈和箭头。给圆周留出保护半径。 |
| `shadow` | `cut.match`、`s.image`、`project`、`s.asset`、`drawImage` | 把全景移动到左侧，将原图从 (820, 605) 开始的 312 × 441 像素按原比例放到右边 624 × 882 的区域。红框由同一块区域的两个对角坐标计算。 |
| `axis` | `cut.iris`、`s.at`、`s.scope` | 12 帧圆形开口从蓝环中心切入，随后逐渐恢复全幅高度。 |
| [score.json](score.json) | Studio 合成器，种子 2703 | 自编 47 个声音事件，包括弓弦、瓷音、低音、木槌和气流。音轨为 48 kHz 双声道。 |

## 三个可核对的位置

1. 成片 F132 对应两段绿环各自的 F60。从球心向绿色像素重心看，两条线分别高于水平线约 8.2°、67.2°。整个第二句期间，左图约 8° 至 18°，右图约 55° 至 67°。这只描述屏幕上的线条方向。
2. 成片 F238 对应蓝环原片 F172。比较左侧红框和右边的放大图，蓝环下沿、地面亮斑和投影轮廓处于同一时刻。
3. 成片 F479 对应蓝环原片 F592。红球落在环心，右下线条也收成带有红点的一圈。结尾两行字共读 61 帧，约 2.03 秒。

## Shot guide in English

Frames start at zero. All ranges exclude the end. Both green studies run at their original speed. The written guide is burned in and also exported as SRT and VTT.

| Output frames | Source frames | Visual action |
| --- | --- | --- |
| [0, 72) | Solar Loom [0, 72) | The title tightens and a line drawing opens into a row. |
| [72, 192) | Both studies [0, 120) | Two arrows start at the beads and point toward the green pixel centroids. Compare their slopes at frame 132. |
| [192, 294) | Solar Loom [126, 240) | A red rectangle marks the light under the rings. The same 312 × 441 source pixels fill a 624 × 882 detail pane. The final 12 source frames overlap the next shot. |
| [294, 402) | Solar Loom [360, 468) | An iris opens along the axis. The red bead passes above the camera as the caption band clears. |
| [402, 480) | Solar Loom [515, 593) | The rings become an eye. The two lines of closing copy remain fully readable together for 61 frames. |

The scene uses `type.track` and `type.mask` for the opening and closing pages. `shape.follow` and `shape.pen` position and draw the guides. `cut.match` moves the wide shot into the left pane and `cut.iris` opens the passage through the rings. The small masthead and sixteen moving ellipses use Canvas paths. A new score follows the cuts and motion.

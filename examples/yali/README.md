# 芽历 · Sprout Journal

**独立上手实测 · 中文竖版 · 9.6 秒 · 1080 × 1920 · 30 fps · 288 帧**

委托是为一款虚构植物图鉴应用做一条手机上静音播放也能看懂的发布片。观众先看到同一盆植物连拍四天，翻开相册后才看见每天的区别。蓝陶盆固定位置，窗光与叶片轻微变化。生长速度是艺术化演示。

A first-time user exercise. An independent production agent started with an extracted Skill, an empty dependency cache and a short brief. The app, leaves, pot, window shadows and shutter sounds are original. Four invented days of growth illustrate the diary feature without promising a botanical growth rate.

## 分镜 · Shot plan

| Frames · start included | 动作 · Action | 声音和验收 · Sound and check |
| --- | --- | --- |
| `[0,120)` | 同一机位，四次快门。Hold the seedling's base and planter while the leaves open. | 18、48、78、108 帧对应快门。Only the finder flashes. Freeze the correct day in each thumbnail. |
| `[120,195)` | 第四张移向右下，前三张从下层展开。Open into a four-day album. | 145、152、159、166 帧抬起相纸。Read all four dates left to right, top to bottom. |
| `[195,288)` | 最后一张铺满，茎叶没有离开盆口。Let the fourth print become the closing window. | 222 帧陶瓷音，228–287 帧保留完整主张。Check both lines for two seconds. |

## 可编辑内容 · Edit

- [plan.json](plan.json) 设片名、按中文逗号分开的两段主张、分镜、声音和文字检查。改文案后同步修改 `qc.reads`。Keep exactly one Chinese comma between the two halves of the message.
- [scene.js](scene.js) draws the camera controls, miniature prints, album and lockup at portrait coordinates. It uses the Studio clock, type measurement, protected rectangles and custom transforms. [garden.js](garden.js) draws the changing plant with fixed exposures for the prints. This example deliberately leaves the visual design in project modules.
- [score.json](score.json) 包含合成的快门、翻纸、拨弦和陶瓷提示音。所有图形、音乐与拟音均为本项目创作，使用本机字体，无需分发媒体文件。
- [审片记录 · Review](review.md) 包括离屏画布跳帧故障、相册调整与后来追加的文字校对。

## 复现 · Reproduce

从仓库根目录运行，先完成 [工具安装](../../skills/motion-director/references/studio.md#local-renderer)。Use a fresh output folder for each build.

```sh
SKILL=skills/motion-director
TOOLS="$PWD/renderer-tools"
python3 "$SKILL/scripts/studio.py" preview examples/yali --out work/yali-proof
python3 "$SKILL/scripts/studio.py" render examples/yali --tools "$TOOLS" --out work/yali-master
```

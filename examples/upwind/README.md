# 逐风 · Upwind

**15 秒 / 450 帧 / 30 fps**　为虚构的帆船周设计一面旗。旗上三个信息分别接管一个镜头。先看“逐风”的切角，顺着两条斜杠找到 27 号，再从帆标切到海上的船。

A regatta identity film. The mark on a flag turns into the silhouette of a yacht. Each format keeps the light sails in the same place across the cut. The closing stripes travel sideways in landscape and down the page in portrait.

![两版剪接的第 209 和 210 帧。下排是修订版。](../../docs/flag-match.jpg)

## 分镜 · The cut

帧号从 0 起，区间不含末端。

| 帧 | 画面与声音 | Check |
| --- | --- | --- |
| `[0,60)` | 全旗入画，第一拍先给风和布。 | Read the angular title as a fold passes through it. |
| `[60,90)` | 贴近旗索，扣环接住短促的金属音。 | The ring follows the hole in the cloth and casts a shadow. |
| `[90,120)` | 放慢布面，穿过“逐”的撇和点。 | A printed edge bends with the weave. |
| `[120,150)` | 红旗把 27 号推近镜头。 | Keep both numerals visible during the reveal. |
| `[150,180)` | 三面旗分开，主旗居中。 | Recompose the flags vertically for portrait. |
| `[180,210)` | 贴近帆标，收住风。 | Match the leading edge, mast and hull of the next frame. |
| `[210,270)` | 先看船影，再放亮海天。镜头绕到船头。 | Reveal paint and reflections after the cut. |
| `[270,345)` | 俯拍三道尾流，橙蓝条带穿过海面。 | Distinguish the boats and the wakes. Check the moving stripe at speed. |
| `[345,450)` | 帆标、中文与英文依次落定，船继续驶过。 | Let the small line settle before the final hold. |

## 从油墨到海面

- [ink.js](ink.js) 把帆标、文字与色条画到一张 3400 × 2000 的平面印版。主标题用[铁蒺藜体](type/thorn.txt)的改名子集，英文用 [Public Sans Black](type/public-black.txt)，小字用 [Kode Mono](type/kode.txt)。改活动名时请同时修改印版、[落版](scene.js)和[文字声明](plan.json)。
- [cloth.js](cloth.js) 在 160 × 94 个网格单元上按时刻求形，沿行控制弧长，再约束相邻点距离。这个模型便于跳帧。风和褶皱由作者编排，未求解流体与织物的全耦合。
- [sky.js](sky.js) 用同一台相机投影旗、环和天空，旗面的阴影遮住下方的织纹。[regatta.js](regatta.js) 建船、帆、舷边与飞沫。[scene.js](scene.js) 管运镜和快门，[score.json](score.json) 管 120 BPM 的配乐与拟音。

## 重建 · Rebuild

从源码根目录运行。先按 [Studio](../../skills/motion-director/references/studio.md#local-renderer) 准备工具。需 Python 3.10+、Node、Chrome 或 Chromium、WebGL 2、FFmpeg 和 ffprobe。每次输出到新目录。Run from the repository root. Keep the project at 30 fps. Both layouts have their own composition. The supplied fonts and notices stay local.

```sh
export SKILL="$PWD/skills/motion-director"
export TOOLS="$PWD/renderer-tools"
python3 "$SKILL/scripts/studio.py" preview examples/upwind --out work/upwind-preview --short-side 540
python3 "$SKILL/scripts/studio.py" render examples/upwind --tools "$TOOLS" --short-side 1080 --out work/upwind/wide
python3 "$SKILL/scripts/studio.py" render examples/upwind --tools "$TOOLS" --short-side 1080 --portrait --out work/upwind/tall
```

打开 `work/upwind-preview/preview.html` 试拖时间线。成片、技术记录和原尺寸样张分别在每个版本的 `master.mp4` 和 `review/` 中。[本片复核记录](review.md) · [跨片检查](../../docs/verification.md#feature-films) · [设计取舍](../../docs/art-direction.md)。

检查布面网格、法线和逆向跳帧可运行 `node tests/upwind.cjs`。要复现八款字的同帧比较，见[试字命令](../../skills/motion-director/references/typography.md#compare-a-shot)。

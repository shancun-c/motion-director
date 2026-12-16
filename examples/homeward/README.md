# 洄游 · Homeward

**16 秒 / 480 帧 / 30 fps**　给水墨短片做一段片头。鱼吻触到一滴墨，纸变成夜里的水。月光越铺越开，水又变回纸。片名落在两条鱼之间。

A vermilion fish touches a drop of ink. A shoal of gold leads to a moon, and the moon opens back into paper. Two fish leave the centre of the frame for an inscription.

## 分镜 · One pool

| 帧 | 画面与声音 | Check |
| --- | --- | --- |
| `[0,30)` | 朱砂鱼俯向纸面的一点墨。 | Keep a visible gap before first contact. |
| `[30,96)` | 一声水滴，涟漪与墨色从鱼吻铺开。 | Trace the ring back to the contact point. |
| `[96,159)` | 大鱼潜走，金色鱼群转入暗部。 | Read their turn against the marbling. |
| `[159,225)` | 水面化出月亮，墨鱼从亮处转身。 | Look for the translucent tail and individual rays. |
| `[225,309)` | 月光吞没深色，朱砂鱼回来。 | Hold the light centre clear. |
| `[309,399)` | 三点水先行，第二个字在 F343 起笔。F393 落印。 | Follow the pressure of the brush. |
| `[399,480)` | 双鱼沿纸边绕行，英文落款收住。 | Check both tails against the title, seal and small type. |

[marble.js](marble.js) 在着色器里让纸和水共享纹路，[shoal.js](shoal.js) 沿弧线组织鱼群。两条主鱼调用 [shape.veiltail](../../skills/motion-director/assets/studio/veiltail.js)。[scene.js](scene.js) 调整轨迹、体长与转身幅度。[配乐](score.json)在水滴和印章前后留出空隙。

**换片名时请留意**　[lettering.js](lettering.js) 的每个控制点含位置和笔压。中文是为“洄游”画的 21 笔，`plan.title` 用作片名记录。若要另一组手写字，请重画路径和保护区域。任意文案可直接从 `studio.py new … --style current` 的[游墨片头](../../skills/motion-director/assets/looks/current.js)开始。英文小字使用 [PreTesto](type/pretesto.txt)。

The two Han characters are original drawn paths. Changing the title field alone leaves that artwork in place. For editable copy, use the Current title study. Recheck the reading window and tail clearance after any change.

## 重建 · Rebuild

从源码根目录运行。先按 [Studio](../../skills/motion-director/references/studio.md#local-renderer) 准备工具。需 Python 3.10+、Node、Chrome 或 Chromium、WebGL 2、FFmpeg 和 ffprobe。每次输出到新目录。Run from the repository root. Keep the project at 30 fps. Both layouts have their own composition. The supplied fonts and notices stay local.

```sh
export SKILL="$PWD/skills/motion-director"
export TOOLS="$PWD/renderer-tools"
python3 "$SKILL/scripts/studio.py" preview examples/homeward --out work/homeward-preview --short-side 540
python3 "$SKILL/scripts/studio.py" render examples/homeward --tools "$TOOLS" --short-side 1080 --out work/homeward/wide
python3 "$SKILL/scripts/studio.py" render examples/homeward --tools "$TOOLS" --short-side 1080 --portrait --out work/homeward/tall
```

打开 `work/homeward-preview/preview.html` 试拖时间线。成片、技术记录和原尺寸样张分别在每个版本的 `master.mp4` 和 `review/` 中。[本片复核记录](review.md) · [跨片检查](../../docs/verification.md#feature-films) · [设计取舍](../../docs/art-direction.md)。

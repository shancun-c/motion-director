# 声迹 · Timbre 01 / Signal

**18 秒 / 540 帧 / 30 fps**　为虚构的口袋录音器剪一支产品片。开头让观众记住一个橙色圆点。按键下沉以后，点变成了波形。保留其中一段，听它变成一束光。

A shorter companion to [Timbre 01](../timbre/README.md). This cut starts with a poster, visits the key and grille at close range, then carries four notes from an OLED into an editor and a moving field of light. The recorded take and the reprise share pitch and timing. The second arrangement adds space and other instruments.

## 分镜 · Four notes

| 帧 | 画面与声音 | Check |
| --- | --- | --- |
| `[0,36)` | 橙色海报，录音器从大字前方经过。 | The machine masks part of the large name by design. |
| `[36,69)` | 键帽沉下、反光移动、指示灯亮起。 | Align the click with F54. |
| `[69,90)` | 沿格栅穿过一排细孔。 | The rim and the interior should read as different depths. |
| `[90,211)` | 收入四个音。D4、A4、E4、B4 的起音分别在 105、126、150、177。 | Read the growing waveform on the device. |
| `[211,315)` | 进编辑区，手柄在 246 和 264 就位，282 确认，取 100 帧。 | The time display changes from 4.03 to 3.33 seconds. |
| `[315,415)` | 四个音在 315、336、360、387 再现。 | Keep the 21, 24 and 27 frame intervals. |
| `[415,540)` | 整机和完整片名回来，450 处落下尾音。 | Check space between the raised number, name and smaller line. |

[recorder.js](recorder.js) 用距离场计算机身、红键、旋钮与格栅，单独绘制屏幕文字。[splice.js](splice.js) 将屏幕投影接到编辑区。[scene.js](scene.js) 读取混音振幅、安排光丝、转场和最终层级。[score.json](score.json) 用木琴和毡槌琴组成四个起音。听到的第二遍有新的配器。

[Space Grotesk Bold](type/space-bold.txt) 负责海报和机身名字，[Regular](type/space-regular.txt) 给产品说明，[Kode Mono](type/kode.txt) 让读数对齐。品牌字和面板文字写在绘制代码中。改编时同步检查 [plan.json](plan.json) 的字符表和阅读区间。无声预览用合成的替代波形，验收要使用有声成片。

## 重建 · Rebuild

从源码根目录运行。先按 [Studio](../../skills/motion-director/references/studio.md#local-renderer) 准备工具。需 Python 3.10+、Node、Chrome 或 Chromium、WebGL 2、FFmpeg 和 ffprobe。每次输出到新目录。Run from the repository root. Keep the project at 30 fps. Both layouts have their own composition. The supplied fonts and notices stay local.

```sh
export SKILL="$PWD/skills/motion-director"
export TOOLS="$PWD/renderer-tools"
python3 "$SKILL/scripts/studio.py" preview examples/signal --out work/signal-preview --short-side 540
python3 "$SKILL/scripts/studio.py" render examples/signal --tools "$TOOLS" --short-side 1080 --out work/signal/wide
python3 "$SKILL/scripts/studio.py" render examples/signal --tools "$TOOLS" --short-side 1080 --portrait --out work/signal/tall
```

打开 `work/signal-preview/preview.html` 试拖时间线。成片、技术记录和原尺寸样张分别在每个版本的 `master.mp4` 和 `review/` 中。[本片复核记录](review.md) · [跨片检查](../../docs/verification.md#feature-films) · [设计取舍](../../docs/art-direction.md)。

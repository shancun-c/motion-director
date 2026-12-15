# 把远方带回来 · Take the journey home

给虚构便携录音器 TIMBRE 01 的 21 秒旅行广告。一个人没有出镜，我们只听到他带回来的东西。按键压下时，手指的位置由邮戳接住。列车带信出发，隧道灯变成一列瓷环，靠近耳边的瓷音把视线带回录音器。最后才读出承诺。

A traveller is present only in the sounds they bring home. The red button becomes a stamp. The moving letter leads to tunnel lights, the lights become ceramic rings and four notes return us to the recorder. Hold the product name until the viewer has seen what it can hold. This cut adapts three original films and adds purpose-built close and wide views of the same recorder.

## 分镜 · Cut sheet

统一 30 fps，区间含首帧，不含结束帧。完整入点、竖版取景、音量和帧偏移见 [edit.json](edit.json)。The listed frame after each source is its in-point.

| 时间轴 · Frames | 素材 · Source | 动作、声音与检查 · Action, cue and test |
| --- | --- | --- |
| [0,45) | 新拍按键 / tall recorder 0 | 压下红键。Keep the button on the incoming seal's axis. |
| [45,99) | Night Post 36 | 戳柄弹起。The click lands on the seal, then the imprint remains. |
| [99,219) | Night Post 90 | 从邮票进入雪湖。Follow the engine and its reflection. Bridge accent on 137. |
| [219,252) | Night Post 302 | 贴近信封标识。One rail knock at 227. Keep both corners in the tall crop. |
| [252,309) | Night Post 335 | 一根梁掠过，车门上的信封换成车厢内的信。Keep the splice continuous through the post. |
| [309,344) | Night Post 492 | 十帧叠化到隧道。Let the railway sound arrive five frames early. |
| [344,414) | Solar Loom 385 | 灯光和瓷环对位。The bead travels past the lens with a ceramic accent on 404. |
| [414,465) | TIMBRE 01 555 | 波杆接住瓷环。Pluck four pitches, left to right. |
| [465,508) | TIMBRE 01 612 | 屏幕合拢。The take locks on 498. Retain the original display and timing. |
| [508,558) | Device pickup 0 | 拉远看清整机。Carry the screen into the new camera move, then reveal the control knob. |
| [558,630) | Title card | 六帧叠化，留足阅读与余音。Read the claim and product name through the last frame. |

## 用到的能力 · Technique

镜头表把两版画面锁在同一音轨上。产品的竖版用单独的原片和补拍，车门和瓷珠用逐镜取景曲线。最后两行调用 `type.mask`。按键与拉远通过 `surface` 相关的 WebGL 绘制路径复用 TIMBRE 01 的参数化模型。末镜以原片保留的 100 个峰值驱动屏幕。

The two cuts share a score. Recorder plates use alternate camera views. The train and bead use separate portrait focus curves. Four dissolves borrow real tails. `type.mask` introduces the closing lines. The recorder shader uses the original recorded envelope to preserve the screen through the last splice. The thin ceramic contact has an ink transient underneath. The isolated railway and paper effects were carried over from Night Post. All other notes are synthesized for this edit.

全片为原创虚构广告，无实拍人物、第三方录音或外部商标素材。素材随各源工程的代码生成，发布前仍需按实际投放场景复核名称与权利。

# 一支会提起的笔 · A pen that lifts

给第一次接触时间序列的观众看一次完整记录。观众应看懂空白和零的区别，最后能指出哪一次有效读数最高。重点留给笔在 13:00 提起的时刻。始终保留“教学模拟”和虚构站名。

A visitor follows one pen along a roll of graph paper. A gap at 13:00 interrupts the trace. The last gesture returns to the largest available reading. The chart says nothing about the height between observations.

| 帧区间 · 30 fps | 画面 · Action | 声音与检查 · Sound and check |
| --- | --- | --- |
| `[0,60)` | 橙色仪表、进纸、笔头校准。The paper feeds as the head travels left. | 先听纸声，再听轮轴。The grid is empty through frame 59. |
| `[60,420)` | 每秒读一次。第六次提笔，缺口两端没有连线。One sample per second. The horizontal spacing follows elapsed time. | 越高的读数对应越高的音区。缺测时只有机械提笔声与翻纸声。A pitched mark never announces an empty field. |
| `[420,450)` | 沿上沿退回峰值，数字读窗保留最后一次记录。Lift the nib without adding a return line. | 掠风从右向左移动。Check the red ring has yet to appear. |
| `[450,540)` | 圈出 20:30 的 1.51 米，笔架让出读数。The maximum is stamped and the head parks clear. | 印章、毡槌琴、瓷音和退杆。Leave the final 41 frames for reading. |

横版把读窗与纸张并排，增加一排有时间间距的孔位。竖版将出处移到右上，读窗移到纸张上方，删去重复孔位。标题用 `type.mask`，曲线用 `chart.trace`，两者都按绝对帧取值。表格和图形均为本项目原创，声音用内置合成器生成。

Landscape places the counter beside the chart and repeats the intervals along a punched index. Portrait stacks the two and removes the redundant index. The data, drawing and sound are original.

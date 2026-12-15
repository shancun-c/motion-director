# 导演手记 · 先高，还是先低？

**教学模拟。** 两条路径分别代表同一时段的两种假设。全部价格为本例编写，没有品种、日期和市场来源。画面只说明用四个数压缩一条路径时会丢掉什么。

## 让眼睛先走两遍

两束光先在标题上、下方走弧线，再落到水平虚线。两边都从左往右读。看第一遍时只跟随光点，看第二遍时盯住右侧正在形成的 K 线。第 216 帧两条线都回到 100，此时甲留下上影，乙留下下影。第 356 帧两边的开、高、低、收逐项对应，最后才允许两根柱合并。

**两套颜色分别回答两个问题。** 甲路径的底色始终是青绿，乙路径始终是珊瑚，折返时也保持原色。柱体颜色表示当前价相对本时段开盘价的位置。高于开盘用金色，低于开盘用淡紫色，等于开盘用白色横线。金色和紫色与路径编号无关。这套教学配色不对应任何真实市场惯例。底部的“现”栏在收盘时改标为“收”。

Keep path identity and candle direction separate. Teal follows A and coral follows B through every reversal. Gold means the latest price is above the open, lilac means below, and a white horizontal stroke means equal. These are choices for the exercise. The two colored traces and the two alternating voices identify paths throughout the film.

## 时间线

帧号从零开始。下表均含两端。

| 帧 | 视觉动作 | 声音安排 |
| --- | --- | --- |
| 0–79 | 先提出疑问。两束光在标题外侧绕行，落到各自开盘位置。 | 两个方向依次发声，轻掠声引向开盘。 |
| 80–159 | 从 100 同时出发，左边先往上，右边先往下。柱只接收已经走过的样本。 | 木琴落在开盘，短拨弦回应路径折返。 |
| 160–275 | 甲到 110，乙到 90。编号 1 靠近各自极值。第 216 帧两条路径同时回到 100。 | 左侧高瓷音，右侧低拨弦。重回开盘价时短音居中。 |
| 276–355 | 甲到 90，乙到 110。编号 2 让顺序可见。此时两边最高、最低相同，现价仍不同。 | 高瓷音移到右侧，低拨弦移到左侧。 |
| 356–395 | 同收 104。两组数字依次同步划线，便于比较。 | 毡槌和弦在中央合奏。 |
| 396–447 | 四个价位间连出水平线，保留对应关系。两根柱对齐并推近。 | 两道弓弦声向中央靠拢。 |
| 448–569 | 单根柱留在右侧，按高度标出高、收、开、低。左侧回放两条已经走完的路径。第 528 帧起留给观众读结论。 | 合并时轻扣，末尾留和弦尾音。 |

## 组件怎样接入

[paths.js](paths.js) 的两个数组只放观测数字。帧号减 80 得样本序号，价格除以 10 才进入图表。以实际时间取前缀可避免将还没出现的最高价或最低价交给当前柱。图中价格域始终是预先选定的 88 到 112。特写同时放大两根柱的尺度。

```js
const ticks = CANDLE_PATHS.A;
const seen = Math.max(0, Math.min(s.frame - 79, ticks.length));
if (seen) {
  const [bar] = s.use("chart.candles", {
    x:759, y:284, w:106, h:528, domain:[88,112],
    values:[], current:ticks.slice(0, seen).map(t => t / 10), p:1,
    body:1, wick:8, up:"#ffda85", down:"#bda8ff", flat:"#f4f5ff"
  });
  s.line(bar.right, bar.closeY, bar.right + 60, bar.closeY, bar.color, 2);
}
```

`p:1` 在这里表示完整呈现已送入的观测。平盘时横线厚度等于影线宽度，数据坐标仍对应真实价位。若手头只有已完成的开高低收，可以直接传入 `values`，无需猜测区间内路径。若改用其他价格、转折帧或分屏尺寸，应同步修改分镜、编号、读数范围及测试。

## 复核方法

- 独立数字核对使用等宽字体的 5 个字符格，连同小数点和可能存在的前导空格一起比较。标定页只绘制十个数字、点和空格。标定页没有读取场景代码、文字布局或成片。
- 在第 80–395 帧逐帧读取两边四价，第 474–569 帧读取放大后的四价。量取柱体、影线、光点和轨迹。第 396–473 帧的淡出、重合与淡入另看连续帧，数字识别不覆盖这段转场。
- 单独回跳时，给两条价格数组装上只读检测，读到后续观测就报错。逐帧比较倒序与正序画布的完整像素摘要。画布一致性和压缩成片上的数值检查分别记录。
- 从解码后的左右声道测量每次落点之后 10 到 260 毫秒内的信号。加 Hann 窗后比较 659.26 Hz、146.83 Hz 或 293.66 Hz 的左右幅度，结合试听确认两个声部何时交换、何时相合。

The proof reads both sets of four values on frames 80–395 and the enlarged candle on 474–569. The transition between those windows is checked visually. The digit masks and geometry thresholds are specific to these type settings, colors and scale. Pitch measurements cover selected accents. Listening, full-frame inspection and device review remain separate activities.

# 涨跌之间 · A Different Base

**中文教学模拟 · 24 秒 · 30 fps · 720 帧 · 1920 × 1080 和 1080 × 1920**

给第一次接触收益率的观众一道心算题。跌去 20% 以后，再涨 20% 能回本吗？把初始值 100 变成一百格，保留底下的八十格，让人亲眼看到两次百分比的分母变了。全片是无费用、无出入金的算术示例，使用虚构数字，页眉持续标明“教学模拟”。

A Chinese explainer for viewers new to percentage changes. A hundred squares become eighty. A 20% rise then adds sixteen, leaving four empty. Rewind to eighty before trying a different rise. This is a hypothetical calculation with no fees or cash flows. The simulation label stays visible throughout.

**结论**　100 × 0.8 × 1.2 = 96。跌后回到 100 所需的涨幅为 (100 − 80) ÷ 80 = 25%。从 96 再回到 100 是另一个问题。

## 分镜 · Shot plan

帧号从 0 开始，区间包含起点，终点是下一镜首帧。Frame intervals exclude the end.

| Frames · 30 fps | 动作与落点 · Action and sound | 验收 · Check |
| --- | --- | --- |
| `[0,105)` | 减号变加号再变问号，纸声中第一行收成题头。The question folds into a headline over three plucked notes. | 先后次序与两个 20% 都读得清。Keep both rates visible together. |
| `[105,255)` | 顶部两排退场，数字向下翻至 80。Descending strings land on frame 195. | 保留八十格。The remaining eighty share a fixed baseline. |
| `[255,405)` | 先标出新基数，再添 16 格。A slightly unresolved chord marks 96. A stamp calls out four empty cells at 375. | “还差 4”只指最后四格。Reconcile the addition and the bracket. |
| `[405,555)` | 倒带，16 格按原路退回。八十格分成四组，每组二十。Rewind to 80 at 435. The division lands at 480 and the chord resolves at 525. | “回到跌后的”随 80 出现。Read 20 ÷ 80 against the newly spaced rows. |
| `[555,720)` | 补齐 20 格，645 帧和弦落稳。End with both outcomes separated by a hairline. | 20% 到 96，25% 到 100。Both paths start from 80. |

## 编辑与复现 · Edit and reproduce

- [plan.json](plan.json) 定义分镜、允许阅读停留、十个声音落点和十二段文字校对。 [scene.js](scene.js) 中横版左算式、右方格，竖版上算式、下方格。两种排版分别设置了标题、数字、括号和对齐尺寸。[score.json](score.json) 用纸声、拨弦、木槌、低音和盖章声组织节奏。
- The main mechanisms are `chart.units`, `chart.bracket`, `type.track`, `type.mask`, `type.stagger`, `type.reel` and `fx.fiber` in the Ledger direction. Keep the exact-copy checks, word problems, unit grid, score and tests in sync when changing the arithmetic. This edit assumes a hundred integer units.
- 原创图形与合成音轨，无外部素材。字体使用系统候选栈，无字体文件打包。Check CJK glyphs and old-style numerals on each rendering machine.

从仓库根目录运行，`TOOLS` 指向已完成 [Studio 安装](../../skills/motion-director/references/studio.md#local-renderer) 的独立工具目录。Use fresh output folders.

```sh
SKILL=skills/motion-director
TOOLS="$PWD/renderer-tools"
python3 "$SKILL/scripts/studio.py" render examples/basis --tools "$TOOLS" --out work/basis-wide
python3 "$SKILL/scripts/studio.py" render examples/basis --tools "$TOOLS" --portrait --out work/basis-tall
python3 tests/verify_basis.py work/basis-wide work/basis-tall
```

[审片与纠错 · Review log](review.md)

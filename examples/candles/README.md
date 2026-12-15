# 先高，还是先低？ · Which came first?

**教学模拟 · 19 秒 · 1920 × 1080 · 30 fps · 立体声**

两条虚构的日内路径都从 100 开始，在 104 结束，最高 110、最低 90。甲先见高，乙先见低。把两根 K 线叠在一起，就能看见四个价格没有记录这两个极值的先后。全片没有真实行情、品种或交易建议。

Two simulated intraday paths share an open of 100, a high of 110, a low of 90 and a close of 104. The first path reaches the high first. The second reaches the low first. Their final candles coincide. No market data or trading advice is involved.

## 预览 · Preview

从仓库根目录运行。安装版可将 `SKILL` 换成安装目录，把 `FILM` 换成这个示例的目录。先用 `library.py` 检查当前版本是否包含 `chart.candles`。每次选新的输出目录。画面按横版分屏设计。

```sh
export SKILL="$PWD/skills/motion-director"
export FILM="$PWD/examples/candles"
export HYPERFRAMES_NO_TELEMETRY=1
python3 "$SKILL/scripts/library.py" show chart.candles
python3 "$SKILL/scripts/studio.py" preview "$FILM" --out candles-preview
```

Open `candles-preview/preview.html` locally. Drag the range, step with the arrow keys, or use Space. Compare `#frame=160`, `#frame=216`, `#frame=276`, `#frame=395` and `#frame=569`. This landscape edit needs no downloaded visual or audio assets.

## 导出 · Render

Use the Studio tools directory containing the pinned Node dependencies. Set `HYPERFRAMES_BROWSER_PATH` to the local Chrome executable. If you need a new tools directory, the Skill’s `studio.py setup --tools renderer-tools` installs it. A render also needs FFmpeg and ffprobe.

```sh
export TOOLS="$PWD/renderer-tools"
python3 "$SKILL/scripts/studio.py" doctor --tools "$TOOLS"
python3 "$SKILL/scripts/studio.py" render "$FILM" --tools "$TOOLS" --out candles-render
```

成片为 `candles-render/master.mp4`。在 `candles-render/review/index.html` 载入同一份 MP4，确认指纹后检查文字、切点与声音。改动后请重新审片。

## 修改 · Edit

| 文件 | 用法 |
| --- | --- |
| [paths.js](paths.js) | 两组原始价格，每项为十分位整数。每轨 277 个样本，依次对应第 80 至 356 帧。 |
| [scene.js](scene.js) | 分屏、标记、两次极值、收盘合并和特写。唯一使用的库组件是 `chart.candles`。 |
| [plan.json](plan.json) | 七个镜头、阅读时段、音画落点和检测范围。 |
| [score.json](score.json) | 原创合成配乐。甲左乙右，极值时交换高低音。 |
| [DIRECTION.md](DIRECTION.md) | 导演手记、颜色含义、完整时间线和校验边界。 |

The regular project inputs are the plan, paths, scene and score. The tests below are optional, film-specific checks. If you change the timing, palette, fonts, framing or prices, review the verification assumptions alongside the drawing.

## 验证 · Verify

```sh
python3 "$FILM/verify.py" candles-render/master.mp4 --tools "$TOOLS" \
  --layout candles-render/layout.json > candles-pixels.json
node "$FILM/seeks.cjs" "$TOOLS" candles-render/composition/preview.html --play > candles-seeks.json
node "$SKILL/scripts/playback.cjs" --tools "$TOOLS" --out candles-playback.json candles-render/master.mp4
```

[verify.py](verify.py) 从原始价格独立计算当前四价，用 [digits.cjs](digits.cjs) 在空白页面标定数字字形，再从 MP4 读回数字、柱体、影线、游标和左右声道。去掉 `--layout` 可只检查成片。数字识别针对本片所用的等宽字体和坐标。换字体或换机器重做时，先检查实际字形。原始母片与另一台机器的字体模板可能不同。

[seeks.cjs](seeks.cjs) compares all 570 full-resolution frames in both directions. During reverse seeks it blocks access to future observations and checks every call to the component. The optional `--play` runs the preview’s local audio clock. The separate playback check uses a muted browser video element. Listen to the exported soundtrack and inspect the actual frames as part of each review.

[审片与修正记录](review.md) · See the original checks, negative controls and playback limits. The full edit includes original graphics, synthetic music, fixed price arrays, no third-party footage and no live data. Sources in this folder are under the repository’s MIT license.

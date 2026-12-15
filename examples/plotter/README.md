# 青屿潮高 · Island Tides

**18 秒 · 540 帧 · 30 fps · 两版 1080p · 原创声轨**

12 条教学模拟记录，11 个读数。横竖两版独立构图，使用同一时钟。青屿站和潮高均属虚构，不能用于航行或实际决策。选择或更新数据请读[输入说明](../../skills/motion-director/references/series.md)。

A demonstration of a single-series data film. The title, readings, sounds and review clock are generated from one small table. All measurements and the station are fictional.

[简报与分镜 · Direction](DIRECTION.md) · [实测与修正 · Review](review.md) · [原始两列 · Source selection](../../skills/motion-director/assets/series/station.csv) · [绘图机构 · Drawing](../../skills/motion-director/assets/series/scene.js) · [生成器 · Generator](../../skills/motion-director/scripts/series.py)

## 复现 · Rebuild

从源码根目录执行。将 `TOOLS` 指向已经[安装的 Studio 工具](../../skills/motion-director/references/studio.md#local-renderer)。仅预览时执行前三行。Every output below uses a new folder or file.

```sh
export SKILL="$PWD/skills/motion-director"
python3 "$SKILL/scripts/series.py" demo --out work/station
python3 "$SKILL/scripts/studio.py" preview work/station --out work/station-proof
python3 "$SKILL/scripts/studio.py" render work/station --tools "$TOOLS" --out work/station-wide
python3 "$SKILL/scripts/studio.py" render work/station --tools "$TOOLS" --portrait --out work/station-tall
python3 "$SKILL/scripts/series.py" check "$SKILL/assets/series/station.csv" \
  --render work/station-wide --out work/plot-wide.json
python3 "$SKILL/scripts/series.py" check "$SKILL/assets/series/station.csv" \
  --render work/station-tall --out work/plot-tall.json
```

Open `work/station-proof/preview.html`, then compare both `master.mp4` movies with their `review/index.html` and the CSV. To exercise the checks, run the optional defect controls below. These only change separate copies.

```sh
python3 tests/verify_series.py --render work/station-wide --out work/plot-controls-wide
python3 tests/verify_series.py --render work/station-tall --out work/plot-controls-tall
```

## 改稿 · Revise

Keep the working export. Use `series.py export work/station --out work/selected.csv` to recover the selected columns, edit the new file and generate a fresh project with `series.py build`. The exposure clock, pitch assignments, display scale, gap flags, reading tests and peak move together. Merge any custom art after regeneration. The graph-specific pixel test assumes the built-in drawing, aspect ratios and ink colors.

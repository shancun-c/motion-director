# Plot a CSV · 数据记录仪

让一支机械笔沿时间轴绘制一列读数。每个采样点保留原始数字，笔尖移动时仍显示上一个真实读数。遇到空值时提笔，最后回到已记录的最高值。横版左右并列，竖版把读数放在记录纸上方。适合单条时间序列的小样本讲解。

## From a table to a film

Set `SKILL` to the installation directory and `TOOLS` to the [local toolchain](studio.md#local-renderer). Run from an empty project directory. The built-in demonstration uses [fictional tide readings](../assets/series/station.csv). It has no navigational or observational value.

```sh
python3 "$SKILL/scripts/series.py" demo --out station
python3 "$SKILL/scripts/studio.py" preview station --out proof
python3 "$SKILL/scripts/studio.py" render station --tools "$TOOLS" --out wide
python3 "$SKILL/scripts/studio.py" render station --tools "$TOOLS" --portrait --out tall
python3 "$SKILL/scripts/series.py" check "$SKILL/assets/series/station.csv" \
  --render wide --out wide-plot.json
```

Open `proof/preview.html` to scrub the scene. The first two commands use only Python and a browser. Check both movies against the source, the [technical review](review.md) and the intended reading time. Add `--lang en` to `demo` or `build` for English labels.

用自己的表格时选定时间列、数值列、单位、标题、出处和数据性质。示例用模拟数据。真实记录用 `--basis observed`，自行核对出处、日期、时区、单位、测量或计算口径。数值空白表示该时刻没有记录。完全缺少一行时，程序不知道那里本该有一次测量。

```csv
日期,读数,备注
2024-02-27,2.00,甲
2024-02-28,-1.10,乙
2024-02-29,,未测
2024-03-01,1.40,丙
2024-03-04,2.00,丁
```

Save this as `reading.csv`, then run the following.

```sh
python3 "$SKILL/scripts/series.py" build reading.csv --time-column 日期 --value-column 读数 \
  --title "温差记录" --unit "℃" --source "示例温室 · 2024" --basis simulated --out logbook
python3 "$SKILL/scripts/studio.py" render logbook --tools "$TOOLS" --out logbook-v1
python3 "$SKILL/scripts/series.py" check reading.csv --time-column 日期 --value-column 读数 \
  --render logbook-v1 --out logbook-check.json
python3 "$SKILL/scripts/series.py" export logbook --out selected.csv
```

## Input contract

- UTF-8 CSV with a header. The two selected names must be distinct and unambiguous. The defaults are `time` and `value`. Each record needs the same number of fields as the header.
- Select a passage of 3–24 rows with at least two numeric observations. Use one clock throughout. Choose strictly increasing `HH:MM` times within one day or real `YYYY-MM-DD` calendar dates. The horizontal position follows elapsed minutes or days. Each observation receives one second of screen time. The intro, return and reading hold together take six more seconds.
- Use signed decimal strings with 1–9 integer digits and up to 6 fractional digits. Put percentages or other units in `--unit`. Leave the value field empty for a missing observation. Zero is a measurement. Check the explicit gaps and any axes spanning zero. Equal highest values select the earliest occurrence. A flat series gets one extra unit of range on each side.
- The record retains the selected strings after whitespace trimming and an SHA-256 of the normalized two-column CSV. An integer scale keeps adjacent decimal values distinct. Other columns, paths, headers and file metadata stay outside the project. The selected values, credit and title are readable in the project and preview. Clear rights to these separately.
- The end mark identifies the highest **recorded** value. The line is a visual guide between adjacent observations. Unobserved extrema and events cannot be inferred from it. Avoid a connected trace where the semantics require categorical counts, cumulative totals, multiple scales or an intraday path the source does not contain.

## Edit or extract

`plan.json` holds the selected rows and resolved chart, timings and reading windows. `score.json` provides a seven-note scale. A gap lifts the pen and replaces the pitched mark with a latch and paper cue. `scene.js` is an editable copy of the plotter drawing. In a source [handoff](handoff.md), run `series.py export` against the unpacked `source/` directory. Edit the exported CSV, then run `build` into a new directory. Reapply any bespoke drawing and sound edits. Editing one derived number in the plan can invalidate the clock, labels, axis, cue pitch and peak.

## Check an export

`check` uses an unmodified Studio render folder with `receipt.json`. It matches the selected data to the plan, verifies hashes for the plan, layout, report and master, checks registered time, value and unit strings, then decodes the MP4. For the default art it looks for blue ink around each revealed mark, premature points, missing joins, marks bridging gaps and the final red ring. It samples the stationary parts of the action and the parked sheet. The pen itself can obscure marks in transit. Clock and geometry are fixed to this treatment.

Use a 16:9 or 9:16 master with short side at least 540. Marks closer than 26 design pixels on the time axis require manual assessment. A changed palette, framing, timing, marker shape or chart domain may require a new test. Findings use one-based data row numbers excluding the header and zero-based frame ranges `[start,end)`.

| Exit | Meaning |
| --- | --- |
| 0 | 图表检查未发现问题。No plot candidates. Check `review_candidates`, regular review and the actual pictures separately. |
| 1 | 有待核实的图表异常。Inspect the JSON ranges and decoded frames, then repair the source and retest. |
| 2 | 输入或适用范围错误。No verdict. Check time order, columns, digest, resolution, edit clock or mark spacing. |

这项检查不会识别所有字形，也无法证明原始数据的真实性。先核实输入，再检查输出。若只需把不均匀的时间间隔用到另一个镜头，可直接使用 [`chart.trace`](library.md) 的 `times` 参数。

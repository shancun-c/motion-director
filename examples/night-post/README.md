# 夜邮 · Night Post

一封信盖上邮戳。顺着邮票上的月亮，贴着一列红色邮车横渡雪湖。旅途在天亮时回到一张邮票。

An overnight letter crosses a frozen valley by rail. The moon on a postage stamp leads to a lake, a passing carriage and a sunrise printed on the return stamp. This original illustrated short runs for **24 s at 1920 × 1080, 30 fps**, with a stereo mix and no spoken dialogue. Designed for landscape.

## 制作 · Make a new cut

使用 [Studio](../../skills/motion-director/references/studio.md) 的工具环境，从仓库根目录运行。预览不依赖渲染器。字体按项目内的字形清单核验，需要额外的 fontTools。若还要做下方可选的图像核对，请用 Python 3.12 创建环境。Use Python 3.12 for the optional [picture checks](../../skills/motion-director/references/study.md). The preview and render need fontTools for the bundled font.

```sh
export SKILL="$PWD/skills/motion-director"
export FILM="$PWD/examples/night-post"
export TOOLS="${TOOLS:-$PWD/renderer-tools}"
python3 -m venv work/night-env
. work/night-env/bin/activate
python -m pip install -r "$SKILL/scripts/font-requirements.txt"
python "$SKILL/scripts/studio.py" preview "$FILM" --out work/night-preview
```

Open `work/night-preview/preview.html`. Drag to a cut, use the arrow keys or link directly to `preview.html#frame=225`. If the tools folder is new, run `python "$SKILL/scripts/studio.py" setup --tools "$TOOLS"` once. Set `HYPERFRAMES_BROWSER_PATH` to a local Chrome executable when needed. Use fresh output paths for subsequent edits.

```sh
python "$SKILL/scripts/studio.py" render "$FILM" --tools "$TOOLS" --workers 3 --out work/night-final
```

可选画面核对 · Optional picture check

```sh
python -m pip install -r "$SKILL/scripts/study-requirements.txt"
python "$FILM/verify.py" work/night-final/master.mp4
```

导出分轨与交接包 · Export the stems and handoff

```sh
python "$SKILL/scripts/sound.py" stems "$FILM/plan.json" "$FILM/score.json" --out work/night-stems
python "$SKILL/scripts/handoff.py" pack "$FILM" --render work/night-final --include-media --out work/night.zip
python "$SKILL/scripts/handoff.py" check work/night.zip
python "$SKILL/scripts/audition.py" "$FILM" --render work/night-final --out work/night-listen
```

试听版打开 `work/night-listen/index.html`，在 `rail-joint` 落点独听音效。选择配乐，调低 5 dB 试试列车声的远近。The [audio desk](../../skills/motion-director/references/sound.md) compares the original mix with the adjusted stems against a silent copy of the picture.

`verify.py` samples landmarks in the actual encoded movie with NumPy and OpenCV. The artwork can render without these two packages. The checks describe this particular cut. Update them when changing the palette, camera or story. Use the [shot plan](DIRECTION.md) and [screening notes](review.md) when reviewing the full result.

## 在哪里改 · Edit map

| File | Responsibility |
| --- | --- |
| [plan.json](plan.json), [scene.js](scene.js) | Edit clock, proof conditions, loading order, graphic matches and girder wipe. |
| [print.js](print.js), [range.js](range.js) | Cached drawing plates, printed stock, color separations, moon and mountains. |
| [letter.js](letter.js), [cabin.js](cabin.js) | Original lettering, postmark, stamp aperture, desk, window, reflections and the travelling pool of light. |
| [train.js](train.js) | Wheel contact schedule, track hardware, camera rig and suspension. |
| [dawn.js](dawn.js) | Tunnel projections, station clock, platform, birds and closing impression. |
| [score.json](score.json) | Frame-based composition, paired wheel noise, stereo movement and room sends. |

画幅短边是 1080 设计单位。第 225 帧先看轮轴，再看铜色接缝。修改速度时一起调整 `railFrames` 和声音事件。片尾两行用 `s.text` 登记，印刷品上的细小装饰字单独看原图。混音分轨从第一个采样对齐，重混时将母带静音。

## Sources and lettering

All paths, artwork, music, sound recipes and the **Night Post Display** subset were created for this project. No external artwork, font outlines, recordings or brand assets are required. The subset contains only the marks needed by the film. It has no general Chinese fallback. See [the lettering license](LETTERING-LICENSE.txt) and [the project license](../../LICENSE).

The contours are in [build_type.py](build_type.py). To check the distributed file with the pinned fontTools, run `python "$FILM/build_type.py" work/night-proof.ttf` and compare it with `night-post.ttf`. If you draw additional characters, update the notice, required characters and the font digest in the plan. Rebuild at the target size and inspect the glyphs again.

# 旅行广告重剪 · Souvenir

21 秒，630 帧，30 fps，1920 × 1080 与 1080 × 1920。详见 [创意和剪接表](DIRECTION.md) 与 [修订和验证](review.md)。

The public example stores the [edit](edit.json) and two original pickup scenes. The recipe needs four earlier exports. An editable handoff of the finished film already has all inputs in `source/`. Use [sequence.py](../../skills/motion-director/references/sequence.md) there to change the edit without recreating the shots.

## 从仓库生成 · Rebuild from the repository

先按 [TIMBRE 01](../timbre/README.md)、[夜邮](../night-post/README.md) 与 [日织](../sculpture/README.md) 的说明生成四个原片。使用完整分辨率。沿用已配置的 `TOOLS` 和 Python 环境。片尾中文需要可显示简体中文的系统字体。下面的输入路径对应各示例的制作命令。空出几 GB 供预览解码帧、成片和审片输出使用。

Use the full-size 30 fps masters. From the repository root run these with the [Studio renderer](../../skills/motion-director/references/studio.md#local-renderer) and a WebGL 2 browser with access to a Simplified Chinese font for the end card. Select new folders each time.

```sh
export SKILL="$PWD/skills/motion-director"
export TOOLS="${TOOLS:-$PWD/renderer-tools}"
python3 examples/souvenir/prepare.py --tools "$TOOLS" --out work/souvenir \
  --recorder work/timbre-wide/master.mp4 --portrait work/timbre-tall/master.mp4 \
  --letter work/night-final/master.mp4 --rings work/solar-v1/solar-loom.mp4
```

先看 `work/souvenir/takes/` 的三次补拍。其中拉远镜头横竖分别拍摄，两版各含六帧给叠化使用。The helper renders the WebGL pickups with [the recorder model](../timbre/product.js), regenerates the original effects stem and copies the required sources. Check the cuts before finishing the film.

```sh
python3 "$SKILL/scripts/studio.py" render work/souvenir/project --tools "$TOOLS" --out work/souvenir-wide
python3 "$SKILL/scripts/studio.py" render work/souvenir/project --tools "$TOOLS" --portrait --out work/souvenir-tall
```

原版对照为可选步骤。在已安装[分析依赖](../../skills/motion-director/scripts/study-requirements.txt)的 Python 3.12 环境中运行。For this optional comparison, reuse the Night Post verification environment or follow [the analysis setup](../../skills/motion-director/references/study.md).

```sh
python3 examples/souvenir/verify.py work/souvenir/project \
  work/souvenir-wide/master.mp4 work/souvenir-tall/master.mp4
```

The optional check expects the original cut points. Its thresholds model these sources, sizes and color conversions. A deliberate recut requires new test expectations. Review pictures, text, continuity and sound independently.

## 修改与交接 · Revise and hand off

在同一目录另存镜头表，保留素材相对路径和原版工程。请使用新文件名。直接改动 `edit.json` 会使原版无法通过交接检查。

Copy the recipe beside the original so relative media paths still resolve. Keep the original `edit.json` unchanged for handoff.

```sh
cp -n work/souvenir/project/edit.json work/souvenir/project/edit-revised.json
```

修改 `edit-revised.json` 后再生成修订版。Edit `edit-revised.json`, then build the revision.

```sh
python3 "$SKILL/scripts/sequence.py" work/souvenir/project/edit-revised.json --out work/revised
```

下面打包原版，含两种画幅的完整素材。交接修订版时同时更换工程、渲染目录和压缩包名。The commands below package the original cut. For a revision use the revised source, its own reviewed render and a fresh archive name.

```sh
python3 "$SKILL/scripts/handoff.py" pack work/souvenir/project --include-media \
  --render work/souvenir-wide --out work/souvenir-wide.zip
python3 "$SKILL/scripts/handoff.py" check work/souvenir-wide.zip
```

# 旅行广告重剪 · Souvenir

21 秒，630 帧，30 fps，1920 × 1080 与 1080 × 1920。详见 [创意和剪接表](DIRECTION.md) 与 [修订和验证](review.md)。

The public example stores the [edit](edit.json) and two original pickup scenes. The recipe needs four earlier exports. An editable handoff of the finished film already has all inputs in `source/`. Use [sequence.py](../../skills/motion-director/references/sequence.md) there to change the edit without recreating the shots.

## 从仓库生成 · Rebuild from the repository

先按 [TIMBRE 01](../timbre/README.md)、[夜邮](../night-post/README.md) 与 [日织](../sculpture/README.md) 的说明生成四个原片。使用完整分辨率。沿用已配置的 `TOOLS` 和 Python 环境。下面的输入路径对应各示例的制作命令。空出几 GB 供预览解码帧、成片和审片输出使用。

Use the full-size 30 fps masters. From the repository root run these with the [Studio renderer](../../skills/motion-director/references/studio.md#local-renderer) and a working WebGL 2 browser. Select new folders each time.

```sh
export SKILL="$PWD/skills/motion-director"
export TOOLS="$PWD/renderer-tools"
python3 examples/souvenir/prepare.py --tools "$TOOLS" --out work/souvenir \
  --recorder work/timbre-wide/master.mp4 --portrait work/timbre-tall/master.mp4 \
  --letter work/night-final/master.mp4 --rings work/solar-v1/solar-loom.mp4
```

先看 `work/souvenir/takes/` 的三次补拍。其中拉远镜头横竖分别拍摄，两版各含六帧给叠化使用。The helper renders the WebGL pickups with [the recorder model](../timbre/product.js), regenerates the original effects stem and copies the required sources. Check the cuts before finishing the film.

```sh
python3 "$SKILL/scripts/studio.py" render work/souvenir/project --tools "$TOOLS" --out work/souvenir-wide
python3 "$SKILL/scripts/studio.py" render work/souvenir/project --tools "$TOOLS" --portrait --out work/souvenir-tall
python3 examples/souvenir/verify.py work/souvenir/project \
  work/souvenir-wide/master.mp4 work/souvenir-tall/master.mp4
```

最后一条是可选的原版对照，需要安装 [分析依赖](../../skills/motion-director/scripts/study-requirements.txt)。The optional check expects the original cut points. Its thresholds model these sources, sizes and color conversions. A deliberate recut requires new test expectations. Review pictures, text, continuity and sound independently.

## 修改与交接 · Revise and hand off

改 `work/souvenir/project/edit.json` 后，使用下面的第一条命令生成修订版。已有成片打包使用匹配的原始工程。压缩包会包含两种画幅的完整素材。

```sh
python3 "$SKILL/scripts/sequence.py" work/souvenir/project/edit.json --out work/revised
```

For delivery use the unchanged source that actually produced the reviewed master. The following commands assume the original edit is still in place. Substitute the revised source and its own new render for a revision.

```sh
python3 "$SKILL/scripts/handoff.py" pack work/souvenir/project --include-media \
  --render work/souvenir-wide --out work/souvenir-wide.zip
python3 "$SKILL/scripts/handoff.py" check work/souvenir-wide.zip
```

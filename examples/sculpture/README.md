# 日织 · Solar Loom

**20 秒 · 1920 × 1080 · 30 fps · 600 帧 · 立体声**

一颗朱红漆珠轻敲钴蓝瓷环。四十片瓷环依次转动，把一束斜射的日光织成会移动的影子。镜头穿过装置，与迎面而来的珠子错身。转身时，刚才走过的长廊已经合成一朵花。

A vermilion bead taps the first of forty cobalt ceramic rings. As they turn in sequence, the gaps weave sunlight into moving shadows. The camera travels through the sculpture. Looking back, the long passage resolves into a rosette.

## 创意与分镜 · Direction and storyboard

这支无字幕的展厅短片给观众一个可以持续追踪的红点。近景先让人看清釉面和接触，远景再交代尺度。俯拍时让波峰跟着珠子折返，穿越时让珠子从镜头上方擦过，最后才揭开轴向构图。尾声给瓷音留出 1.5 秒。

The red point guides the eye through five changes of scale. The window stays fixed in the room so its shadow reveals the depth between plates. A slightly sharp E-flat returns with the bead. The final ceramic note has 1.5 seconds to decay. No text or narration competes with the visual cue.

帧号从 0 开始，下表含各镜头最后一帧。Frame ranges below include both endpoints.

| 镜头 · Shot | 画面与检查 · Picture and check | 声音 · Sound |
| --- | --- | --- |
| `glaze` · 0–119 · 0–4 s | 微距。第 30 帧红珠轻触第一片，退开时留出下沿。Macro contact on frame 30. The lower edge stays clear as the bead recoils. | 单声瓷响，邻片应答。One tap, then replies near frame 90. |
| `relay` · 120–239 · 4–8 s | 斜侧全景。珠子带动波峰向右，地影随瓷环转角张合。Watch the peak travel under the bead and the shadows separate. | 低音进入，弓弦与转轴向右移。Bass enters beneath a rightward bow and axle sound. |
| `tide` · 240–359 · 8–12 s | 俯拍折返。横移跟住红珠，左端降到入口高度。Track the return and keep the bead visible as it drops to the opening. | 瓷音逐级下行，末端起风。Descending notes lead into moving air. |
| `eye` · 360–509 · 12–17 s | 从另一端穿过环孔，第 450 帧附近与珠子错身，第 490 帧已出环回望。Pass the bead around frame 450 and look back from beyond the last plate by 490. | 风声先起，擦镜时重现珠音。Air builds before the bead's note crosses the lens. |
| `solar` · 510–599 · 17–20 s | 后移并收窄视角，第 555 帧首环回正，轻微回弹后稳定。Dolly back and narrow the lens. The front plate reaches vertical at 555 and gently settles. | 和弦展开，留出尾韵。An open chord resolves under one last ceramic strike. |

## 重做一版 · Rebuild

从仓库根目录执行。素材与动作都在本目录的 [分镜](plan.json)、[场景](scene.json) 和 [配乐](score.json) 中。准备 Python 3.10+、支持 C++17 的 `clang++`、含 libx264 和 AAC 的 FFmpeg 及 ffprobe。每轮使用新的输出目录。详见 [空间装置参数](../../skills/motion-director/references/space.md) 和 [合成器](../../skills/motion-director/references/sound.md)。

Run from the repository root with Python 3.10+, Clang C++17, FFmpeg with libx264 and AAC, and ffprobe. Choose a new output directory for each pass. The scene, shot plan and score are editable JSON. Start with the difficult passage at low resolution.

```sh
SKILL=skills/motion-director
PROJECT=examples/sculpture
OUT=work/solar-v1
mkdir -p "$OUT"

python3 "$SKILL/scripts/space.py" "$PROJECT/scene.json" --layout "$OUT/layout.json"
python3 "$SKILL/scripts/review.py" "$PROJECT/plan.json" --layout "$OUT/layout.json"
python3 "$SKILL/scripts/sound.py" render "$PROJECT/plan.json" "$PROJECT/score.json" \
  --out "$OUT/score.wav" --report "$OUT/mix.json"
python3 "$SKILL/scripts/space.py" "$PROJECT/scene.json" --shot eye \
  --backend cpu --width 480 --samples 8 --audio "$OUT/score.wav" --out "$OUT/eye.mp4"
```

以下命令重现本片先出无声母版、再无损复用视频流的流程。画面锁定后可以单独修改配乐。默认在原生 arm64 macOS 上使用 Metal，其他机器走 CPU。可显式加 `--backend cpu`。先用较低采样量估算耗时。

The following commands keep a silent picture master so a revised score can be muxed without another picture render. Automatic selection uses Metal on native arm64 macOS and CPU elsewhere. An explicit `--backend cpu` selects the software path. Budget render time with a low-sample preview first.

```sh
python3 "$SKILL/scripts/space.py" "$PROJECT/scene.json" \
  --samples 128 --out "$OUT/picture.mp4"
ffmpeg -v error -xerror -nostdin -n -i "$OUT/picture.mp4" -i "$OUT/score.wav" \
  -map 0:v -map 1:a -map_metadata -1 -c:v copy -c:a aac -b:a 256k \
  -movflags +faststart "$OUT/solar-loom.mp4"
python3 "$SKILL/scripts/review.py" "$PROJECT/plan.json" "$OUT/solar-loom.mp4" \
  --layout "$OUT/layout.json" --out "$OUT/review" --evidence --step 15 --handles 5
```

只需一个成片文件时，渲染完整场景可直接加 `--audio "$OUT/score.wav"` 并写到新的 MP4。For a one-step export, add that option to the full scene render and skip the separate mux. Check the delivery file against the full plan.

复现放映版时，这台机器的 FFmpeg 8.1 在第一次写入 MP4 时记录了指定的 AAC 峰值码率。放映版是在重新封装后留存的。以下命令直接复制已编码的音视频流，另存一份供比对。先后两份文件的 600 个视频包和 939 个音频包按内容、时间和长度逐一相等。只有重新封装后，文件摘要才与放映版相同。改配乐或换机器请重新审片。

When comparing to the screening edition, one extra stream copy matched its container metadata on this machine. The first mux already had the same video and audio packet payloads, timestamps and durations. Verify any new delivery against its own report. Byte identity across different encoders or GPUs is not guaranteed.

```sh
ffmpeg -v error -xerror -nostdin -n -i "$OUT/solar-loom.mp4" \
  -map 0:v -map '0:a?' -c copy -movflags +faststart "$OUT/screening.mp4"
```

## 改成另一支片 · Recompose

- 先定轮廓。改 `geometry.profile` 和 `aperture`，再调 `pitch` 的开合。检查最窄处是否能让珠子和镜头通过。Shape the silhouette and spacing before animating the camera. Test clearance at the narrowest opening.
- 用 `rotor.keys` 的末列决定波峰何时跟随珠子。改帧数时同步改镜头局部帧、全局轨迹和音效落点。Change the final rotor column for bead tracking. Retime the local camera keys, global tracks and score together.
- 运行 `python3 "$SKILL/scripts/space.py" --init seed --portrait` 可取得另一套四秒竖版工程。The portrait study uses thirteen tapered green discs, a smaller opening and a high moving camera. Omit `--portrait` for the landscape camera.
- [审片记录 · Review log](review.md) 列出逐版问题、取样方法和仍待核验的部分。Read the timecoded findings and evidence limits before drawing conclusions from a technical pass.

[MIT](../../LICENSE) 适用于本项目原创的程序几何、着色代码和合成配乐。The original geometry, shader and synthesized score use the project license. No external models, fonts, footage, recordings or downloaded textures are required.

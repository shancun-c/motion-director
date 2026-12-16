# Sound and rhythm · 声音与节奏

Choose one sound the viewer should remember. Mark the frame of contact, the direction it moves, the pause before the next gesture and the space needed for its tail. Leave room for speech. Audition the mix with the picture and recheck the encoded master.

先确定最重要的声音落点，再用同一份 [plan.json](review.md) 安排配乐。按钮按下时触发短音，掠过镜头的声音要提前开始，把峰值放在经过镜头的瞬间。把转场声和音乐分开听一次，删掉争抢同一动作的提示音。最后听导出的成片。

## Start locally

Set `SKILL` to the installed skill directory. Use fresh output paths. The synth and preview bank need Python 3.10+ only. Importing audio, measuring LUFS and analyzing music also need FFmpeg. The in-memory mixer and analyzer each handle up to five minutes per run.

```sh
python3 "$SKILL/scripts/sound.py" library --out sounds
python3 "$SKILL/scripts/sound.py" render plan.json score.json --out score.wav --report mix.json
python3 "$SKILL/scripts/sound.py" analyze score.wav --fps 30 --peaks --out beats.json
```

`library` writes one audition WAV per voice and `index.json` with bilingual names, relative filenames, tuning, measured sample peaks and durations. `bodySeconds` is the default dry length. `seconds` includes the audition tail. The preview's `gainDb` trims some sustained voices. All built-in sources are synthesized from the project's original code under MIT. No external samples are bundled.

## Cue a picture

Save this as `score.json` beside a 120-frame, 30 fps plan. The swipe crosses the frame near the latch at frame 12. A reply lands on frame 42. Use a plan with audio `required` or `optional`. The Canvas studio reads this file when building a scored project.

```json
{
  "version": 1, "room": 0.22, "fadeOut": 12,
  "events": [
    {"at": 0, "sound": "swipe", "frames": 25, "pan": -0.6, "toPan": 0.4, "gainDb": -12},
    {"at": 12, "id": "lock", "sound": "latch", "gainDb": -3},
    {"at": 42, "sound": "felt", "pitch": ["A3", "B3", "E4"], "frames": 75},
    {"at": [57, 72], "sound": "mallet", "pitch": "E4", "frames": 16, "gainDb": -10}
  ]
}
```

All frame numbers are zero-based and absolute within the movie. Durations and fades are counts of frames. The mixer rounds each edit boundary independently to the nearest sample, including for rates such as `"30000/1001"`. An explicit span must fit. If a default voice runs past the cut, the report marks the event `truncated`. Leave space for the shared room tail.

| Setting | Use |
| --- | --- |
| `version`, `events`, `tracks` | Use version 1 and at least one event or track. Optional `title` and `notes` can explain a motif. |
| Event `sound`, `at`, `id` | Choose a voice ID below and a frame or an array of repeated starts. Use optional IDs to link planned accents to the edit. |
| Event `pitch`, `frames` | Use Hz, a note such as `Bb3` or `F#4`, or up to eight simultaneous pitches. Range 20–3200 Hz. For noise, pitch colors the filter. Omit `frames` for a natural duration. |
| Event `pan`, `toPan`, `reverse` | Position from −1 left to 1 right. Set an end pan for equal-power travel. `reverse: true` reverses the dry voice before panning. |
| Score or event `room`, `seed` | Shared stereo reverb send 0–1, default 0.18. Integer noise seed 0–4294967295, default 0. An event can override either. |
| Event or track `gainDb` | −96 to +24 dB, default 0. A single centered dry synth voice at 0 peaks near −12 dBFS. |
| Score or track `fadeIn`, `fadeOut` | Raised-cosine fades. Imported tracks have a 2 ms minimum edge taper. The master always tapers its last 5 ms or less for a very short cut. |
| Score `ceilingDb`, `targetLufs` | Sample ceiling −30 to −0.1 dBFS, default −2. Optional loudness target −48 to −7 LUFS enables true-peak metering as well. |

| Role | Voice IDs |
| --- | --- |
| Interface · 操作 | `click` selection, `latch` physical lock |
| Travel · 转场 | `swipe` peaks near halfway, `rise` peaks near the end |
| Material · 拟音 | `pivot` decelerating axle, `room` studio air, `paper` page turn, `ink` stamp, `rail` wheel pair, `wind` gust, `drop` rising water tone with two small returns |
| Rhythm · 节奏 | `kick` pressure drop, `brush` brushed backbeat |
| Pitch · 乐器 | `mallet` wood, `ceramic` ringing porcelain, `felt` keys, `bass` rounded low notes, `pluck` damped string, `pad` sustained harmonics, `bow` bowed texture, `reed` bellows |

### A passing train · 夜邮

One `rail` event plays two wheel contacts. Place the first on the joint. The second follows about a fifth of the way through the event. Shorten both `frames` and the time between starts for a faster train. Change `seed` between passes to vary the steel resonance. `wind` swells through the middle of its event. Start it ahead of a crossing and move it with `pan` and `toPan`. A `reed` note takes time to bloom. Let it start a few frames before the felt keys release.

在《夜邮》里，一次 `rail` 会发出前后两次轮轨声。车轮接缝对齐第一声，桥梁遮挡对齐风声最强的位置。片尾让低音 `reed` 提前进入，承接毡槌琴的余音。可沿用前面 120 帧、30 fps 的计划，单独试听下面三条事件。

```json
{
  "version": 1, "room": 0.36, "fadeOut": 9,
  "events": [
    {"at": 0, "sound": "wind", "pitch": 245, "frames": 58, "pan": -0.9, "toPan": 0.9, "gainDb": -9},
    {"at": 15, "sound": "rail", "pitch": 102, "frames": 22, "pan": -0.4, "toPan": 0.2, "seed": 24},
    {"at": 29, "sound": "reed", "pitch": "Db4", "frames": 57, "gainDb": -7}
  ]
}
```

## Mix local recordings

Use only authorized, trusted media. Import standalone WAV, AIFF, FLAC, MP3, AAC/M4A, Ogg, CAF or common movie files. For a playlist, export the selected recording to a single file first so the handoff contains the actual audio. Put the recording inside the score directory or a subdirectory. Retain provenance and usage terms in the project. Add a `tracks` array like this to the score.

```json
[
  {"file": "audio/room.wav", "at": 0, "from": 15, "frames": 120,
   "gainDb": -14, "fadeIn": 6, "fadeOut": 18, "credit": "Original field recording"}
]
```

The track reads the [first audio stream](https://ffmpeg.org/ffmpeg.html#Stream-selection) into a 48 kHz stereo mix. With the default audio clock, `from` skips source material in project frames, measured from the first audio sample even when the track begins later than video. Set `at` to its desired position on the new picture timeline. Both `from` and `at` default to zero. Without `frames`, playback stops at source end or the picture cut. An explicit length needs enough source audio. Multiple tracks sum. Keep speech clear by reducing the music beneath it. Preserve a dry version before editing.

导入影片配音时，`from` 从第一份音频采样起算。如果画面先出现，按需要用 `at` 还原延迟。参考片分析保留原始音画相对位置。

### Keep a movie's sound with its picture · 保留同期声

`clock` defaults to `"audio"`. The first audio sample is frame zero. To reuse the sound from a [Studio clip](studio.md#media), set `"clock":"picture"` on that track. Copy the asset's file, `from` and `frames`, and use its `start` as `at`. All frame counts use the project rate.

```json
{
  "version": 1,
  "tracks": [
    {"file":"media/harbor.mp4","clock":"picture","from":12,"at":6,"frames":72,"role":"effect"}
  ]
}
```

FFprobe reads the first video and audio stream timestamps. A later audio start adds leading silence inside the clip. Earlier sound is trimmed. The adjustment happens at 48 kHz, including offsets shorter than one frame. An explicit duration still needs enough source audio at the tail. Use a standalone local movie with reliable stream starts and a real first video track. Playlists, cover art in place of video and missing timestamps are rejected. Only the initial offset is corrected. Normalize variable-rate footage with timeline gaps or drift before editing.

默认从首个音频样本计时。剪同一部影片的声音和画面时，用 `"clock":"picture"` 从首个画格计时，画面 `start` 对应声音 `at`。在 `mix.json` 里，`audioOffsetSeconds` 和 `audioOffsetSamples` 是原始音频起点减去画面起点，正值表示声音晚到。`paddedSamples` 和 `trimmedSamples` 是应用 `from` 后实际补入的静音和跳过的音频样本数，均按每声道 48 kHz 计算。只校正起点。变帧率素材里的时间戳断口或渐进漂移需另行处理，剪完仍要回看同步点。

## Lower music under narration · 口播自动压低背景

Use a separate, authorized dry voice recording. A phrase script with the same source offset can [seed caption timings](takes.md). A score with no `ducking` object keeps a fixed mix, even with role labels. Add `"ducking": {}` to enable the defaults shown below. This example uses two edits from the same file on a 120-frame plan.

```json
{
  "version": 1,
  "ducking": {"depthDb": 10, "attack": 2, "hold": 6, "release": 12, "thresholdDb": -36},
  "tracks": [
    {"file": "music.wav", "role": "music", "gainDb": -6},
    {"file": "reader.wav", "role": "voice", "at": 12, "frames": 33},
    {"file": "reader.wav", "role": "voice", "from": 50, "at": 75, "frames": 30}
  ],
  "events": [{"at": 20, "sound": "click", "role": "effect", "gainDb": -12}]
}
```

The mixer reads 10 ms stereo RMS windows on the combined `voice` tracks after individual trims, fades and gains. It lowers `music` and its room tails by a positive `depthDb` amount (0–96 dB). The offline fade begins `attack` frames **before** an active window. Music stays low for `hold` frames after activity and recovers over `release` frames. Use nonnegative whole frames. Short gaps keep the stronger reduction. `mix.json` lists half-open `ducking.fullReductionSeconds` intervals including the hold.

Imported files default to `music`. Synth instruments and rhythms default to `music`, other synth voices to `effect`. Override with either role. Only a local recording can be labeled `voice`. Dry voices and effects bypass ducking. Final master fades, ceiling and loudness gain still apply to the whole mix.

口播需单独成轨。检测依靠能量，背景噪声也可能触发。若音乐不回升，先听原始干声，再适当提高 `thresholdDb`，如从 −36 调至 −30 dBFS。若轻声段落漏检，反向调整。缺少口播、没有配乐来源或整段口播都低于门限时，脚本会报错。试听每句开头、句中短停顿和长留白，核对音效是否盖住人声。

## Export aligned stems · 导出分轨

```sh
python3 "$SKILL/scripts/sound.py" stems plan.json score.json --out stems
```

Use a fresh directory. `master.wav` matches `render`. Each audible role gets a full-length, 48 kHz stereo **32-bit float WAV** named `music.wav`, `effect.wav` or `voice.wav`. The extra passes keep room tails, master gain and fades. Music already includes any narration ducking. Keep the sources unchanged until export finishes.

Align the stems at sample zero, mute the master and sum at unity with normalization off. Opposing signals can take a stem above 0 dBFS. Keep the mix in floating point until summed. `mix.json` lists peaks under `stems.files`. `stems.maxErrorLsb` measures the largest absolute difference between the float stem sum and the master, in 16-bit steps. Rounding and strong cancellation can change the result. The command warns above one step.

母带和非静音分轨从零点对齐。重混时先静音母带，各分轨设为 0 dB，关闭自动归一化。分轨沿用母带的增益和淡入淡出，保留了混响，音乐已随旁白压低。替换讲解时，更新原工程里的旁白再导出。单轨峰值可能高于 0 dBFS，请先在浮点环境中相加，避免提前削波。报告里的 `maxErrorLsb` 给出本次重混与 16 位母带的最大采样差。

## Audition

对画面听分轨。先听整首配乐和母带，选一个起落点，再切换分轨确认是哪个声音改变了画面的节奏。

```sh
python3 "$SKILL/scripts/audition.py" island --out listen
python3 "$SKILL/scripts/audition.py" island --render release-wide --out listen-with-picture
```

从工程的 `plan.json` 和 `score.json` 生成离线试听台，直接打开 `index.html`。带画面时需要 Studio 导出目录及其原始收据。脚本检查母带、成片、时间轴和标记，复制一份无声画面，分轨共用一个音频时钟。打开后点击播放。先听原混音 A，用独听确定声音归属，再到 B 调节配乐、音效和人声。选择镜头或落点，打开循环来回听接缝。落点前留约半秒，结束于落点后约一秒半。

Use a trusted project and a new folder. Open the page locally in a modern browser with Web Audio. A plays the source PCM master, prior to MP4 encoding. B sums the audible float stems at the selected levels. Adjusting a channel selects B. A and B share fixed monitor headroom. Use the arrow keys to step, Space to play when the page has focus, and A or B to switch while listening. A cue gives a short lead-in. Loop repeats the selected range with brief fades. It is for comparison rather than seamless looping.

**Save B** exports a 48 kHz stereo 16-bit WAV of the entire timeline, including mutes and solos, without the listening trim. Export stops on clipping or silence. The controls are temporary. Keep the exported WAV and transfer chosen changes to the original project. Existing reverb and ducking are already in the stems. Check loudness, true peak and sync again on the final encode. A separate muted picture follows Web Audio, so the desk cannot establish device latency or final encoded sync.

The output folder embeds full audio, including isolated voice, and any supplied picture. Check rights and privacy before sharing. Memory and disk usage grow with duration and channel count. For a long or sensitive job, audition short local excerpts or use float stems in your editor.

## Check levels and timing

The master WAV is 16-bit stereo at 48 kHz. Without a loudness target the master only attenuates above the sample ceiling. With a target, [FFmpeg loudnorm](https://ffmpeg.org/ffmpeg-filters.html#loudnorm) measures the mix, the script applies a single gain with peak protection, then measures the quantized PCM. Read `integratedLufs` and `truePeakDbtp` in `mix.json`. A `peakLimited` result may fall below the target. Rebalance the strongest transient if needed. For very short or quiet cues that cannot be metered, omit `targetLufs`.

`mix.json` reports scheduled sample positions, imported spans and `framePeaks`. Each value is the maximum absolute left/right mean in one video frame on a 0–1 scale. Opposite phases can cancel. Use it for a waveform, with independent per-channel measurements for level checks. `analyze --peaks` emits the same field after decoding to 48 kHz stereo. Both analyses start at audio sample zero. Account for stream offsets and codec padding when matching an imported movie.

`analyze` estimates attacks from 10 ms changes in energy and high-frequency content. Inspect `onsets` against the actual sound. The inferred `beats` grid can include unplayed beats. A single 50–200 BPM model returns `bpm`, a heuristic `fit` and possible `alternatives`. For `insufficient_attacks` or `no_stable_grid`, BPM is null. Check half-time, double-time, rubato and speech by ear. Use `--fps` to match the edit, default 30.

在 `plan.qc.cues` 中记录可辨认的瞬态，例如 `[{"id":"lock","frame":12,"tolerance":2}]`。用 [review.py 的深度检查](review.md) 复查合成后的 MP4。排程、波形与节拍估计能帮助定位问题，仍需实际听清声源、节奏、尾音和画面之间的关系。把听审方式与局限另记在审片记录中。

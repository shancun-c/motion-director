# Pauses to caption drafts · 从干声起字幕稿

已有单人干声和逐句文稿时，把每个停顿分开的短句写成一行 UTF-8 纯文本，空行忽略。脚本测量能量与停顿，按顺序配对，不识别语音，也不逐词对齐。段数相同仍要逐句听校。

Use a trusted, authorized local recording of one speaker and a matching UTF-8 plain script, one phrase per nonblank line. This optional tool measures pauses and pairs lines in order. It cannot transcribe, check the words or time individual words. Use Python 3.10+ and FFmpeg. Set `SKILL` to the installed skill directory and work beside your [plan](review.md).

```sh
python3 "$SKILL/scripts/takes.py" plan.json dry.wav lines.txt --from 6 --at 12 --out draft
```

Here `--from 6` skips six source frames and `--at 12` places the remaining audio at edit frame 12. Both use the plan rate, defaulting to frame 0. The first audio stream can run up to five minutes after the skip. For [Studio sound](sound.md), use the same placement in `score.json` with a track like `{"file":"dry.wav","role":"voice","from":6,"at":12}`.

| Exit | Result · 结果 |
| --- | --- |
| 0 | `draft/report.json` and editable `draft/captions.json`. Listen through every match. 逐句核对文案和节奏。 |
| 1 | Report only. Counts differ, timing falls outside the edit, or rounding leaves zero frames. 只写实测时间，不猜配、不截断。 |
| 2 | Invalid input or file error. Check the message and use a new folder. 输入有误或写入失败，已有目录不会覆盖。 |

In the report, `sourceStart` and `sourceEnd` are seconds in the original recording. Each segment gives edit frames `[start,end)`, `frames` and frame-aligned `durationSeconds`. Each endpoint rounds independently to the nearest frame, ties forward. Source times are estimates in 10 ms windows. The automatic gate looks for roughly 60 ms of sustained energy that survives smoothing. Background music, long breaths, short or quiet phrases and uninterrupted sound can confuse it.

先看 `report.json` 中每段的原录音起止秒数，再核对从 0 开始的剪辑帧区间，含起点、不含终点。合并了两句时调低 `--pause-ms`，拆得过细时调高，默认 320。强呼吸、背景乐、短促轻声或缺乏明显停顿时可能误判。

- Lower `--pause-ms` to separate closer phrases. Raise it to join short gaps. Default 320 ms.
- `--threshold-db -35` replaces the automatic trigger with a full-band RMS gate from −96 to 0 dBFS. Try this for thin, high-frequency sounds. Raise it for noise, lower it for quiet speech. 高频为主的声音可能被自动过滤，可改用手动门限，越接近 0 越难触发。先复听，再用新目录重跑。

Add `"captions":{"file":"draft/captions.json","mode":"both"}` to `plan.json`. Edit text or frame boundaries in the draft, then export [SRT and WebVTT](captions.md). Preview a Studio project containing `scene.js` with the second command. Standalone export accepts rational rates. Studio uses integer fps.

```sh
python3 "$SKILL/scripts/captions.py" plan.json --out sidecars
python3 "$SKILL/scripts/studio.py" preview . --out preview
```

字幕要留够阅读时间。遇到 `caption_short`，可把该条的 `end` 延至下一句前的空隙，也可手工合并。重新导出，核对首帧、最后可见帧和连续播放效果。

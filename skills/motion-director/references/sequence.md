# Cut to picture · 把现有素材剪成片

用镜头表处理有明确入点的短片。每镜写清观众要看到的动作，在新工程里复查剪接点和声音。适合重剪产品素材、短纪录片和图文混剪。复杂合成、三维模型或自定义图表可先做成独立镜头，或直接写 [Studio 场景](studio.md#author-an-edit)。

## A first edit

Place an authorized landscape clip of at least 96 frames after normalization to 30 fps at `rushes/sea.mp4`. Put this JSON in `rushes/edit.json`. The shot changes at F84, the sound anticipates it by three frames and the dissolve finishes before the words enter.

```json
{
  "title": "归航",
  "style": "press",
  "shots": [
    {"id":"water","frames":84,"expect":"浪花从右向左进入画面",
     "picture":{"file":"sea.mp4","from":6,"credit":"Original camera footage"},
     "portraitLens":[[0,0.68,0.5,1],[52,0.42,0.5,1],[83,0.34,0.5,1]]},
    {"id":"coast","frames":66,"expect":"余音中读完片名","dissolve":6,
     "title":"归航","subtitle":"Homeward"}
  ],
  "score":{"version":1,"events":[
    {"at":{"shot":"coast","offset":-3},"sound":"felt","pitch":"D4","frames":54}
  ]}
}
```

```sh
python3 "$SKILL/scripts/sequence.py" rushes/edit.json --out coast
python3 "$SKILL/scripts/studio.py" preview coast --short-side 540 --out landscape
python3 "$SKILL/scripts/studio.py" preview coast --short-side 540 --portrait --out portrait
python3 "$SKILL/scripts/studio.py" render coast --tools "$TOOLS" --out wide-master
python3 "$SKILL/scripts/studio.py" render coast --tools "$TOOLS" --portrait --out tall-master
```

Follow [renderer setup](studio.md#local-renderer) before exporting. Check `preview.html#frame=83` then advance through the change. The proof is for picture. Check the encoded sound and all [review findings](review.md) before delivery. The scene is editable JavaScript. For a cut with no imported footage, use title cards alone.

## Timing and framing

- `title` and a nonempty `shots` array are required. Default `width`, `height`, `fps` and `style` are 1920, 1080, 30 and `alloy`. Use an integer frame rate. Every shot needs a unique lowercase `id` starting with a letter, a positive integer `frames` and an `expect` describing what to look for.
- Give a shot a `picture`, a `title` or both. Relative `file` paths point at real project files. Use [local stills or short clips](studio.md#media). Video defaults to JPEG frames. Choose `"format":"png"` when preserving alpha. A video's optional `from` counts normalized frames from its first picture. Embedded sound is excluded. Supply a `credit` for each file.
- A shot's `dissolve` of N uses the first N frames of that shot and N **extra** tail frames from the previous source. Frame i in the blend has incoming opacity `(i+1)/(N+1)`. The example needs frames 6 through 95 of the source. The resulting edit has 150 frames. Keep at least one clear frame. Check for accidental shots in the tails. Use a clean cut for matching shapes or texts.
- Optional `lens` or `portraitLens` keys are `[localFrame,u,v,zoom]`. Start at zero and increase frames strictly. For a still, let the action come from the subject, edit or typography. Reframe only when the viewer needs to see a different area. Coordinates run from 0 to 1 across the source. Zoom 1 fills the screen. The subject stays centred until an edge would enter. Monotone curves hold at the ends and reverse without overshooting. A missing portrait curve uses `lens`, then the centre. Pause on fast action before trusting interpolation.
- Supply `"portrait":{"file":"vertical.mp4","from":12,"credit":"Second camera"}` **inside** `picture` to use a native tall take. Keep the action in phase and write the tall curve in that take's coordinates. Optional `keep:[left,top,width,height]` registers one fixed rectangle in source fractions after the dissolve. It cannot follow a moving object. Inspect both crops through the whole transition.
- A one-line `title` and optional one-line `subtitle` sit over a graded lower edge or on a separate card. Their reading windows start after the dissolve and reveal. The compiler flags under half a second or more than 18 visible non-space characters/s across both lines. These are prompts to watch. The [layout and stroke checks](review.md) compare the registered text during the clear interval. Shorten copy or lengthen the shot when needed. Timed [captions](captions.md) and local [fonts](studio.md#local-type) use Studio's own schemas.

## Sound and revisions

Leave out `score` for silence. [Music, effects and voice](sound.md) share one clock. For a clip's own recorded sound declare the same `file` as a track with `"clock":"picture"`, a matching `from`, `frames` and an `at` marker. A portrait picture change never swaps the audio track. Set fades on imported tails.

Absolute frame integers and `{"shot":"coast","offset":-3}` are interchangeable in score `at`, QC cue `frame`, read/region `start` and `end`, and hold/dark/silence ranges. Offsets can cross cuts. An event accepts an array of starts. Duration, source in-points, captions and camera keys stay fixed. Recheck those after changing a cut. A delayed note or a leading ambient sound can connect two very different rooms.

镜头表和用到的素材都会复制到新工程。改过 `coast/edit.json` 后执行 `python3 "$SKILL/scripts/sequence.py" coast/edit.json --out coast-v2`。旧计划会拒绝使用已改的镜头表。手改的 `scene.js`、`plan.json` 和 `score.json` 可以直接渲染，但需要在重新生成的工程中单独合并。检查 [交接清单](handoff.md)，两个画幅的完整素材都会随包交付。

The snapshot copies only declared inputs, including both complete camera originals. Keep the recipe beside them. Regenerate into a new folder after editing it. A hash catches a stale recipe. A rebuild regenerates scene, plan and score, so carry over separate hand edits explicitly. Review rights and unused parts of each source before packing.

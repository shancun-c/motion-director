# Motion Library · 检索、预览与复用

先找与当前镜头动作相符的机制。比较形态、节奏和空间变化，确定观众应该追随什么。只有一个镜头需要“裁剪”时，可以只读 `ui.trim` 的示例。用户不必知道组件名。

## Find a move

Run from a project folder with `SKILL` set to the absolute installation directory.

```sh
python3 "$SKILL/scripts/library.py" list
python3 "$SKILL/scripts/library.py" list 波形 --json
python3 "$SKILL/scripts/library.py" list --group cut
python3 "$SKILL/scripts/library.py" show ui.trim
python3 "$SKILL/scripts/library.py" show ui.trim --code
python3 "$SKILL/scripts/library.py" new ui.trim trim --portrait --lang en
python3 "$SKILL/scripts/studio.py" preview trim --out trim-proof
python3 "$SKILL/scripts/gallery.py" --out gallery
```

Open `gallery/index.html` in a local browser. Search in Chinese or English. Compare the same custom copy across eight treatments, play individual examples with sound, drag or step the timeline, export a real PNG and copy a prompt or shell command. The 3-second component examples and 4-second title scenes use the same drawing code as [Studio](studio.md). The gallery includes 21 synthesized sound sources and previews of the soundtracks. It needs no web server or installed npm packages.

Choose **试字 / Type** to hold a frame and change the letters, compare the system face, search the [font index](typography.md) or copy the command for the current pairing. Only the included faces load locally. The index lists original labels and links.

Search terms are combined. The [index](../assets/library/catalog.json) provides `id`, group prefix, tags, required and optional inputs, drawing source, demo filename, style and score key. Prefer `show ID --code` to loading the entire index. Group names and examples are stable integration points.

| Group | Use when the action is… | Example IDs |
| --- | --- | --- |
| `type` | Revealing a shaped line, staggering glyphs, tightening letter spacing or rolling a figure | `type.mask`, `type.stagger`, `type.track`, `type.reel` |
| `cut` | Following an edge, foreground object or shared rectangle into new content | `cut.iris`, `cut.shutters`, `cut.crossing`, `cut.match` |
| `camera` | Reframing an object or moving multiple planes at different rates | `camera.dolly`, `camera.parallax` |
| `chart` | Revealing recorded points, a baseline change, discrete units, OHLC bars or a comparison span | `chart.trace`, `chart.waterfall`, `chart.units`, `chart.bracket`, `chart.candles` |
| `ui` | Playing a trace, dragging a range, pointing or changing a selection | `ui.waveform`, `ui.trim`, `ui.cursor`, `ui.gesture`, `ui.picker` |
| `shape` | Matching contours, drawing by distance, folding, changing a waveform or replaying a measured path | `shape.morph`, `shape.pen`, `shape.fold`, `shape.phase`, `shape.follow`, `shape.veiltail` |
| `fx` | Lighting a scene, moving particles, reflecting the sky or averaging subframes | `fx.fiber`, `fx.beam`, `fx.gather`, `fx.shutter`, `fx.water`, `fx.snow`, `fx.filaments` |
| `audio` | Scaling a response from recorded peaks or ordering a 3D field of resonators | `audio.pulse`, `audio.reeds` |

## Foreground wipe

Paint the outgoing scene first. For a post, a train door or an object moving close to the lens use `cut.crossing` with an opaque color. `angle` is the direction of travel in radians, measured clockwise from screen right. `width` is the solid part in design units, `soft` the extra shoulder on either edge. Keep `content` in the original composition coordinates. The optional `detail` callback runs clipped to the moving object, centered at its midpoint, with local +x facing the direction of travel. It receives `width` and `length`. The returned center `x,y` is in the original coordinates.

```js
if(s.frame<136)paintExterior(s);
s.use("cut.crossing",{start:116,frames:21,angle:Math.PI+.1,width:280,
  soft:24,color:"#10152c",content:paintInterior,
  detail:(z,{width,length})=>z.rect(-width*.4,-length/2,9,length,"#c78544")
});
```

第 126 帧前景中心经过画幅中央。把掠过的声音对在这一刻。遮切结束前不要安排需要完整读出的句子。遮挡覆盖率和画面衔接仍应查看连续帧。该组件只负责两幅实景之间的揭露，若露出的边缘需要真实散焦，使用景深渲染或额外的图层采样。

## Irregular sampling

For a [CSV selection](series.md) or custom time axis, use `chart.trace` with an optional `times` array. Supply one strictly increasing finite number for every value, including each `null`. The first and last times map to the outermost positions. The reveal progress is a fraction of the elapsed domain. With `values:[7,2,null,9]` and `times:[0,1,3,10]`, the second observation falls at 10% of the width and no line bridges the third. Omit `times` to keep equal spacing.

## Candlesticks · K 线

Use `chart.candles` with a fixed `domain:[low,high]`, the plot rectangle `x,y,w,h`, and closed `values:[{open,high,low,close}]`. With closed bars alone, `p` reveals complete bars in time order. Add `current:[100,103,99,102]` for a forming last bar. History stays visible and the last bar uses the first sample through index `floor(p*(current.length-1))` for progress from 0 to 1. Pass only observations already available and set `p:1` when your project owns the clock. You may then use `values:[]`. The component validates all supplied data before drawing. See `library.py show chart.candles --code` for a three-second example.

固定价格域，按顺序传入已收盘的四价。当前柱从 `current` 的首价开出，高低只统计已经走过的样本。若项目已按帧截取观测前缀，请用 `p:1`。设置 `up`、`down`、`flat` 控制颜色，`body` 是槽宽占比，`wick` 是影线的设计宽度，`guide` 指定最新价水平线的颜色。平盘用横线。返回可见柱数组，包含四价、方向 `kind`、中心 `x`、实体边界 `left/right` 和四个价位的 `openY/highY/lowY/closeY`，均在当前局部坐标系内。最后一根形成中的柱另有观测数 `seen`。

## Water and snow

```js
// Draw the sky and any object that should be reflected first.
s.use("fx.snow",{wind:-78,fall:115,radius:1.6,seed:7,count:420});
s.use("fx.water",{line:.61*s.h,span:.59*s.h,amplitude:15,period:43,cycles:2.4});
s.use("fx.snow",{wind:-225,fall:270,radius:3.4,exposure:.45,seed:19,count:93});
```

- Put the waterline at `line`. Read `span` design units above it, mirror them into `depth` below and limit both to `x,w` if needed. Keep both areas in the same visible canvas. Translate or scale before drawing. Rotate the finished surface only afterwards. `amplitude:0,opacity:1` gives an undisturbed mirror. Tune `period` for the ripple spacing, `cycles` for its travel across the cue and `tint` for the water under it. No earlier frames are sampled. Returned bounds are in backing pixels. The design simulates waves with displaced scan lines. An actual oblique camera reflecting 3D geometry needs a scene renderer.
- `wind` and `fall` are nominal design units per second. `gust` changes the sway, `exposure` is in frames. For an explicit `p`, set `seconds` to the desired travel duration. The same seed, field dimensions and clock preserve flakes across cuts. Use different seeds before and after a foreground object. Each returned point has a center, velocity and radius in design units. It can be outside the clip while wrapping.
- 先画远雪与需要映入水面的对象，再画倒影、遮挡物和近雪。高倍推近时，把倒影烘进完整的离屏画面，再对整幅图运镜。检查水线、画幅边缘、倒序跳帧和低分辨率预览。纸纹最好最后单独印一遍。

## Touch gestures

For a single drag, supply `from:[[x0,y0]]` and `to:[[x1,y1]]` to `ui.gesture`. The two-contact form uses two distinct points at each end. It translates the midpoint, rotates through the shorter angle and interpolates zoom geometrically. Supply `content:(s,state)=>{…}` to draw the transformed map or photo under the contacts. Move a fixed-size label with `state.transform([x,y])` on the returned state after the draw. Use `pressure` from 0 to 1 for the press and `release` from 0 to 1 for the lift ripple. Keep contacts in matching order. See `library.py show ui.gesture --code` for a complete pin and map.

## Compose a shot

`s.use(id,options)` saves the canvas state, draws one component, returns its result and restores the state. Compose back to front. Use the exact demo before changing parameters. The common contract is `start` and `frames` on the absolute timeline, optional `curve` and `hold`. By default the last pose persists. `hold:false` ends drawing at `start+frames`. Explicit `p` takes over progress and visibility. A component can use a callback for its contents.

```js
globalThis.drawFrame = s => {
  const {w,h,theme:t}=s;
  if(s.frame<70)s.use("type.mask",{start:3,frames:22,curve:"glide",text:"清晨",x:w/2,y:h*.56,
    align:"center",size:170,maxWidth:.75*w,weight:650,id:"first"});
  s.use("cut.iris",{start:48,frames:23,curve:"smooth",rim:4,content:layer=>{
    layer.fill(t.ink);
    layer.text("MORNING",w/2,h*.56,{align:"center",color:t.paper,size:128,weight:650,
      maxWidth:w*.8,id:"second",audit:s.frame>=70});
  }});
};
```

For a fully covered source, skip its drawing and layout boxes. For a partially masked line, verify the reveal and the reading interval separately. The visual overlap during a deliberate transition can require a specific exception. Use the [Studio text and layout rules](studio.md#author-an-edit) and log the reason. The frame guard above removes the registered source label after the wipe.

Use `linear` for a measured path, `smooth` or `sine` for symmetric travel, `glide` for a softer start and stop, `release` for quick arrival, `gather` for acceleration, and `settle` for a small overshoot. Pass a function for other curves. If a fast layer judders, try `s.use("fx.shutter",{samples:5,exposure:.5,content:q=>drawRotor(q)})`. Recompute the pose from the callback's fractional `q.frame`, `q.local` or `q.at`. It clamps within the current shot. Keep layers independent. Only the center sample contributes layout boxes. Short exposures preserve text. High sample counts cost CPU and memory. This effect re-evaluates authored geometry. It cannot infer motion between decoded video frames.

`ui.waveform`, `audio.pulse` and `audio.reeds` use `s.peaks` by default. When the project has no score or uses `--silent`, pass a nonempty array of finite amplitudes as `peaks` or skip the effect. The demos provide synthetic data for silent previews. For `ui.waveform`, `first` is inclusive and `last` exclusive. Use `cursor` from 0 to 1 with a `played` color and draw a separate line if needed.

For independent `ui.picker` wheels, pass distinct `id` prefixes such as `hours` and `minutes` so layout checks can identify their row labels. Inside `fx.shutter`, `audio.pulse` reads the peak nearest the current subframe unless you supply an explicit integer `frame`. Set `samples` to an odd number from 1 to 31 and `exposure` to 0–2 frames. Noncentral passes remain outside the text audit.

## Direction system

The eight independent title drawings live in [looks](../assets/looks/index.json). Their typography, colors, layout, motion, transitions and sound guidance live in [styles.js](../assets/studio/styles.js). An individual project copies its actual scene. Read one drawing for the relevant style. Use `s.theme` color and font roles when a scene should inherit a look. A new concept may use fully original drawing code.

| ID | Visual anchor | Motion and sound |
| --- | --- | --- |
| `current` | A vermilion fish and an ink fish turn around a quiet centre | Follow the leading shoulders with a delayed tail. Leave space around the answering drop. |
| `resonance` | A luminous bundle comes into focus on a dark field | Let the first high note brighten the strands. Leave the fine serif strokes in shadow. |
| `alloy` | Macro dial, tight highlights and a geometric wordmark | Settle the mechanism, retain a short latch and one answering chord. |
| `ledger` | Engraved columns, serif title and stepped baseline | Advance discrete observations in sequence. Stop for reading. |
| `press` | Overprinted lettering, a pasted slug and registration star | Stagger the feed and the main word. Use a pair of dry impacts. |
| `nocturne` | Coastal depth planes, a beacon and a book face | Drift against the light, letting a long note carry the shot. |
| `cutout` | Hinged leaves, cast paper shadows and orange slices | Offset the joints and use a small papery landing. |
| `phase` | Oscillating contours around negative space | Modulate a wave and punctuate the open center. |

## Extend deliberately

First keep a new move in a local `plan.modules` file. Register it once with `MD.register("group.action",(s,options,p)=>{ … })`. Document units, valid inputs, pivot, clipping, overlap, terminal pose and sound. Test direct and reverse seeks, first and last frame, adjacent cuts, two aspect ratios and real text. For a contribution to the distributed library, add the reusable implementation to its group's script, create `assets/library/demos/group.action.js`, add a bilingual descriptor and choose or author a score. A new runtime file must be included by `studio.RUNTIME`. Build a new gallery and compare its animation with a real render. Count a mechanism once across colors, timing and directions.

For a new style add a unique role set to `styles.js`, register `MD.look(id,draw)` in `looks/<id>.js`, define both script pairings in [pairs.json](../assets/typebook/pairs.json) and add the copy, visible criterion, score and any justified holds to `looks/index.json`. Verify at both dimensions with new copy, including two lines and fallback fonts. Preserve source rights for every added asset.

## Screening room

Use a collection to show finished films next to the working library. Run `python3 "$SKILL/scripts/gallery.py" --collection films.json --out screening`. Paths in this optional file are relative to the JSON. The generated site uses relative links, so keep the linked files in the same relative locations. Only link trusted local files. The generator validates the list and file locations. Verify the actual timing, captions and media with [review](review.md).

```json
{
  "films": [{
    "id": "signal", "zh": "信号", "name": "Signal",
    "category": "短片", "genre": "Short",
    "detail": "一道线扫过纸面。", "description": "One stroke crosses the paper.",
    "components": ["shape.pen"],
    "versions": [{
      "width": 1920, "height": 1080, "fps": 30, "frames": 120,
      "movie": "wide/master.mp4", "poster": "wide/cover.jpg",
      "review": "wide/review/index.html",
      "chapters": [{"frame": 0, "zh": "落笔", "name": "Stroke"}],
      "notes": [{
        "frame": 60, "image": "wide/f60.jpg", "zh": "转折", "name": "The turn",
        "detail": "笔尖在尖角减速。", "description": "Slow the tip at the bend."
      }]
    }]
  }]
}
```

- Only `movie`, `poster` and four positive integer media fields are required in each version. Use the actual MP4 dimensions, constant frame rate and decoded frame count. Supply `name` and `zh` on versions to override the computed aspect label. Keep labels short. Optional local files include `review`, `sheet`, `compare`, [`recheck`](review.md#recheck-a-revision), [`audition`](sound.md), `preview`, `source` (ZIP) and `log`.
- Add portrait or alternative edits to the same `versions` list. Switching preserves the current time in seconds when possible. Use matching edit clocks for A/B viewing. `#films/signal/2` opens the second cut. Chapter buttons play from a cue. Notes seek and pause near an instant. Use the original PNGs in the review for exact frames.
- Give each optional chapter or note a unique increasing frame within its own list. Use component IDs that actually appear in the shot. The page links those IDs back to working examples.
- Optional film-level `"titleFonts":{"zh":"thorn","en":"public-black"}` chooses included faces for the bilingual film heading. Check coverage in both languages. This changes the programme page only. It cannot change the encoded titles in a movie.
- Optional top-level `looks` can link existing title movies, e.g. `{"press":{"wide":"titles/press.mp4","tall":{"movie":"titles/tall.mp4","source":"titles/source.zip"}}}`. Include `review` alongside `movie` for a separate review page. Those links disappear while trying custom copy.
- Optional top-level `resources` is an array of objects with `name`, `zh`, `description`, `detail` and `file`. Use it for local direction boards, action studies or other supporting pages. It appears below the director's notes in the film section.

中文使用方式。准备影片清单和片头图，按上例把影片、审片页和可选的关键帧路径写在同一份 JSON 中。画幅切换会尽量保留同一播放秒数，点章节播放，点手记暂停。浏览器跳转只用于快速定位，逐帧确认请看原始抽帧。生成后若要移动站点，连同清单链接的文件一起移动并保持相对路径。

For editable deliveries, [verify the MP4s, sample pixels and linked project archives](handoff.md#delivery-index) against this same list.

## Portable screening

制作可整体复制的离线放映目录。默认只带成片、风格片头、封面、公开简介、章节和片中动效的链接，以及 Skill 自带的互动组件、风格和合成声音。需要公开导演手记时才加 `--with-notes`。整个目录可压缩或拷贝，接收方解压后打开 `index.html`。先看新生成的 `collection.json`，复核所有文案和素材的授权范围。

```sh
python3 "$SKILL/scripts/gallery.py" --collection films.json --portable --out viewing
python3 "$SKILL/scripts/gallery.py" --collection films.json --portable --with-notes --out annotated
```

Keep the selected MP4s and JPEG, PNG or WebP images under the folder containing the input JSON. Use relative paths without symlinks or parent traversal. The portable build copies whole files under neutral names. It checks file signatures and retains existing bytes, including embedded metadata, sound, captions and credits. Check the content, permissions and metadata yourself before sharing. Curate the input list first. Every listed version and style movie goes in.

Source packages, review pages, extra resource links, previews, score stems, logs, contact sheets and unknown fields are omitted. Director's note text and images are included only with `--with-notes`. Inspect the result by opening the new `index.html` from a different directory and trying every version. For an editable project use [handoff](handoff.md).

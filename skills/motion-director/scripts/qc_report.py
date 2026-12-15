"""Optional, self-contained review desk. The movie stays in its original location."""
from hashlib import sha256
import json


def prepare(movie, points, audit, picture, sound):
    """Add diagnostic stills without displacing a single requested frame."""
    focus, context = set(), set()

    def focus_on(start, end):
        focus.add(start)
        context.update((start - 1, start + 1, (start + end) // 2, end - 1, end))

    if picture:
        for issue in audit.warnings:
            focus_on(issue["frame"], issue["end_frame"])
        if audit.captions:
            for cue in audit.captions["cues"]:
                context.update((cue["start"], cue["end"] - 1))
        for rule in audit.qc.get("reads", []):
            context.update((rule["start"], rule["end"] - 1))
            if picture.get("strokes"):
                context.add((rule["start"] + rule["end"]) // 2)
        for region in picture["regions"]:
            for span in region["holds"]:
                focus_on(*span)
        reference = picture.get("reference")
        if reference and reference["offset_frames"] is not None:
            for frame in reference["offset_support"]:
                focus.add(frame)
                focus.add(frame + reference["offset_frames"])
        for cue in (sound or {}).get("cues", []):
            focus_on(cue["frame"], cue["frame"] + 1)
            if cue["delta_frames"] is not None:
                actual = cue["frame"] + cue["delta_frames"]
                focus_on(actual, actual + 1)

    base, omitted = len(points), 0
    shots = {s["id"]: s["expect"] for s in audit.plan["shots"]}
    for frame in sorted(focus) + sorted(context - focus):
        if frame in points or not 0 <= frame < audit.total:
            continue
        if len(points) == 2000:
            omitted += 1
            continue
        shot = audit.shot(frame)
        points[frame] = dict(shot=shot, expect=shots[shot])

    digest = sha256()
    with movie.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return dict(page="index.html", log="notes.md", sha256=digest.hexdigest(),
                bytes=movie.stat().st_size, planned_samples=base,
                added_samples=len(points) - base, omitted_samples=omitted)


def write(output, report, layout=None):
    # Report fields include arbitrary titles, filenames and user-supplied IDs.
    # Never interpolate them as markup, attributes or executable JavaScript.
    selected = {s["frame"]: s["file"] for s in report["samples"]}
    guides = {row["frame"]: [[b[k] for k in ("id", "x", "y", "w", "h")] for b in row["boxes"]]
              for row in (layout or {}).get("frames", []) if row["frame"] in selected}
    payload = json.dumps(dict(report, guides=guides), ensure_ascii=False,
                         allow_nan=False).replace("<", "\\u003c")
    page = PAGE.replace("REPORT_JSON", payload)
    (output / "index.html").write_text(page, encoding="utf-8")
    notes = [
        "# Review log", "",
        "Master SHA-256: " + report["evidence"]["sha256"], "",
        "| Review | Status | Evidence |", "| --- | --- | --- |",
        "| Technical gate | " + ("pass" if report["technical_pass"] else "fail")
        + " | [report.json](report.json) |",
    ]
    captions = (report.get("layout") or {}).get("captions")
    if captions:
        label = "External subtitles" if captions["mode"] == "sidecar" else "Burned captions"
        notes.append(f"| {label} | {len(captions['cues'])} cues, check copy and timing | [report.json](report.json) |")
    reads = report.get("reads", [])
    if reads:
        matched = sum(row["status"] == "matched" for row in reads)
        notes.append(f"| Registered text | {matched}/{len(reads)} windows fully matched | [report.json](report.json) |")
    strokes = (report["video_analysis"] or {}).get("strokes")
    if strokes:
        scope = "selected frames" if strokes["mode"] == "sampled" else "all requested frames targeted"
        notes.append(f"| Master stroke samples ({scope}) | {strokes['frames']} frames, {strokes['boxes']} boxes, "
                     f"{len(strokes['outliers'])} suspect boxes | [report.json](report.json) |")
    notes.extend([
        "| Stills, claims and layout | pending | |",
        "| Cut continuity and real-time playback | pending | |",
        "| Listening and action timing | pending | |", "",
        "## Findings", "",
        "Keep intentional holds and false alarms in the log with the reason for acceptance.",
        "Record the revised master's hash and retest the changed shot, its neighbours and the whole film.",
        "", "| Frames [start, end) | Flag | Severity | Observation | Change | Recheck |",
        "| --- | --- | --- | --- | --- | --- |",
    ])
    for item in report["warnings"]:
        frame = item["frame"]
        span = f"{frame}–{item['end_frame']}"
        if frame in selected:
            span = f"[{span}]({selected[frame]})"
        notes.append(f"| {span} | {item['code']} | {item['severity']} | | | |")
    (output / "notes.md").write_text("\n".join(notes) + "\n", encoding="utf-8")


PAGE = r"""<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; media-src blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Motion Director · Frame review</title>
<style>
:root{color-scheme:dark;--paper:#eeede7;--ink:#111313;--dim:#a9aaa6;--line:#393c3a;--accent:#ff9762;
  --mono:"SFMono-Regular",Consolas,"Liberation Mono",monospace}
*{box-sizing:border-box}
body{background:var(--ink);color:var(--paper);max-width:1760px;margin:auto;padding:0 clamp(14px,3vw,60px) 48px;
  font:15px/1.5 "Helvetica Neue","PingFang SC","Noto Sans",sans-serif;overflow-wrap:anywhere}
button,a,summary{color:inherit;font:inherit;cursor:pointer}
button{border:0;padding:0;background:transparent;text-align:left}
button:hover,a:hover,summary:hover{color:var(--accent)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
button:disabled{opacity:.35;cursor:default}
img,video{display:block;width:100%;height:100%;object-fit:contain}
[hidden]{display:none!important}
header,.tools,.heading{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
header{padding:18px 0;border-bottom:1px solid var(--line)}
.mast,small,output,time,.tools a,.tools button{font:12px/1.4 var(--mono);font-variant-numeric:tabular-nums}
.mast{letter-spacing:.12em;font-weight:bold;margin-right:auto}
.mast::before{content:"";display:inline-block;height:12px;width:12px;margin-right:11px;
  background:repeating-linear-gradient(90deg,var(--accent) 0 4px,transparent 4px 7px);vertical-align:-1px}
small{color:var(--dim)}
h1{font:normal clamp(27px,3.4vw,52px)/1.15 Georgia,"Noto Serif SC",serif;margin:0;letter-spacing:-.025em}
.heading{padding:22px 0;align-items:baseline}
.heading small{margin-left:auto}
main{display:grid;grid-template-columns:minmax(0,1fr) minmax(315px,32%);gap:clamp(20px,2.4vw,46px)}
#screen{display:grid;place-items:center;background:#070808;max-height:61vh;overflow:hidden;
  margin-inline:auto;position:relative}
#screen>*{min-height:0;max-height:61vh}
#guides{position:absolute;inset:0;pointer-events:none}
#guides span{position:absolute;border:1px solid #76e6fc;box-shadow:0 0 0 1px #0006}
#guides .safe{border:1px dashed white}
#guides .issue{border:2px solid #ff542e}
#guides .region{border:2px dashed #acff80}
#guides .region.issue{border-color:#ff542e}
#guides .stroke{border:1px solid #412700;outline:2px solid #ffcf47;outline-offset:1px}
.tools{padding:10px 0;border-bottom:1px solid var(--line)}
.tools button{padding:8px 10px;border:1px solid var(--line)}
output{margin-right:auto;color:var(--accent)}
p{margin:10px 0}
aside{overflow:auto;max-height:calc(61vh + 104px);padding-right:6px;scrollbar-color:var(--line) transparent}
#viewer[hidden]+aside{grid-column:1/-1;max-height:none;max-width:90ch}
summary{padding:13px 0;font-weight:600}
details{border-top:1px solid var(--line)}
#reads code,#reads small,#captions code,#captions small{display:block}
#captions code{white-space:pre-wrap}
#captions button{color:var(--accent)}
#reads code,#flags .row span{white-space:pre-wrap}
#reads button{color:var(--accent)}
.row{display:grid;width:100%;grid-template-columns:76px minmax(0,1fr);gap:10px;align-items:baseline;
  padding:10px 0;border-bottom:1px solid #2b2d2c;font-size:14px}
.detail{grid-column:2;width:min(100%,320px);overflow:hidden;overflow:clip;position:relative;background:#070808}
.detail img{position:absolute;max-width:none}
button.row:hover,.row:focus-visible{background:#202322}
time{color:var(--accent)}
.muted,time.minor{color:var(--dim)}
#status{font:12px/1.5 var(--mono);color:#b9e2c4;padding-bottom:14px}
#errors,.alert,#status.alert{color:var(--accent)}
h2{margin:28px 0 14px;font-size:16px;border-top:1px solid var(--line);padding-top:14px;font-weight:600}
#stills{display:grid;gap:14px 8px;grid-template-columns:repeat(auto-fill,minmax(158px,1fr))}
#stills button{border-top:2px solid var(--line);min-width:0}
#stills small{display:block;padding:5px 2px}
#stills :is([aria-pressed=true],button:hover),.tools [aria-pressed=true]{border-color:var(--accent)}
#stills [aria-pressed=true] small{color:var(--accent)}
#stills img{height:auto;background:#070808;aspect-ratio:var(--ratio);max-height:230px}
@media(min-width:1100px){
  .vertical .desk{display:grid;grid-template-columns:28% minmax(0,1fr);gap:2.4vw}
  .vertical main{grid-column:2;grid-template-columns:minmax(0,1fr) minmax(300px,43%)}
  .vertical #sheet{grid-column:1;grid-row:1;overflow:auto;max-height:calc(100vh - 185px)}
  .vertical #stills{grid-template-columns:repeat(3,minmax(0,1fr))}
  .vertical h2{margin-top:0}
}
@media(max-width:860px){
  main{grid-template-columns:minmax(0,1fr);gap:12px}
  aside{max-height:42vh}header,.heading,.tools{gap:8px}
  .heading small{margin-left:0}.heading{padding:14px 0}
  #stills{grid-template-columns:repeat(auto-fill,minmax(103px,1fr))}
}
</style></head>
<body>
<header><strong class="mast">MOTION DIRECTOR / REVIEW</strong><small>Editorial review pending</small>
<a href="report.json">JSON</a><a href="notes.md" download>Review notes ↓</a></header>
<div class="heading"><h1 id="title"></h1><small id="specs"></small></div>
<noscript>Open report.json for measurements and the matching PNG filenames.</noscript>
<div class="desk"><main>
<section id="viewer">
<div id="screen"><img id="still" alt=""><video id="movie" hidden playsinline controls></video>
<div id="guides" hidden aria-hidden="true"></div></div>
<div class="tools">
<button id="prev" aria-label="Previous sample">←</button>
<button id="next" aria-label="Next sample">→</button><output id="time"></output>
<a id="full" target="_blank" rel="noopener">PNG ↗</a>
<button id="grid" hidden aria-pressed="false" title="Safe margins, supplied boxes, motion regions and suspect strokes">Guides</button>
<input id="file" type="file" accept="video/*" hidden><button id="open">Load movie</button>
<button hidden id="toggle">Show still</button>
</div>
<p id="caption"></p>
<small id="hint" role="status">← / → step through sampled frames. Open the matching movie to play it here.</small>
</section>
<aside>
<div id="status"></div><div id="errors"></div>
<details id="flags"><summary></summary></details>
<details id="reads"><summary>Registered text</summary></details>
<details id="captions" hidden><summary>Captions</summary></details>
<details id="shots"><summary>Shot plan</summary></details>
<details id="sound"><summary>First audio track</summary></details>
<details id="layout"><summary>Layout coverage</summary></details>
<details id="regions"><summary>Motion regions</summary></details>
</aside>
</main>
<section id="sheet"><h2 id="count"></h2><div id="stills"></div></section></div>
<script id="report" type="application/json">REPORT_JSON</script>
<script>
'use strict';
const $ = id => document.getElementById(id);
const r = JSON.parse($('report').textContent), samples = r.samples;
const [num, den=1] = r.fps.split('/').map(Number), rate = num/den;
const still = $('still'), movie = $('movie'), strip = $('stills');
const sound = r.audio_analysis, geometry = r.layout, regions = r.video_analysis?.regions || [];
const strokes = r.video_analysis?.strokes, marks = new Map();
for (const item of strokes?.outliers || []) {
  if (!marks.has(item.frame)) marks.set(item.frame,[]);
  marks.get(item.frame).push(item);
}
const guide = $('guides'), grid = $('grid');
const label = f => 'F' + String(f).padStart(4, '0');
const value = n => n === null ? '—' : n;
const text = (parent, tag, content) => {
  const el = document.createElement(tag);
  el.textContent = content;
  parent.append(el);
  return el;
};
let index = 0, showGuides = false;
function overlay(frame) {
  $('full').hidden = !movie.hidden;
  grid.hidden = !movie.hidden || (!geometry && !regions.length);
  guide.hidden = grid.hidden || !showGuides;
  grid.setAttribute('aria-pressed',String(showGuides));
  if (guide.hidden) return;
  guide.replaceChildren();
  function rect(kind,x,y,w,h) {
    const box = text(guide,'span','');
    box.className = kind;
    Object.assign(box.style,{left:x/r.width*100+'%',top:y/r.height*100+'%',
      width:w/r.width*100+'%',height:h/r.height*100+'%'});
  }
  if (geometry) {
    const [left,top,right,bottom] = geometry.safe;
    rect('safe',left*r.width,top*r.height,(1-left-right)*r.width,(1-top-bottom)*r.height);
  }
  const flags = r.warnings.filter(w => !w.code.startsWith('region_') && w.frame <= frame && frame < w.end_frame);
  for (const [id,...box] of r.guides[frame] || []) {
    rect(flags.some(w => w.subjects?.includes(id)) ? 'issue' : 'box',...box);
  }
  for (const region of regions) {
    if (region.start <= frame && frame < region.end) {
      const held = region.holds.some(([a,b]) => a <= frame && frame < b);
      rect(held ? 'region issue' : 'region',...region.rect);
    }
  }
  for (const item of marks.get(frame) || []) rect('stroke',...item.rect);
}
grid.onclick = () => { showGuides = !showGuides; overlay(samples[index].frame); };
function jump(frame) {
  const item = samples.findIndex(s => s.frame === frame);
  if (item < 0) return;
  select(item);
  if ($('screen').getBoundingClientRect().top < 0) $('screen').scrollIntoView();
}
function select(i) {
  if (i < 0 || i >= samples.length) return;
  strip.children[index].setAttribute('aria-pressed','false');
  index = i;
  const s = samples[i];
  overlay(s.frame);
  strip.children[index].setAttribute('aria-pressed','true');
  still.src = $('full').href = s.file;
  still.alt = label(s.frame) + ' / ' + s.shot;
  $('time').textContent = label(s.frame) + '   ' + (s.frame/rate).toFixed(3) + ' s';
  $('caption').textContent = s.shot + '  /  ' + s.expect;
  $('prev').disabled = !i;
  $('next').disabled = i === samples.length-1;
  if (movie.readyState) {
    movie.pause();
    movie.currentTime = s.frame ? (s.frame + .5) / rate : 0;
  }
}
function row(group, frame, description, severity='') {
  const linked = samples.some(s => s.frame === frame);
  const item = text($(group),linked ? 'button' : 'div','');
  item.className = 'row';
  text(item,'time',label(frame)).className = severity;
  text(item,'span',description);
  if (linked) item.onclick = () => jump(frame);
  return item;
}
function detail(item, patch) {
  // Reuse the exact diagnostic still, cropped around the suspect group for small screens.
  const sample = samples.find(s => s.frame === patch.frame);
  if (!sample) return;
  const [x,y,w,h] = patch.rect;
  const [,bx,by,bw,bh] = r.guides[patch.frame]?.find(b => b[0] === patch.id) || [patch.id,x,y,w,h];
  const width = Math.min(r.width,Math.max(210,w+96,h*2));
  const height = Math.min(r.height,Math.max(72,h+32,Math.min(138,bh+24)));
  function origin(point, start, length, size, total) {
    const edge = length+24 <= size ? start+(length-size)/2
      : Math.max(start-12,Math.min(start+length+12-size,point-size/2));
    return Math.max(0,Math.min(total-size,edge));
  }
  const left = origin(x+w/2,bx,bw,width,r.width);
  const top = origin(y+h/2,by,bh,height,r.height);
  const crop = text(item,'span','');
  crop.className = 'detail';
  crop.style.aspectRatio = width + '/' + height;
  const image = text(crop,'img','');
  image.alt = 'Master detail near ' + patch.id + ' at ' + label(sample.frame);
  image.loading = 'lazy';
  Object.assign(image.style,{width:r.width/width*100+'%',height:r.height/height*100+'%',
    left:-left/width*100+'%',top:-top/height*100+'%'});
  image.src = sample.file;
}
$('title').textContent = document.title = r.video;
$('specs').textContent = [r.width + ' × ' + r.height, r.frames + ' fr', (den === 1 ? num : r.fps) + ' fps', r.seconds.toFixed(3) + ' s'].join('   /   ');
$('status').textContent = r.technical_pass ? 'Technical checks passed' : 'Technical checks failed';
if (!r.technical_pass || r.warnings.length) $('status').className = 'alert';
r.errors.forEach(e => text($('errors'),'p',e));
if (!r.technical_pass) text($('errors'),'p','The media scan and still extraction were skipped.');
$('flags').open = !!r.warnings.length;
$('flags').querySelector('summary').textContent = 'Review candidates   /   ' + r.warnings.length;
for (const w of r.warnings) {
  const span = w.end_frame > w.frame + 1 ? ' through ' + label(w.end_frame-1) : '';
  const ink = w.first_ink;
  const counts = ink?.pixels ? ' First sample · ' + ink.faint + ' faint, ' + ink.weak +
    ' weak out of ' + ink.pixels + ' core pixels.' : '';
  const patch = w.code === 'stroke_loss' && marks.get(w.frame)?.find(p => w.subjects.includes(p.id));
  const loss = patch ? ' First sample · ' + patch.lost + '/' + patch.nearby +
    ' nearby pairs affected.' + (samples.some(s => s.frame === w.frame)
      ? ' Use Guides for the yellow outline.' : ' Extract this frame manually.') : '';
  const item = row('flags',w.frame,w.severity + span + ' · ' + w.message + counts + loss,w.severity);
  if (patch) detail(item,patch);
}
if (!r.warnings.length) $('flags').hidden = true;
if (r.evidence.omitted_samples) text($('errors'),'p',r.evidence.omitted_samples + ' diagnostic frames omitted by sample cap.');
if (geometry?.captions) {
  const panel=$('captions'),track=geometry.captions;
  const external=track.mode==='sidecar';
  panel.hidden=false;
  panel.querySelector('summary').textContent = 'Captions  /  ' + track.cues.length + '  ·  ' + track.mode;
  text(panel,'small',external
    ? 'External cues. Open the sidecar in the intended player to check text and timing.'
    : 'Rows in the source layout. Browser line breaks may differ. Check the master for visibility.');
  for (const cue of track.cues) {
    const item=text(panel,'p','');
    text(item,'span',cue.id + ' · ');
    for (const frame of new Set([cue.start,cue.end-1])) {
      if (frame!==cue.start) text(item,'span',' – ');
      if (samples.some(s=>s.frame===frame)) text(item,'button',label(frame)).onclick=()=>jump(frame);
      else text(item,'strong',label(frame));
    }
    const state=external?'sidecar':cue.matched+'/'+(cue.end-cue.start)+' matched';
    text(item,'span',' · '+state).className=external||cue.status==='matched'?'':'alert';
    text(item,'code',cue.text);
  }
}
const reads = r.reads || [];
$('reads').hidden = !reads.length;
if (reads.length) {
  const matched = reads.filter(c => c.status === 'matched').length;
  $('status').textContent = (r.technical_pass ? 'Media checks passed' : 'Media checks failed') +
    ' · Source text windows fully matched ' + matched + '/' + reads.length;
  if (strokes) $('status').textContent += ' · Master stroke samples in ' + strokes.frames +
    ' frames, ' + strokes.outliers.length + ' suspect boxes';
  $('reads').open = matched < reads.length || r.warnings.some(w => w.code.startsWith('stroke_'));
  text($('reads'),'small',samples.length
    ? 'Exact strings in the source layout. Check the actual glyphs and visibility in the PNGs.'
    : 'Source layout only. Check the actual glyphs and visibility after fixing the media errors.');
  if (strokes) {
    const scope = strokes.mode === 'sampled' ? 'Selected master frames' : 'All requested master frames targeted';
    text($('reads'),'p',scope + ' · ' + strokes.frames + ' frames checked · ' + strokes.outliers.length +
      ' suspect boxes. These contrast samples cannot identify characters.');
  }
  for (const [i,c] of reads.entries()) {
    const item = text($('reads'),'p','');
    const windowFrames = [c.start, c.end-1];
    if (strokes) windowFrames.splice(1,0,Math.floor((c.start+c.end)/2));
    for (const frame of new Set(windowFrames)) {
      if (frame !== c.start) text(item,'span',strokes ? ' · ' : '–');
      if (samples.some(s => s.frame === frame)) {
        text(item,'button',label(frame)).onclick = () => jump(frame);
      } else {
        text(item,'strong',label(frame));
      }
    }
    text(item,'span',' · ' + c.id + ' · ' + c.status).className = c.status === 'matched' ? '' : 'alert';
    text(item,'code',c.text);
    text(item,'small',c.checked + '/' + (c.end-c.start) + ' checked · ' + c.matched + ' matched · ' +
      c.missing + ' missing · ' + c.mismatched + ' different');
    if (c.unchecked.length) text(item,'small','Layout gaps · ' + c.unchecked.length + '. See report.json for all ranges.');
    if (strokes) {
      const probe = strokes.windows[i];
      text(item,'small','Master stroke coverage · ' + probe.checked +
        '/' + (c.end-c.start) + ' frames. Exact ranges in report.json.');
      if (probe.unchecked.length) text(item,'small','Incomplete stroke samples · ' +
        probe.unchecked.length + ' gaps in requested frames.').className = 'alert';
    }
  }
}
$('sound').hidden = !sound;
if (sound) {
  text($('sound'),'p',value(sound.integrated_lufs) + ' LUFS   /   ' + value(sound.true_peak_dbtp) + ' dBTP');
  text($('sound'),'p','Start ' + sound.start_offset_seconds + ' s   /   End ' + sound.end_offset_seconds + ' s relative to video');
  for (const c of sound.cues) row('sound',c.frame,c.id + ' · ' + c.status + (c.delta_frames === null ? '' : ' · Δ ' + c.delta_frames + ' fr'));
}
$('layout').hidden = !geometry;
if (geometry) text($('layout'),'p',geometry.boxes + ' supplied boxes over ' + geometry.frames + '/' + geometry.total_frames + ' frames. Inspect type and masks on the final picture.');
for (const [id, face] of Object.entries(geometry?.fonts || {})) {
  const missing=face.missing.slice(0,10).map(cp=>'U+'+cp.toString(16).padStart(4,'0').toUpperCase());
  text($('layout'),'p',id+' · '+face.measured_frames+' frames measured · '+
    (missing.length ? 'missing mappings '+missing.join(' ') : 'no missing mappings observed')+
    '. Check glyph shapes and spacing.');
}
if (geometry?.ink_boxes !== undefined) text($('layout'),'p',geometry.ink_boxes +
  ' source boxes measured for contrast · ' + geometry.ink_unknown_boxes +
  ' unmeasurable. Check the encoded picture separately.');
const ref = r.video_analysis?.reference;
if (ref) text($('layout'),'p',ref.frames + ' source grids compared · ' + ref.outliers.length +
  ' whole-frame differences · ' + ref.box_outliers.length + ' local box differences · largest mean channel error ' +
  ref.max_mae_8bit + ' / 255');
$('regions').hidden = !regions.length;
for (const b of regions) {
  text($('regions'),'p',b.id + ' · ' + b.holds.length + ' holds exceeding ' + b.max_hold_frames + ' fr · rectangle ' + b.rect.join(', '));
  for (const [start,end] of b.holds.slice(0,20)) row('regions',start,b.id + ' · ' + (end-start) + ' frames');
  if (b.holds.length > 20) text($('regions'),'small','First 20 shown. See report.json for all ranges.');
}
$('sheet').hidden = $('viewer').hidden = $('shots').hidden = !samples.length;
$('shots').open = !r.warnings.length;
$('count').textContent = samples.length + ' sampled frames' + (r.evidence.added_samples ? '  ·  ' + r.evidence.added_samples + ' diagnostic' : '');
if (samples.length && r.width < r.height) document.body.classList.add('vertical');
document.body.style.setProperty('--ratio',r.width + '/' + r.height);
$('screen').style.aspectRatio = 'var(--ratio)';
samples.forEach((s,i) => {
  if (!i || samples[i-1].shot !== s.shot) row('shots',s.frame,s.shot + ' · ' + s.expect);
  const btn = text(strip,'button','');
  const img = text(btn,'img','');
  img.alt = s.shot;
  img.loading = 'lazy';
  img.src = s.file;
  text(btn,'small',label(s.frame));
  btn.onclick = () => jump(s.frame);
});
select(0);
$('prev').onclick = () => select(index-1);
$('next').onclick = () => select(index+1);
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target === movie) return;
  if (e.key === 'ArrowRight') select(index+1);
  if (e.key === 'ArrowLeft') select(index-1);
});
$('open').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  const hint = $('hint');
  hint.textContent = 'Checking the master locally…';
  try {
    if (file.size !== r.evidence.bytes) throw Error('Choose the movie used for this report.');
    const hash = await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
    const hex = Array.from(new Uint8Array(hash),n => n.toString(16).padStart(2,'0')).join('');
    if (hex !== r.evidence.sha256) throw Error('This file differs from the reviewed master.');
    movie.onloadedmetadata = () => {
      hint.textContent = 'SHA-256 verified. Browser seeks are approximate. Use PNGs for exact frames.';
      $('toggle').hidden = movie.hidden = false;
      $('open').hidden = still.hidden = true;
      select(index);
    };
    movie.onerror = () => { hint.textContent = 'Unsupported video. Play it in a local player.'; };
    movie.src = URL.createObjectURL(file);
  } catch (e) { hint.textContent = 'Could not verify the master. ' + e.message; }
};
$('toggle').onclick = () => {
  movie.pause();
  still.hidden = movie.hidden;
  movie.hidden = !movie.hidden;
  $('toggle').textContent = movie.hidden ? 'Show movie' : 'Show still';
  const frame = Math.floor(movie.currentTime*rate);
  select(samples.reduce((a,s,i) => Math.abs(s.frame-frame) < Math.abs(samples[a].frame-frame) ? i : a,0));
};
movie.ontimeupdate = () => {
  if (movie.hidden) return;
  const frame = Math.min(r.frames-1,Math.floor(movie.currentTime*rate));
  const shot = samples.reduce((last,s) => s.frame <= frame ? s : last,samples[0]);
  $('time').textContent = '≈ ' + label(frame) + '   ' + movie.currentTime.toFixed(3) + ' s';
  $('caption').textContent = shot.shot + '  /  ' + shot.expect;
};
</script>
</body></html>
"""

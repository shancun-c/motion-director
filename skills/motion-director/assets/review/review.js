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
interfaceLabels();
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
  showNote();
  if (movie.hidden) $('time').href = '#frame='+s.frame;
  else $('time').removeAttribute('href');
  const thumb = strip.children[index], sheet = $('sheet');
  thumb.setAttribute('aria-pressed','true');
  if (sheet.scrollHeight>sheet.clientHeight) {
    const dy = thumb.getBoundingClientRect().top-sheet.getBoundingClientRect().top;
    if (dy<0 || dy+thumb.offsetHeight>sheet.clientHeight) sheet.scrollTop += dy-(sheet.clientHeight-thumb.offsetHeight)/2;
  }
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
  if (Array.isArray(description)) bilingual(item,'span',...description);
  else text(item,'span',description);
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
const project = JSON.parse($('project').textContent).trim();
$('title').textContent = document.title = project || r.video;
$('specs').textContent = (project ? r.video+'   /   ' : '') + [r.width + ' × ' + r.height, r.frames + ' fr', (den === 1 ? num : r.fps) + ' fps', r.seconds.toFixed(3) + ' s'].join('   /   ');
bind($('status'),r.technical_pass ? '技术检查通过' : '技术检查失败',
  r.technical_pass ? 'Technical checks passed' : 'Technical checks failed');
if (!r.technical_pass || r.warnings.length) $('status').className = 'alert';
r.errors.forEach(e => text($('errors'),'p',e));
if (!r.technical_pass) bilingual($('errors'),'p','已跳过媒体分析和静帧提取。','The media scan and still extraction were skipped.');
$('flags').open = !!r.warnings.length;
bind($('flags').querySelector('summary'),'待复查   /   '+r.warnings.length,'Review candidates   /   ' + r.warnings.length);
for (const w of r.warnings) {
  const span = w.end_frame > w.frame + 1 ? ' through ' + label(w.end_frame-1) : '';
  const ink = w.first_ink;
  const counts = ink?.pixels ? ' First sample · ' + ink.faint + ' faint, ' + ink.weak +
    ' weak out of ' + ink.pixels + ' core pixels.' : '';
  const patch = w.code === 'stroke_loss' && marks.get(w.frame)?.find(p => w.subjects.includes(p.id));
  const loss = patch ? ' First sample · ' + patch.lost + '/' + patch.nearby +
    ' nearby pairs affected.' + (samples.some(s => s.frame === w.frame)
      ? ' Use Guides for the yellow outline.' : ' Extract this frame manually.') : '';
  const range = span ? ' 至 '+label(w.end_frame-1) : '';
  const issue = (flagNames[w.code] || w.code) + range + ' · ' + ({major:'重要',minor:'轻微'}[w.severity] || w.severity);
  const advice = patch && samples.some(s => s.frame === w.frame) ? ' · 打开辅助线查看黄色边框' : '';
  const item = row('flags',w.frame,[issue+advice+'\n'+w.message+counts+loss,
    w.severity + span + ' · ' + w.message + counts + loss],w.severity);
  if (patch) detail(item,patch);
}
if (!r.warnings.length) $('flags').hidden = true;
if (r.evidence.omitted_samples) bilingual($('errors'),'p','达到抽样上限，未导出 '+r.evidence.omitted_samples+' 张诊断帧。',
  r.evidence.omitted_samples + ' diagnostic frames omitted by sample cap.');
if (geometry?.captions) {
  const panel=$('captions'),track=geometry.captions;
  const external=track.mode==='sidecar';
  panel.hidden=false;
  bind(panel.querySelector('summary'),'字幕  /  '+track.cues.length+' · '+(external?'外挂':'内嵌'),
    'Captions  /  ' + track.cues.length + '  ·  ' + track.mode);
  bilingual(panel,'small',external?'请在目标播放器中打开外挂字幕，检查文字与时机。':'以下为源布局的字幕。请在成片上核对换行与可读性。',external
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
    bilingual(item,'span',' · '+(external?'外挂':cue.matched+'/'+(cue.end-cue.start)+' 吻合'),
      ' · '+state).className=external||cue.status==='matched'?'':'alert';
    text(item,'code',cue.text);
  }
}
const reads = r.reads || [];
$('reads').hidden = !reads.length;
if (reads.length) {
  const matched = reads.filter(c => c.status === 'matched').length;
  bind($('status'),
    (r.technical_pass?'媒体检查通过':'媒体检查失败')+' · 源文案全程吻合 '+matched+'/'+reads.length+
      (strokes?' · 成片笔画抽查 '+strokes.frames+' 帧，'+strokes.outliers.length+' 处存疑':''),
    (r.technical_pass?'Media checks passed':'Media checks failed')+' · Source text windows fully matched '+matched+'/'+reads.length+
      (strokes?' · Master stroke samples in '+strokes.frames+' frames, '+strokes.outliers.length+' suspect boxes':''));
  $('reads').open = matched < reads.length || r.warnings.some(w => w.code.startsWith('stroke_'));
  bilingual($('reads'),'small',samples.length?'原文来自源布局。请在 PNG 上核对字形和可见性。':'这里只检查了源布局。请修复媒体问题后再确认字形和可见性。',samples.length
    ? 'Exact strings in the source layout. Check the actual glyphs and visibility in the PNGs.'
    : 'Source layout only. Check the actual glyphs and visibility after fixing the media errors.');
  if (strokes) {
    const scope = strokes.mode === 'sampled' ? 'Selected master frames' : 'All requested master frames targeted';
    bilingual($('reads'),'p',(strokes.mode==='sampled'?'抽样检查':'目标为全部指定帧')+' · 已查 '+strokes.frames+
      ' 帧，'+strokes.outliers.length+' 处存疑。该项检测对比度，无法识别文字。',
      scope + ' · ' + strokes.frames + ' frames checked · ' + strokes.outliers.length +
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
    bilingual(item,'span',' · '+c.id+' · '+(stateNames[c.status]||c.status),
      ' · ' + c.id + ' · ' + c.status).className = c.status === 'matched' ? '' : 'alert';
    text(item,'code',c.text);
    bilingual(item,'small','已查 '+c.checked+'/'+(c.end-c.start)+' · 吻合 '+c.matched+' · 缺失 '+c.missing+' · 差异 '+c.mismatched,
      c.checked + '/' + (c.end-c.start) + ' checked · ' + c.matched + ' matched · ' +
      c.missing + ' missing · ' + c.mismatched + ' different');
    if (c.unchecked.length) bilingual(item,'small','布局有 '+c.unchecked.length+' 段缺失。详见 report.json。','Layout gaps · ' + c.unchecked.length + '. See report.json for all ranges.');
    if (strokes) {
      const probe = strokes.windows[i];
      bilingual(item,'small','成片笔画检测覆盖 '+probe.checked+'/'+(c.end-c.start)+' 帧。详见 report.json。',
        'Master stroke coverage · ' + probe.checked +
        '/' + (c.end-c.start) + ' frames. Exact ranges in report.json.');
      if (probe.unchecked.length) bilingual(item,'small','笔画抽样有 '+probe.unchecked.length+' 段缺失。','Incomplete stroke samples · ' +
        probe.unchecked.length + ' gaps in requested frames.').className = 'alert';
    }
  }
}
$('sound').hidden = !sound;
if (sound) {
  text($('sound'),'p',value(sound.integrated_lufs) + ' LUFS   /   ' + value(sound.true_peak_dbtp) + ' dBTP');
  bilingual($('sound'),'p','相对画面起点 '+sound.start_offset_seconds+' s   /   尾点 '+sound.end_offset_seconds+' s',
    'Start ' + sound.start_offset_seconds + ' s   /   End ' + sound.end_offset_seconds + ' s relative to video');
  for (const c of sound.cues) {
    const tail = c.delta_frames === null ? '' : ' · Δ ' + c.delta_frames + ' fr';
    row('sound',c.frame,[c.id+' · '+(stateNames[c.status]||c.status)+tail,c.id+' · '+c.status+tail]);
  }
}
$('layout').hidden = !geometry;
if (geometry) bilingual($('layout'),'p',geometry.boxes+' 个布局框 · 覆盖 '+geometry.frames+'/'+geometry.total_frames+
  ' 帧。请在成片上确认文字和遮罩。',
  geometry.boxes + ' supplied boxes over ' + geometry.frames + '/' + geometry.total_frames + ' frames. Inspect type and masks on the final picture.');
for (const [id, face] of Object.entries(geometry?.fonts || {})) {
  const missing=face.missing.slice(0,10).map(cp=>'U+'+cp.toString(16).padStart(4,'0').toUpperCase());
  bilingual($('layout'),'p',id+' · 已测 '+face.measured_frames+' 帧 · '+
    (missing.length?'缺少映射 '+missing.join(' '):'未发现映射缺失')+'。请检查字形和间距。',
    id+' · '+face.measured_frames+' frames measured · '+
    (missing.length ? 'missing mappings '+missing.join(' ') : 'no missing mappings observed')+
    '. Check glyph shapes and spacing.');
}
if (geometry?.ink_boxes !== undefined) bilingual($('layout'),'p','源布局对比度检测 '+geometry.ink_boxes+
  ' 处 · 无法测量 '+geometry.ink_unknown_boxes+' 处。请另行检查编码后画面。',
  geometry.ink_boxes + ' source boxes measured for contrast · ' + geometry.ink_unknown_boxes +
  ' unmeasurable. Check the encoded picture separately.');
const ref = r.video_analysis?.reference;
if (ref) bilingual($('layout'),'p','与源画面对照 '+ref.frames+' 帧 · 整帧差异 '+ref.outliers.length+
  ' · 局部差异 '+ref.box_outliers.length+' · 最大通道平均误差 '+ref.max_mae_8bit+' / 255',
  ref.frames + ' source grids compared · ' + ref.outliers.length +
  ' whole-frame differences · ' + ref.box_outliers.length + ' local box differences · largest mean channel error ' +
  ref.max_mae_8bit + ' / 255');
$('regions').hidden = !regions.length;
for (const b of regions) {
  bilingual($('regions'),'p',b.id+' · 超过 '+b.max_hold_frames+' 帧的停顿 '+b.holds.length+' 处 · 区域 '+b.rect.join(', '),
    b.id + ' · ' + b.holds.length + ' holds exceeding ' + b.max_hold_frames + ' fr · rectangle ' + b.rect.join(', '));
  for (const [start,end] of b.holds.slice(0,20))
    row('regions',start,[b.id+' · '+(end-start)+' 帧',b.id+' · '+(end-start)+' frames']);
  if (b.holds.length > 20) bilingual($('regions'),'small','仅列前 20 处，详见 report.json。',
    'First 20 shown. See report.json for all ranges.');
}
$('sheet').hidden = $('viewer').hidden = $('shots').hidden = !samples.length;
$('shots').open = !r.warnings.length;
bind($('count'),samples.length + ' 张抽样帧' + (r.evidence.added_samples ? '  ·  含 ' + r.evidence.added_samples + ' 张诊断帧' : ''),
  samples.length + ' sampled frames' + (r.evidence.added_samples ? '  ·  ' + r.evidence.added_samples + ' diagnostic' : ''));
if (samples.length && r.width < r.height) document.body.classList.add('vertical');
document.body.style.setProperty('--ratio',r.width + '/' + r.height);
$('screen').style.aspectRatio = 'var(--ratio)';
$('screen').style.setProperty('--picture',String(r.width/r.height));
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
$('prev').onclick = () => select(index-1);
$('next').onclick = () => select(index+1);
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.target === movie ||
      e.target.closest('textarea,select,input,[contenteditable]')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') e.preventDefault();
  if (e.key === 'ArrowRight') select(index+1);
  if (e.key === 'ArrowLeft') select(index-1);
});
$('open').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  const hint = $('hint');
  $('file').value='';
  $('open').disabled = true;
  bind(hint,'正在本地核对影片…','Checking the master locally…');
  try {
    if (file.size !== r.evidence.bytes) throw Error('Choose the movie used for this report.');
    const hash = await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
    const hex = Array.from(new Uint8Array(hash),n => n.toString(16).padStart(2,'0')).join('');
    if (hex !== r.evidence.sha256) throw Error('This file differs from the reviewed master.');
    movie.onloadedmetadata = () => {
      bind(hint,'SHA-256 一致。浏览器播放位置为近似值，请用 PNG 确认准确帧。',
        'SHA-256 verified. Browser seeks are approximate. Use PNGs for exact frames.');
      $('toggle').hidden = movie.hidden = false;
      $('open').hidden = still.hidden = true;
      select(index);
    };
    movie.onerror = () => { bind(hint,'格式不受支持，请使用本地播放器。','Unsupported video. Play it in a local player.'); };
    movie.src = URL.createObjectURL(file);
  } catch (e) {
    bind(hint,'无法核对，请选用生成该报告的原始影片。','Could not verify the master. ' + e.message);
  } finally { $('open').disabled = false; }
};
$('toggle').onclick = () => {
  movie.pause();
  still.hidden = movie.hidden;
  movie.hidden = !movie.hidden;
  bind($('toggle'),movie.hidden?'查看成片':'查看静帧',movie.hidden ? 'Show movie' : 'Show still');
  if (!movie.hidden) { select(index); return; }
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

// A sample is an exact decoded picture. A video seek is approximate and cannot receive a pin.
const notes = new Map(), editor = $('note'), pin = $('pin'), kind = $('kind');
const identity = {
  format:'motion-director/frame-notes-1',sha256:r.evidence.sha256,
  width:r.width,height:r.height,fps:r.fps,frames:r.frames,samples:samples.map(s=>s.frame)
};
let dirty = false;
const notice = (zh='',en='') => bind($('notice'),zh,en);
const noteAt = () => notes.get(samples[index].frame);
function refreshNotes() {
  if (!samples.length) return;
  const marked = noteAt(), xy = marked?.point;
  const frame = label(samples[index].frame);
  $('total-notes').textContent = (movie.hidden ? frame+'   /   ' : '') + notes.size + (dirty?' *':'');
  $('next-note').disabled = !notes.size;
  $('save-notes').disabled = !notes.size;
  $('still-notes').hidden = !movie.hidden;
  $('movie-note').hidden = movie.hidden;
  $('note-frame').textContent = frame;
  $('location').textContent = xy ? xy.join(', ')+' px' : say('点画面标记位置','Click the still to pin');
  $('remove-pin').hidden = !xy;
  pin.hidden = !xy || !movie.hidden || !$('annotations').open;
  if (xy) {
    pin.style.left = (xy[0]+.5)*100/r.width+'%';
    pin.style.top = (xy[1]+.5)*100/r.height+'%';
  }
}
function showNote() {
  if (!samples.length) return;
  const note = noteAt();
  editor.value = note?.text || '';
  kind.value = note?.kind || 'picture';
  refreshNotes();
}
function changeNote(point=noteAt()?.point || null) {
  const {frame,shot} = samples[index];
  if (point || editor.value.trim()) {
    notes.set(frame,{frame,shot,kind:kind.value,point,text:editor.value});
  } else if (!notes.delete(frame)) return;
  strip.children[index].classList.toggle('marked',notes.has(frame));
  dirty = true;
  notice();
  refreshNotes();
}
editor.oninput = kind.onchange = () => changeNote();
$('remove-pin').onclick = () => changeNote(null);
$('annotations').ontoggle = refreshNotes;
still.onclick = e => {
  if (!movie.hidden || !still.complete || !still.naturalWidth) return;
  const box = still.getBoundingClientRect();
  const pixel = (distance,length,extent) => Math.max(0,Math.min(extent-1,Math.floor(distance/length*extent)));
  $('annotations').open = true;
  changeNote([pixel(e.clientX-box.left,box.width,r.width),pixel(e.clientY-box.top,box.height,r.height)]);
};
$('next-note').onclick = () => {
  const frames = [...notes.keys()].sort((a,b)=>a-b);
  if (!frames.length) return;
  if (!movie.hidden) $('toggle').click();
  jump(frames.find(n=>n>samples[index].frame) ?? frames[0]);
};
$('save-notes').onclick = () => {
  const rows = [...notes.values()].sort((a,b)=>a.frame-b.frame);
  const data = JSON.stringify({...identity,notes:rows},null,2)+'\n';
  const url = URL.createObjectURL(new Blob([data],{type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'frames-'+identity.sha256.slice(0,12)+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),15000);
  dirty = false;
  notice('已请求下载，请确认文件已保存。','Download requested. Check the saved file.');
  refreshNotes();
};

function parseNotes(data) {
  if (!data || Object.keys(identity).some(k=>JSON.stringify(data[k])!==JSON.stringify(identity[k])) ||
      !Array.isArray(data.notes) || data.notes.length>samples.length) throw Error();
  const result = new Map();
  for (const {frame,shot,kind,point,text} of data.notes) {
    const i = identity.samples.indexOf(frame);
    if (i<0 || samples[i].shot!==shot || result.has(frame) ||
        !['picture','copy','timing','sound'].includes(kind) || typeof text!=='string' ||
        text.length>editor.maxLength || (!text.trim() && !point)) throw Error();
    if (point!==null && (!Array.isArray(point) || point.length!==2 ||
        !point.every((n,j)=>Number.isInteger(n) && n>=0 && n<(j?r.height:r.width)))) throw Error();
    result.set(frame,{frame,shot,kind,point,text});
  }
  return result;
}
$('load-notes').onclick = () => $('note-file').click();
$('note-file').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  e.target.value = '';
  try {
    if (file.size>32*1024*1024) throw Error();
    const incoming = parseNotes(JSON.parse(await file.text()));
    // Validate every entry, including conflicts, before modifying the current tab.
    for (const [frame,note] of incoming) {
      if (notes.has(frame) && JSON.stringify(notes.get(frame))!==JSON.stringify(note)) {
        notice(label(frame)+' 有不同批注。本页内容未改动。',label(frame)+' has conflicting notes. Nothing was changed.');
        return;
      }
    }
    for (const [frame,note] of incoming) {
      notes.set(frame,note);
      strip.children[identity.samples.indexOf(frame)].classList.add('marked');
    }
    showNote();
    notice('已载入 '+incoming.size+' 条批注。','Imported '+incoming.size+' notes.');
  } catch {
    notice('批注无效，或与影片、抽样帧不匹配。本页内容未改动。',
      'Invalid notes or a different movie or sample list. Nothing was changed.');
  }
};
window.addEventListener('beforeunload',e=>{
  if (dirty && notes.size) { e.preventDefault(); e.returnValue = true; }
});
$('language').onclick = () => {
  chinese = !chinese;
  language();
  refreshNotes();
};
function sampleFromURL() {
  const value = fragment().get('frame');
  if (!value || !/^\d+$/.test(value)) return;
  if (identity.samples.includes(Number(value))) {
    if (!movie.hidden) $('toggle').click();
    jump(Number(value));
  } else {
    bind($('hint'),'没有该帧的静帧。请核对标出的实际帧号。',
      'That frame was not sampled. Check the displayed frame number.');
  }
}
window.addEventListener('hashchange',sampleFromURL);
select(0);
sampleFromURL();

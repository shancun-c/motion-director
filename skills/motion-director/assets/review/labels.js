'use strict';
// UI copy stays separate from notes, diagnostic evidence, and the director's original words.
const fragment = () => new URLSearchParams(location.hash.slice(1));
let chinese = (fragment().get('lang') || navigator.language).toLowerCase().startsWith('zh');
const say = (zh,en) => chinese ? zh : en;
const labels = new Map();
function bind(element,zh,en=element.textContent,prop='textContent') {
  if (!labels.has(element)) labels.set(element,{});
  labels.get(element)[prop] = [zh,en];
  element[prop] = say(zh,en);
  return element;
}
const bilingual = (parent,tag,zh,en) => bind(text(parent,tag,''),zh,en);
const named = (id,zh) => bind($(id),zh,$(id).ariaLabel,'ariaLabel');
function language() {
  document.documentElement.lang = say('zh-CN','en');
  $('language').lang = say('en','zh-CN');
  $('language').textContent = say('English','中文');
  for (const [el,props] of labels) {
    for (const [prop,pair] of Object.entries(props)) el[prop] = say(...pair);
  }
}
function interfaceLabels() {
  const parts = {
    pending:'成片仍待审定',log:'审片记录 ↓',grid:'辅助线',open:'载入成片',toggle:'查看静帧',
    'note-title':'画面批注','next-note':'下一条 →','remove-pin':'去掉标记',
    'movie-note':'切回最近的静帧后，就可以在画面上标记准确位置。',
    'load-notes':'载入批注','save-notes':'导出 JSON ↓',
    'keep-notes':'批注只保留在当前标签页中，离开前请导出。',
    hint:'按 ← / → 切换抽样帧。点画面标记位置，或载入对应成片播放。'
  };
  for (const [id,zh] of Object.entries(parts)) bind($(id),zh);
  for (const [id,zh] of Object.entries({reads:'指定文案',shots:'分镜计划',sound:'第一音轨',layout:'版式检查',regions:'局部运动'}))
    bind($(id).querySelector('summary'),zh);
  const choices = {picture:'画面',copy:'文案',timing:'节奏',sound:'声音'};
  for (const el of $('kind').options) bind(el,choices[el.value]);
  named('prev','上一张抽样帧');
  named('next','下一张抽样帧');
  named('kind','批注分类');
  named('note','当前帧批注');
  bind($('grid'),'安全边距、布局框、运动区域与可疑笔画',$('grid').title,'title');
  bind($('time'),'当前抽样帧链接','Link to this sampled frame','title');
  bind($('note'),'写下建议修改的地方和复查结果。',$('note').placeholder,'placeholder');
  language();
}
const flagNames = {
  abrupt_change:'镜头内突变',freeze:'长时间静止',repeat:'画面重复',near_black:'接近全黑',
  clipped:'内容裁切',overlap:'元素重叠',unsafe:'越过安全边距',small_text:'文字偏小',
  font_coverage:'字体覆盖不全',font_fallback:'字体回退',shot_mismatch:'镜头不符',
  source_box:'局部与源画面有差异',source_tone:'画面与源色调有差异',source_shift:'疑似错帧',
  stroke_loss:'笔画可能缺失',stroke_coverage:'笔画抽样不全',ink_obscured:'文字可能被遮挡',
  ink_weak:'文字对比偏弱',read_missing:'未见指定文案',read_mismatch:'文案有出入',
  caption_extra:'多余字幕',caption_mismatch:'字幕有出入',caption_missing:'缺少字幕',caption_reflow:'字幕换行',
  region_cadence:'局部节奏异常',region_hold:'局部停顿',silence:'静音段',loudness:'综合响度',
  loudness_unavailable:'无法测量响度',true_peak:'真峰值',full_scale:'音频满幅',
  read_coverage:'指定文案覆盖不全',caption_coverage:'字幕覆盖不全',cue_audio_missing:'声音落点缺少对应音轨',
  cue_outside:'声音落点超出窗口',cue_none:'找不到声音落点',audio_start:'声音起点',
  audio_gap:'音轨断点',audio_end:'声音尾点'
};
const stateNames = {matched:'吻合',failed:'不符',partial:'部分覆盖',unchecked:'未检查',
  nearby:'窗口内',none:'未检测到',outside:'窗口外'};

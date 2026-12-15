/* Draw after the scene, in the stage's 1080-unit short-side coordinate system. */
(() => {
  "use strict";
  const opening = "（《【“‘〈「『([{$¥￥";
  const closing = "，。、：；？！…）》】”’〉」』,.!?:;%％)]}";
  const wide = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Extended_Pictographic}]/u;
  function breakAt(a,b) {
    if (opening.includes(a) || closing.includes(b) || a==="\u00a0" || b==="\u00a0") return false;
    return /\s/u.test(a+b) || "-/".includes(a) || wide.test(a+b) || closing.includes(a);
  }

  // Use a grapheme boundary for a word that cannot fit even on its own.
  // Preserve explicit breaks and keep a closing mark with the preceding word.
  function fit(text, limit, width, size) {
    if (width(text) <= limit) return [text];
    const units = Array.from(new Intl.Segmenter("zh", {granularity:"grapheme"}).segment(text),
                             part => part.segment);
    const lines = [];
    for (let first=0; first<units.length;) {
      const remaining = units.slice(first).join("");
      if (width(remaining) <= limit) {
        lines.push(remaining);
        break;
      }
      const span = width(remaining);
      const count = Math.ceil(span / Math.max(.01,limit));
      const candidates = [];
      for (let j=first+1; j<=units.length; j++) {
        const value = width(units.slice(first,j).join(""));
        if (value > limit) break;
        const left = units[j-1], right = units[j];
        if (opening.includes(left) || closing.includes(right)) continue;
        const pause = "，。！？、；：,!?;".includes(left) ? 2*size : 0;
        candidates.push({end:j, hard:!breakAt(left,right), extra:span-value>(count-1)*limit,
                         diff:Math.abs(value-span/count)-pause});
      }
      candidates.sort((a,b) => a.hard-b.hard || a.extra-b.extra || a.diff-b.diff);
      const end = candidates[0]?.end ?? first+1;
      lines.push(units.slice(first,end).join("").trim());
      first = end;
      while (first<units.length && /^\s+$/u.test(units[first])) first++;
    }
    return lines;
  }

  function drawGroup(s, track, position, active) {
    s.scope(c => {
      c.setTransform(s.scale,0,0,s.scale,0,0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
      c.filter = "none";
      c.shadowColor = "transparent";
      const [left,top,right,bottom] = s.plan.qc?.safe ?? [.05,.05,.05,.05];
      const size = track.size;
      const font = {size, weight:600, font:s.theme.sans, align:"center", color:"#fff"};
      const padX = .42*size, padY = .24*size;
      const inset = 1 / s.scale;
      const limit = s.w*(1-left-right) - 2*(padX+inset);
      const measure = text => s.measure(text,font).metrics;
      const extent = m => Math.max(m.width, 2*m.actualBoundingBoxLeft, 2*m.actualBoundingBoxRight);
      const width = text => extent(measure(text));
      const rows = [];
      for (const cue of active) {
        // Reflow the original paragraphs if this browser's font is wider.
        const lines = cue.lines.every(line => width(line) <= limit) ? cue.lines :
          cue.text.split("\n").flatMap(line => fit(line,limit,width,size));
        lines.forEach((text,i) => rows.push({id:"md-caption-"+cue.id+"-"+(i+1),text,m:measure(text)}));
      }
      const pitch = Math.max(1.28*size, ...rows.map(({m}) =>
        m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + .15*size));
      const w = Math.max(...rows.map(row => extent(row.m))) + 2*padX;
      const h = rows.length*pitch + 2*padY;
      const x = s.w*(1+left-right)/2;
      const y = position === "top" ? s.h*top+inset : s.h*(1-bottom)-inset-h;
      s.rect(x-w/2,y,w,h,"rgba(12,15,17,.88)",size*.18);
      // The plate participates in overlap checks. Its own glyph boxes remain
      // auditable for clipping, safe margins and effective export size.
      const area = position === track.position ? "md-caption-area" : "md-caption-area-"+position;
      s.reserve(area,x-w/2,y,w,h);
      rows.forEach(({text,id,m},index) => {
        const center = y + padY + (index+.5)*pitch;
        const baseline = center + (m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2;
        s.text(text,x,baseline,{...font,id,allow_overlap:true});
      });
    });
  }

  globalThis.drawCaptions = (s, track) => {
    if (!track || track.mode === "sidecar") return;
    const groups = {top:[],bottom:[]};
    for (const cue of track.cues) {
      if (cue.start <= s.frame && s.frame < cue.end) groups[cue.position ?? track.position].push(cue);
    }
    for (const [position,active] of Object.entries(groups)) {
      if (active.length) drawGroup(s,track,position,active);
    }
  };
})();

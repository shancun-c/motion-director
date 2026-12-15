/* Glyphs are split only for independent-glyph moves. Keep connected scripts in type.mask. */
(() => {
  "use strict";
  const {register, mix, clamp, ease} = MD;
  const widthFactor = align => align === "center" ? .5 : align === "right" ? 1 : 0;

  register("type.mask", (s, o, p) => {
    const {text, x, y, lift = 1.3} = o;
    const {size, width, metrics} = s.measure(text, o);
    const c = s.c;
    // Include real CJK ascenders, italic overhangs and Latin descenders in the matte.
    const top = y - metrics.actualBoundingBoxAscent - 3;
    const height = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent + 6;
    const left = x - widthFactor(o.align)*width - size*.3;
    c.beginPath();
    c.rect(left, top, width + size*.6, height);
    c.clip();
    const dy = (1 - ease.release(clamp(p))) * Math.max(size * lift, height);
    return s.text(text, x, y + dy, {...o, audit:dy < .5 && o.audit !== false});
  });

  const split = text => Array.from(new Intl.Segmenter(undefined, {granularity:"grapheme"})
                                      .segment(String(text)), part => part.segment);
  register("type.stagger", (s, o, p) => {
    const {text, x, y, stagger = .5, twist = .14, distance = .75} = o;
    if (!(stagger >= 0 && stagger < 1)) throw Error("stagger must be in [0, 1)");
    if (p >= 1) return s.text(text, x, y, o);
    const glyphs = split(text);
    const {width, size} = s.measure(text, o);
    const left = x - widthFactor(o.align)*width;
    const opts = {...o, size, align:"left", maxWidth:Infinity, audit:false};
    let prefix = "";
    glyphs.forEach((glyph, i) => {
      const phase = i / Math.max(1, glyphs.length-1);
      const u = clamp((p - phase*stagger)/(1-stagger));
      const tail = 1 - ease.release(u);
      prefix += glyph;
      if (!u) return;
      const pos = s.measure(prefix, opts).width - s.measure(glyph, opts).width;
      s.scope(c => {
        c.translate(left+pos, y+size*distance*tail);
        c.rotate(twist*tail);
        c.globalAlpha *= clamp(u * 4);
        s.text(glyph, 0, 0, opts);
      });
    });
  });

  register("type.track", (s, o, p) => {
    const {text, x, y, tracking = 0, from = .32} = o;
    const amount = mix(from, tracking, ease.glide(clamp(p)));
    return s.text(text, x, y, {...o, tracking:amount});
  });

  // Each old digit leaves through its own window, keeping punctuation and matching slots fixed.
  register("type.reel", (s, o, p) => {
    const {x, y, from, to, decimals = 0, suffix = "", delay = .24} = o;
    if (![from,to].every(Number.isFinite) || !Number.isInteger(decimals) || decimals < 0 || decimals > 8 ||
        !(delay >= 0 && delay < 1)) throw Error("Invalid reel input");
    const key = n => n.toFixed(decimals).replace("-", "−");
    const count = Math.max(key(from).length, key(to).length);
    const old = key(from).padStart(count), next = key(to).padStart(count);
    const font = o.font || s.theme.display;
    const opts = {...o, font, maxWidth:Infinity, align:"center", tracking:0, audit:false};
    let size = o.size ?? 140;
    const calc = () => {
      const w = Math.max(...Array.from("0123456789−", symbol => s.measure(symbol,{...opts,size}).width));
      const widths = [...old].map(v => v === "." ? w*.52 : w);
      const unit = s.measure(suffix, {...opts, size}).width;
      return {widths, unit, width:widths.reduce((a,b) => a+b, unit)};
    };
    let m = calc();
    if (m.width > o.maxWidth) {
      size *= o.maxWidth / m.width;
      m = calc();
    }
    const pad = value => m.widths.slice(0,value.length-value.trimStart().length).reduce((a,b)=>a+b,0);
    const align = widthFactor(o.align);
    const left = x - m.width*align - mix(pad(old),pad(next),ease.glide(clamp(p)))*(1-align);
    const metrics = Array.from(new Set((old+next).trim()), ch => s.measure(ch,{...opts,size}).metrics);
    const above = Math.max(...metrics.map(v => v.actualBoundingBoxAscent))+2;
    const below = Math.max(...metrics.map(v => v.actualBoundingBoxDescent))+2;
    const height = above + below;
    let offset = left;
    const glyphs = [];
    const draw = (char, cx, dy) => {
      if (char !== " ") glyphs.push(s.text(char, cx, y + dy, {...opts, size}));
    };
    for (let i = 0; i < count; i++) {
      const cx = offset + m.widths[i]/2;
      const delta = delay * (count - i - 1)/Math.max(1,count-1);
      const t = ease.glide(clamp((p-delta)/(1-delay)));
      const sign = to > from ? -1 : 1;
      if (next[i] === old[i]) draw(next[i], cx, 0);
      else s.scope(c => {
        c.beginPath();
        c.rect(offset-size*.1, y-above, m.widths[i]+size*.2, height);
        c.clip();
        if (t < 1) draw(old[i], cx, sign*height*t);
        if (t > 0) draw(next[i], cx, sign*height*(t-1));
      });
      offset += m.widths[i];
    }
    if (suffix) draw(suffix, offset + m.unit/2, 0);
    const value = (p >= 1 ? next : old).trim() + suffix;
    if ((p <= 0 || p >= 1) && o.audit !== false) {
      // Record one union for the readable counter. The moving duplicate glyphs are decorative.
      const x = Math.min(...glyphs.map(b => b.x)), y = Math.min(...glyphs.map(b => b.y));
      const w = Math.max(...glyphs.map(b => b.x+b.w)) - x;
      const h = Math.max(...glyphs.map(b => b.y+b.h)) - y;
      s.record(value, {x,y,w,h,size:glyphs[0].size}, o);
    }
    return {left, width:m.width, size};
  });
})();

/* Motion Director · seekable Canvas stage. No clock, network or renderer dependency. */
(() => {
  "use strict";
  const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = {
    linear: t => t,
    smooth: t => t*t*(3 - 2*t),
    glide: t => t*t*t*(t*(6*t - 15) + 10),
    release: t => 1 - (1 - t)**4,
    gather: t => t**3,
    sine: t => .5 - .5 * Math.cos(Math.PI*t),
    settle: t => 1 - Math.exp(-7*t) * Math.cos(8*t) * (1-t),
  };
  function progress(frame, start, frames, curve = "linear") {
    if (!Number.isFinite(frames) || frames < 1) throw Error("Use a positive duration in frames");
    const f = typeof curve === "function" ? curve : ease[curve];
    if (!f) throw Error("Unknown ease: " + curve);
    if (frame < start) return 0;
    return frames === 1 || frame >= start+frames-1 ? 1 : f((frame-start)/(frames-1));
  }
  // Numeric keyframes are evaluated against an explicit integer frame clock.
  // A curve belongs to the segment entering its keyframe. Endpoints clamp.
  function keyframes(frame, points) {
    if (!Number.isInteger(frame) || !Array.isArray(points) || points.length < 2 || points.length > 256)
      throw Error("Expected an integer frame and 2–256 keyframes");
    let previous=-1;
    for (const point of points) {
      if (!point || !Number.isSafeInteger(point.frame) || point.frame<0 ||
          point.frame<=previous || !Number.isFinite(point.value) ||
          Math.abs(point.value)>1e9 || (point.curve!==undefined &&
          (typeof point.curve!=="string" || !Object.hasOwn(ease,point.curve))))
        throw Error("Invalid or unordered keyframe");
      previous=point.frame;
    }
    if(frame<=points[0].frame)return points[0].value;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(frame===b.frame)return b.value;
      if(frame<b.frame)return mix(a.value,b.value,ease[b.curve??"linear"]((frame-a.frame)/(b.frame-a.frame)));
    }
    return points[points.length-1].value;
  }
  // Stateless, addressable noise. A seek never depends on which frames have played.
  function noise(index, seed = 0) {
    let n = Math.imul(index ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed, 0x27d4eb2f);
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  const registry = new Map();
  const styles = new Map();
  const looks = new Map();
  function register(id, draw) {
    if (registry.has(id) || typeof draw !== "function") throw Error("Invalid or duplicate component: " + id);
    registry.set(id, draw);
  }
  function style(id, theme) {
    if (styles.has(id)) throw Error("Duplicate style: " + id);
    styles.set(id, Object.freeze(theme));
  }
  function look(id, paint) {
    if(!styles.has(id) || looks.has(id) || typeof paint!=="function")
      throw Error("Unknown style or duplicate scene: "+id);
    looks.set(id,paint);
  }

  // Right-handed camera. The eye looks at aim from +Z, Y is up in world space.
  // height is the vertical span at aim. lens is the focal distance in spans.
  function perspective(stage,{aim=[0,0,0],pose=[0,0,0],offset=[0,0],viewHeight,lens=2}) {
    if(!(lens>0 && viewHeight>0)) throw Error("Camera needs a positive lens and viewHeight");
    const [a,b,r]=pose, {sin,cos}=Math;
    const axis=[sin(a)*cos(b),sin(b),cos(a)*cos(b)];
    const side=[cos(a),0,-sin(a)];
    const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
    const normal=cross(axis,side);
    const right=side.map((v,i)=>v*cos(r)+normal[i]*sin(r));
    const up=cross(axis,right);
    const eye=axis.map((v,i)=>aim[i]+v*viewHeight*lens);
    return point=>{
      const delta=point.map((v,i)=>v-eye[i]);
      const dot=unit=>unit.reduce((sum,v,i)=>sum+v*delta[i],0);
      const distance=-dot(axis);
      if (!(distance>0)) return null;
      const scale=stage.h*lens/distance;
      return {x:stage.w*(.5+offset[0])+dot(right)*scale,
              y:stage.h*(.5-offset[1])-dot(up)*scale,scale,distance};
    };
  }

  function bounds(c, x, baseline, metrics, size) {
    const m = c.getTransform();
    const xs = [x - metrics.actualBoundingBoxLeft, x + metrics.actualBoundingBoxRight];
    const ys = [baseline - metrics.actualBoundingBoxAscent, baseline + metrics.actualBoundingBoxDescent];
    const left = Math.min(...xs.map(v => m.a*v)) + Math.min(...ys.map(v => m.c*v)) + m.e;
    const top = Math.min(...xs.map(v => m.b*v)) + Math.min(...ys.map(v => m.d*v)) + m.f;
    const width = Math.abs(m.a*(xs[1]-xs[0])) + Math.abs(m.c*(ys[1]-ys[0]));
    const height = Math.abs(m.b*(xs[1]-xs[0])) + Math.abs(m.d*(ys[1]-ys[0]));
    const round = v => Math.round(v * 100) / 100;
    return {x:round(left), y:round(top), w:round(width), h:round(height),
            size:round(size * Math.hypot(m.c, m.d))};
  }

  class Stage {
    constructor(canvas, plan, peaks = []) {
      this.canvas = canvas;
      // Probes and players read pixels repeatedly. Request one stable 2D backing from frame zero.
      this.c = canvas.getContext("2d",{willReadFrequently:true});
      this.plan = plan;
      this.assets = new Map();
      this.peaks = peaks;
      this.fps = Number(plan.fps);
      if (!Number.isFinite(this.fps) || this.fps <= 0) throw Error("Stage expects a positive numeric fps");
      this.theme = styles.get(plan.style);
      if (!this.theme) throw Error("Unknown style: " + plan.style);
      if (plan.fonts?.length) {
        this.typeKit=globalThis.MD_TYPE;
        this.typeUse=new Map();
        if (!this.typeKit) throw Error("Rebuild this project with font assets");
        this.theme=this.typeKit.theme(this.theme,plan.fonts);
      }
      this.scale = Math.min(canvas.width, canvas.height) / 1080;
      this.w = canvas.width / this.scale;
      this.h = canvas.height / this.scale;
      this.tall = this.w < this.h;
      this.frames = plan.shots.reduce((n, shot) => n + shot.frames, 0);
      this.boxes = [];
    }

    draw(frame, paint) {
      if (this.typeKit) this.typeUse=new Map();
      const c = this.c;
      if (!Number.isInteger(frame) || frame < 0 || frame >= this.frames) throw Error("Frame out of range: " + frame);
      this.frame = frame;
      this.time = frame / this.fps;
      this.local = frame;
      for (const shot of this.plan.shots) {
        if (this.local < shot.frames) {
          this.shot = shot;
          break;
        }
        this.local -= shot.frames;
      }
      this.boxes = [];
      c.save();
      try {
        c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
        c.clearRect(0, 0, this.w, this.h);
        this.fill(this.theme.paper);
        paint(this);
      } finally {
        c.restore();
        c.beginPath();
      }
      const audit={frame, shot:this.shot.id, boxes:this.boxes};
      if (this.plan.transitions?.length) audit.transition=this.transition(frame);
      if (this.typeKit) audit.fonts=this.typeKit.stats(this.typeUse);
      return audit;
    }
    // Keep the letter spacing of each pairing separate from the motion and point size.
    lettering(role,defaults) {
      const choice=this.plan.lettering?.[role];
      if(choice)return {font:this.theme[role],weight:choice.weight,tracking:choice.tracking};
      return this.plan.lettering ? {...defaults,font:this.theme[role]} : defaults;
    }
    font(id) {
      if (!this.typeKit) throw Error("Declare a font in plan.fonts before requesting "+id);
      return this.typeKit.stack(id);
    }
    event(name) {
      const event = this.plan.events?.find(e => e.id === name);
      if (!event) throw Error("Unknown animation event: " + name);
      let start=0;
      for (const shot of this.plan.shots) {
        if (shot.id === event.shot) return start + event.offset;
        start += shot.frames;
      }
      throw Error("Unknown event shot: " + event.shot);
    }
    // A dip preserves the original edit and all event/audio/caption timing.
    transition(frame=this.frame) {
      let cut=0;
      for (const shot of this.plan.shots) {
        cut+=shot.frames;
        const t=this.plan.transitions?.find(item=>item.after===shot.id);
        if (!t || frame<cut-t.out || frame>=cut+t.in) continue;
        const opacity=frame<cut
          ? progress(frame,cut-t.out,t.out,t.curve)
          : 1-progress(frame,cut,t.in,t.curve);
        return {after:t.after,cut,start:cut-t.out,end:cut+t.in-1,opacity,color:t.color};
      }
      return null;
    }
    dip() {
      const t=this.transition();
      if (!t || !t.opacity) return;
      this.scope(c=>{
        c.globalAlpha=t.opacity;
        this.fill(t.color);
      });
    }
    keyframes(name, points) { return keyframes(this.frame-this.event(name),points); }
    atEvent(name, frames, curve) { return this.at(this.event(name), frames, curve); }
    at(start, frames, curve) { return progress(this.frame, start, frames, curve); }
    scope(fn) {
      this.c.save();
      try { return fn(this.c); }
      finally { this.c.restore(); this.c.beginPath(); }
    }
    use(id, options = {}) {
      const draw = registry.get(id);
      if (!draw) throw Error("Unknown component: " + id);
      const {start = 0, frames = this.frames, curve = "linear", hold = true} = options;
      if (options.p === undefined && (this.frame < start || (!hold && this.frame >= start + frames))) return;
      const p = options.p ?? this.at(start, frames, curve);
      if (!Number.isFinite(p)) throw Error("Invalid progress for " + id);
      return this.scope(() => draw(this, options, p));
    }
    asset(id) {
      if (!this.assets.has(id)) throw Error("Undeclared asset: " + id);
      return this.assets.get(id);
    }
    // Focus aligns the same normalized point in the picture and the destination.
    image(id, {x=0,y=0,w=this.w,h=this.h,fit="cover",focus=[.5,.5],radius=0}={}) {
      const bitmap = this.asset(id);
      if (!bitmap) return null;
      if (![x,y,w,h,radius].every(Number.isFinite) || w<=0 || h<=0 || radius<0 ||
          !Array.isArray(focus) || focus.length!==2 ||
          !focus.every(v=>Number.isFinite(v) && v>=0 && v<=1) || !["cover","contain"].includes(fit))
        throw Error("Invalid picture fit or bounds: " + id);
      const {naturalWidth:iw,naturalHeight:ih} = bitmap;
      const scale = (fit==="cover" ? Math.max : Math.min)(w/iw,h/ih);
      const dw=iw*scale, dh=ih*scale, dx=x+(w-dw)*focus[0], dy=y+(h-dh)*focus[1];
      this.scope(c=>{
        c.beginPath();
        c.roundRect(x,y,w,h,radius);
        c.clip();
        c.drawImage(bitmap,dx,dy,dw,dh);
      });
      const rect=fit==="cover" ? {x,y,w,h} : {x:dx,y:dy,w:dw,h:dh};
      // Measure in the same local coordinates as drawImage, before the parent transform.
      // Include the crop, the bitmap edge for contain, and the rounded mask.
      const corner=Math.min(radius,w/2,h/2);
      const inside=(px,py,margin=0)=>{
        if(![px,py,margin].every(Number.isFinite) || margin<0)
          throw Error("Use finite picture coordinates and a nonnegative margin");
        if(px<rect.x+margin || px>rect.x+rect.w-margin ||
           py<rect.y+margin || py>rect.y+rect.h-margin) return false;
        const cx=Math.max(x+corner-px,0,px-(x+w-corner));
        const cy=Math.max(y+corner-py,0,py-(y+h-corner));
        return Math.hypot(cx,cy)<=Math.max(0,corner-margin);
      };
      // Keep the enumerable rectangle compatible with spread and structuredClone.
      return Object.defineProperties(rect,{
        project:{value(u,v,margin=0) {
          if(![u,v].every(Number.isFinite)) throw Error("Use finite normalized picture coordinates");
          const x=dx+dw*u,y=dy+dh*v;
          return {x,y,visible:inside(x,y,margin)};
        }},
        unproject:{value(x,y,margin=0) {
          return {u:(x-dx)/dw,v:(y-dy)/dh,visible:inside(x,y,margin)};
        }}
      });
    }
    fill(color) {
      this.c.fillStyle = color;
      this.c.fillRect(0, 0, this.w, this.h);
    }
    rect(x, y, w, h, color, radius = 0) {
      const c = this.c;
      c.fillStyle = color;
      if (!radius) return c.fillRect(x, y, w, h);
      c.beginPath();
      c.roundRect(x, y, w, h, radius);
      c.fill();
    }
    circle(x, y, radius, color) {
      if (radius <= 0) return;
      const c = this.c;
      c.beginPath();
      c.arc(x, y, radius, 0, Math.PI*2);
      c.fillStyle = color;
      c.fill();
    }
    line(x1, y1, x2, y2, color, width = 2) {
      const c = this.c;
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
    }
    // x is the text alignment anchor. y always means the alphabetic baseline.
    measure(text, opts = {}) {
      const c = this.c;
      const {size = 64, weight = 500, align = "left", font = this.theme.sans,
             italic = false, tracking = 0, maxWidth = Infinity} = opts;
      if(this.typeKit)this.typeKit.check(this.typeUse,font,String(text),this.frame);
      if (!(size > 0 && maxWidth > 0)) throw Error("Use positive size and maxWidth");
      c.textAlign = align;
      c.textBaseline = "alphabetic";
      const metric = sz => {
        c.font = (italic ? "italic " : "") + weight + " " + sz + "px " + font;
        c.letterSpacing = (tracking * sz) + "px";
        return c.measureText(String(text));
      };
      let px = size, m = metric(size);
      if (m.width > maxWidth) {
        px = size * maxWidth / m.width;
        m = metric(px);
      }
      return {width:m.width, size:px, metrics:m};
    }
    // A forced line break takes priority. Otherwise try one typographic break before shrinking.
    titleLines(text, opts) {
      const {size,maxWidth,wrapAt=.72}=opts;
      if(!(size>0 && maxWidth>0)) throw Error("A title needs a size and line measure");
      let lines=String(text).trim().split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
      if(!lines.length || lines.length>2) throw Error("Set a title with one or two lines");
      const natural=str=>this.measure(str,{...opts,maxWidth:Infinity}).width;
      const firstWidth=natural(lines[0]);
      if(lines.length===1 && firstWidth*wrapAt>maxWidth) {
        const spans=Array.from(new Intl.Segmenter(undefined,{granularity:"word"}).segment(lines[0]));
        let best=firstWidth;
        const source=lines[0];
        for(const {index} of spans.slice(1)) {
          const a=source.slice(0,index).trim(), b=source.slice(index).trim();
          if(!a || !b || /^[，。；：！？、…）》”’.,!?:;–-]/u.test(b) || /[（《“‘(]$/u.test(a)) continue;
          const len=Math.max(natural(a),natural(b));
          if(len<best){lines=[a,b];best=len;}
        }
      }
      const px=Math.min(...lines.map(str=>this.measure(str,opts).size));
      return {lines,size:px};
    }
    // The review pass can suppress ink while keeping metrics and box registration intact.
    paintText(text, x, y, opts) {
      this.c.fillText(text, x, y);
    }
    text(text, x, y, opts = {}) {
      const c = this.c;
      const {size, metrics} = this.measure(text, opts);
      c.fillStyle = opts.color ?? this.theme.ink;
      this.paintText(String(text), x, y, opts);
      const box = bounds(c, x, y, metrics, size);
      this.record(text, box, opts);
      return box;
    }
    record(text, box, opts = {}) {
      if (opts.audit !== false && this.c.globalAlpha > .01 && box.w > 0 && box.h > 0) {
        const {id = "text-" + this.boxes.length, safe, allow_overlap, clipped} = opts;
        this.boxes.push({id, text:String(text), ...box, safe, allow_overlap, clipped});
      }
    }
    // Include artwork or a protected clear space in the same overlap checks as type.
    reserve(id, x, y, w, h, opts = {}) {
      if (!id || ![x,y,w,h].every(Number.isFinite) || w<=0 || h<=0)
        throw Error("Use a named rectangle with positive dimensions");
      const box = bounds(this.c,x,y,{actualBoundingBoxLeft:0,actualBoundingBoxRight:w,
        actualBoundingBoxAscent:0,actualBoundingBoxDescent:h},1);
      delete box.size;
      this.record("",box,{...opts,id});
      return box;
    }
  }

  globalThis.MD = Object.freeze({Stage, register, style, styles, look, looks, registry, progress, keyframes, perspective, mix, clamp,
                                  ease, noise, TAU:Math.PI*2});
})();

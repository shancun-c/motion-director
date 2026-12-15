/* Interface gestures and measured audio. Geometry is public so other layers can follow it. */
(() => {
  "use strict";
  const {register,ease,mix,clamp} = MD;

  register("ui.waveform", (s,o,p) => {
    const {x,y,w,h, peaks=s.peaks, gap=.34, color=s.theme.ink, played,
           cursor=-1, floor=3, rounded=true, first=0, last=peaks.length} = o;
    if (!Number.isInteger(first) || !Number.isInteger(last) || first<0 || last>peaks.length ||
        first>=last || !(gap>=0 && gap<1)) throw Error("Invalid waveform: check source peaks and range");
    const step = w/(last-first);
    const width = step*(1-gap);
    const edge = first+clamp(p)*(last-first);
    for (let i=first;i<edge;i++) {
      if (!Number.isFinite(peaks[i])) throw Error("Non-numeric peak at " + i);
      const height = (floor+clamp(Math.abs(peaks[i]))*(h-floor))*clamp(edge-i);
      const paint = played && (i-first)/(last-first)<=cursor ? played : color;
      const fill = typeof paint==="function" ? paint(i,peaks[i]) : paint;
      if (fill && height>0)
        s.rect(x+(i-first+.5)*step-width/2,y-height/2,width,height,fill,rounded?width/2:0);
    }
    return {step, at:i=>x+(i-first+.5)*step};
  });

  register("ui.trim", (s,o,p) => {
    const {x,y,w,h,from=[0,1],to, color=s.theme.accent, tint=.14, handle=16, line=3} = o;
    for (const pair of [from,to]) {
      if (!pair || !(pair[0]>=0 && pair[1]<=1 && pair[1]>pair[0]))
        throw Error("Use ordered trim endpoints inside [0,1]");
    }
    const left=x+w*mix(from[0],to[0],clamp(p)), right=x+w*mix(from[1],to[1],clamp(p));
    s.scope(c => {
      c.globalAlpha*=tint;
      s.rect(left,y,right-left,h,color);
    });
    s.rect(left,y,right-left,line,color);
    s.rect(left,y+h-line,right-left,line,color);
    for(const edge of [left,right]) {
      s.rect(edge-line/2,y,line,h,color);
      s.rect(edge-handle/2,y+h/2-handle*1.9,handle,handle*3.8,color,handle*.4);
      if (handle>6) s.rect(edge-1.6,y+h/2-handle,3.2,handle*2,o.grip||s.theme.paper,1.6);
    }
    return {left,right};
  });

  register("ui.cursor", (s,o,p) => {
    const {from,to,via=[to[0],from[1]],press=0,size=56,ring=0,
           fill="#fffefa",stroke="#131414",accent=s.theme.accent} = o;
    const t=clamp(p);
    const point=from.map((v,i)=>mix(mix(v,via[i],t),mix(via[i],to[i],t),t));
    const c=s.c;
    c.translate(...point);
    if (ring>0 && ring<1) s.scope(() => {
      c.globalAlpha*=(1-ring);
      c.beginPath();
      c.arc(0,0,(.15+ease.release(ring)*.82)*size,0,MD.TAU);
      c.lineWidth=size*.075;
      c.strokeStyle=accent;
      c.stroke();
    });
    const scale=size/56*(1-.19*clamp(press));
    c.scale(scale,scale);
    c.shadowBlur=7*s.scale;
    c.shadowColor="rgba(0,0,0,.3)";
    c.shadowOffsetY=4*s.scale;
    c.lineJoin="round";
    c.lineWidth=5;
    c.fillStyle=fill;
    c.strokeStyle=stroke;
    c.beginPath();
    c.moveTo(0,0);
    for(const [x,y] of [[4,45],[15,33],[25,55],[34,51],[24,29],[41,28]]) c.lineTo(x,y);
    c.closePath();
    c.stroke();
    c.shadowColor="transparent";
    c.fill();
    return point;
  });

  // Use the same similarity transform for the artwork and for the two contacts.
  register("ui.gesture", (s,o,p) => {
    const {from,to=from,content,pressure=1,release=0,radius=58,ink="#ffffff",
           fill="rgba(36,40,44,.22)",accent=s.theme.accent} = o;
    const valid = pts => Array.isArray(pts) && (pts.length===1 || pts.length===2) &&
      pts.every(v=>Array.isArray(v) && v.length===2 && v.every(Number.isFinite));
    if (!valid(from) || !valid(to) || from.length!==to.length || !(radius>0) ||
        ![pressure,release,radius].every(Number.isFinite))
      throw Error("Use one or two matching contact pairs, a positive radius and finite pressure and release");
    const center = pts=>pts[0].map((v,i)=>(v+pts.at(-1)[i])/2);
    const src=center(from), dst=center(to);
    const u=clamp(p), target=src.map((v,i)=>mix(v,dst[i],u));
    let angle=0, scale=1;
    if (from.length===2) {
      const vector=pts=>pts[1].map((v,i)=>v-pts[0][i]);
      const [x,y]=vector(from), [a,b]=vector(to);
      const first=Math.hypot(x,y), last=Math.hypot(a,b);
      if (!first || !last) throw Error("Separate the two contacts at each end");
      angle=u*Math.atan2(x*b-y*a,x*a+y*b);
      scale=Math.exp(Math.log(last/first)*u);
    }
    const transform = ([x,y])=>[
      target[0]+scale*((x-src[0])*Math.cos(angle)-(y-src[1])*Math.sin(angle)),
      target[1]+scale*((x-src[0])*Math.sin(angle)+(y-src[1])*Math.cos(angle))
    ];
    const state = {center:target,scale,angle,points:from.map(transform),transform};
    if(content) s.scope(c=>{
      c.translate(...target);
      c.rotate(angle);
      c.scale(scale,scale);
      c.translate(-src[0],-src[1]);
      content(s,state);
    });
    const t=clamp(pressure), up=clamp(release);
    for(const [x,y] of state.points) s.scope(c=>{
      const ring=(rad,color,line)=>{
        c.beginPath();
        c.arc(x,y,rad,0,MD.TAU);
        c.strokeStyle=color;
        c.lineWidth=line;
        c.stroke();
      };
      if(t>0) s.scope(()=>{
        c.globalAlpha*=t;
        const r=radius*(.68+.32*t);
        s.circle(x,y,r,fill);
        ring(r,"rgba(0,0,0,.27)",radius*.15);
        ring(r,ink,radius*.075);
        s.circle(x,y,radius*.16,ink);
      });
      if(up>0 && up<1) {
        c.globalAlpha*=1-up;
        ring(radius*(.83+ease.release(up)*.83),accent,radius*.083);
      }
    });
    return state;
  });

  // Scroll real rows under a fixed lens without recreating adjacent content at the selection.
  register("ui.picker", (s,o,p) => {
    const {x,y,w,items,row=112,from=0,to=items.length-1,visible=5,renderRow} = o;
    if (!items.length || ![from,to].every(n=>Number.isInteger(n) && n>=0 && n<items.length))
      throw Error("Picker index out of bounds");
    const center=mix(from,to,clamp(p));
    const c=s.c;
    c.beginPath();
    c.rect(x,y-row*visible/2,w,row*visible);
    c.clip();
    s.line(x,y-row/2,x+w,y-row/2,s.theme.rule,2);
    s.line(x,y+row/2,x+w,y+row/2,s.theme.rule,2);
    items.forEach((item,i) => {
      const dist=i-center;
      if (Math.abs(dist)>(visible+1)/2) return;
      const strength=1-ease.smooth(clamp(Math.abs(dist)));
      const mid=y+row*dist;
      s.scope(() => {
        c.globalAlpha*=clamp(1-Math.abs(dist)/(visible*.52))**1.55;
        if (renderRow) renderRow({item,i,mid,strength});
        else s.text(item,x+w/2,mid+row*.17,{id:(o.id||"picker")+"-"+i,align:"center",
          size:row*(.43+.12*strength),color:strength>.55?s.theme.accent:s.theme.ink,
          weight:600,maxWidth:w*.94,audit:Math.abs(dist)<visible/2-.5 && o.audit!==false});
      });
    });
    return center;
  });
})();

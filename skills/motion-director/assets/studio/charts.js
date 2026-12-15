/* Chart moves take data units. Gaps are explicit and all scales are fixed for the shot. */
(() => {
  "use strict";
  const {register, clamp, ease, mix} = MD;
  function scale(o, values) {
    if (!values.length || !values.every(Number.isFinite)) throw Error("Provide finite observations");
    let [lo, hi] = o.domain ?? [Math.min(0,...values), Math.max(0,...values)];
    if (lo === hi && !o.domain) hi = lo+1;
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo ||
        values.some(v => v < lo || v > hi)) throw Error("Chart domain must contain all observations");
    return v => o.y + o.h*(hi-v)/(hi-lo);
  }

  register("chart.trace", (s, o, p) => {
    const {x, y, w, h, values, color=s.theme.ink, width=8, dot=10} = o;
    const Y = scale(o, values.filter(v => v !== null));
    const times = o.times;
    if (times!==undefined && (!Array.isArray(times) || times.length!==values.length ||
        Array.from(times).some((v,i)=>!Number.isFinite(v) || (i>0 && v<=times[i-1])) ||
        !Number.isFinite(times.at(-1)-times[0])))
      throw Error("Use one strictly increasing finite time per observation");
    const X = i => x + (values.length===1 ? w/2 :
      times ? w*((times[i]-times[0])/(times.at(-1)-times[0])) : i*w/(values.length-1));
    const c = s.c;
    const edge = times && values.length>1 ? x+w*clamp(p) : X(clamp(p)*(values.length-1));
    s.scope(() => {
      c.beginPath();
      c.rect(x-width,y-width,edge-x+width+(p >= 1 ? width : 0),h+2*width);
      c.clip();
      c.beginPath();
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineJoin = "round";
      values.forEach((v,i) => {
        if (v === null) return;
        if (!i || values[i-1] === null) c.moveTo(X(i), Y(v));
        else c.lineTo(X(i), Y(v));
      });
      c.stroke();
    });
    values.forEach((v,i) => {
      if (v === null || X(i) > edge) return;
      s.circle(X(i), Y(v), dot, o.mark || color);
    });
    return values.map((v,i) => v === null ? null : [X(i),Y(v)]);
  });

  register("chart.waterfall", (s, o, p) => {
    const {values, x, w, up=s.theme.accent, down=s.theme.second,
           anchor=s.theme.ink, connectors=s.theme.muted, total=true} = o;
    if (!values?.length || !values.every(Number.isFinite)) throw Error("Expected signed changes");
    let sum = 0;
    const bars = values.map(delta => [sum, sum+=delta]);
    if (total) bars.push([0,sum]);
    const Y = scale(o, bars.flat());
    const slot=w/bars.length, width=slot*.69;
    const X = i => x + (i+.5)*slot;
    s.line(x, Y(0), x+w, Y(0), connectors, 2);
    bars.forEach(([a,b],i) => {
      const u = clamp(p*bars.length-i);
      if (i > 0 && u > 0) {
        s.line(X(i-1)+width/2, Y(bars[i-1][1]), X(i)-width/2, Y(bars[i-1][1]), connectors, 2);
      }
      if (!u) return;
      const height = (Y(b)-Y(a))*ease.smooth(u);
      const color = i === 0 || i === values.length ? anchor : b >= a ? up : down;
      if (height) s.rect(X(i)-width/2, Y(a), width, height, color);
      else s.line(X(i)-width/2,Y(a),X(i)+width/2,Y(a),color,3);
      if (o.label && u === 1) o.label({i,a,b,delta:b-a,x:X(i),y:Y(b),color});
    });
    return bars;
  });

  // A stable unit index survives the move between two grids, even when columns change.
  function grid(g, count) {
    const {x, y, w, h, columns, gap = 4, every = 1, gutter = 0} = g;
    if (![columns,every].every(v => Number.isInteger(v) && v > 0)) throw Error("Invalid grid grouping");
    const rows = Math.ceil(count/columns);
    const cw = (w-gap*(columns-1))/columns;
    const ch = (h-gap*(rows-1)-gutter*Math.floor((rows-1)/every))/rows;
    if (!(cw > 0 && ch > 0)) throw Error("Unit cells need more room");
    return i => {
      const col = i%columns, row = Math.floor(i/columns);
      return {x:x+col*(cw+gap)+cw/2,
              y:y+h-row*(ch+gap)-Math.floor(row/every)*gutter-ch/2, w:cw, h:ch};
    };
  }

  register("chart.units", (s, o, p) => {
    const {count=100, from, to=from, paint, active=count, stagger=0} = o;
    if (!Number.isInteger(count) || count < 1 || count > 10000 || !(stagger >= 0 && stagger < 1))
      throw Error("Invalid unit count or stagger");
    const A = grid(from, count), B = grid(to, count);
    const cells = [];
    for (let i=0; i<count; i++) {
      const a=A(i), b=B(i), u=clamp((p - stagger*i/count)/(1-stagger));
      const box = {x:mix(a.x,b.x,u), y:mix(a.y,b.y,u), w:mix(a.w,b.w,u), h:mix(a.h,b.h,u)};
      cells.push(box);
      const opt = paint ? paint(i,box,u) : {color:i < active ? s.theme.ink : s.theme.rule};
      if (!opt || opt.opacity === 0) continue;
      const {color, edge, lineWidth=2, angle=0, dx=0, dy=0, size=1, opacity=1, radius=0} = opt;
      s.scope(c => {
        c.globalAlpha *= clamp(opacity);
        c.translate(box.x+dx,box.y+dy);
        c.rotate(angle);
        c.scale(size,size);
        const x=-box.w/2, y=-box.h/2;
        if (color) s.rect(x,y,box.w,box.h,color,radius);
        if (edge) {
          c.strokeStyle = edge;
          c.lineWidth = lineWidth;
          c.strokeRect(x+lineWidth/2,y+lineWidth/2,box.w-lineWidth,box.h-lineWidth);
        }
        if (opt.detail) opt.detail(c,box);
      });
    }
    return cells;
  });

  register("chart.bracket", (s, o, p) => {
    const {x1,y1,x2,y2,depth=18,color=s.theme.accent,width=4,label} = o;
    const len = Math.hypot(x2-x1,y2-y1);
    if (!len) throw Error("Use two distinct bracket endpoints");
    const dx = (y1-y2)*depth/len, dy = (x2-x1)*depth/len;
    const t = ease.smooth(clamp(p));
    const midX=(x1+x2)/2, midY=(y1+y2)/2;
    const xa=mix(midX,x1,t), ya=mix(midY,y1,t), xb=mix(midX,x2,t), yb=mix(midY,y2,t);
    if (t > 0) {
      s.line(xa,ya,xb,yb,color,width);
      const cap = clamp(4*t-3);
      s.line(xa,ya,xa+dx*cap,ya+dy*cap,color,width);
      s.line(xb,yb,xb+dx*cap,yb+dy*cap,color,width);
    }
    if (label && t>.7) s.scope(c => {
      c.globalAlpha *= clamp((t-.7)/.3);
      label(midX,midY);
    });
  });
})();

/* Fixed-domain OHLC bars. A forming bar uses only the observed price prefix. */
(() => {
  "use strict";
  const {register,clamp}=MD;

  register("chart.candles",(s,o,p)=>{
    const {x,y,w,h,domain,values,current,body=.58,guide=null,
           up=s.theme.accent,down=s.theme.second,flat=s.theme.ink}=o;
    const live=current!==undefined;
    if (![x,y,w,h,x+w,y+h].every(Number.isFinite) || !(w>0 && h>0 && x+w>x && y+h>y))
      throw Error("Use a finite candle plot with positive dimensions");
    if (!Array.isArray(domain) || domain.length!==2 ||
        !Number.isFinite(domain[0]) || !Number.isFinite(domain[1]) ||
        !(domain[1]>domain[0]) || !Number.isFinite(domain[1]-domain[0]))
      throw Error("Supply a fixed increasing price domain");
    if (!Array.isArray(values) || (!values.length && !live) ||
        (live && (!Array.isArray(current) || !current.length)))
      throw Error("Use closed OHLC values and/or a nonempty current price series");
    const slot=w/(values.length+Number(live)), width=slot*body;
    const wick=o.wick===undefined?Math.min(4,width/4,h):o.wick;
    if (!Number.isFinite(body) || !(body>0 && body<=1) ||
        !Number.isFinite(wick) || !(wick>0 && wick<=width && wick<=h))
      throw Error("Use body in (0,1] and a positive wick within the body width and plot height");
    for (const color of [up,down,flat,...(guide===null?[]:[guide])])
      if (typeof color!=="string" || !color.trim() ||
          (globalThis.CSS && !CSS.supports("color",color)))
        throw Error("Use valid candle colors");

    const [lo,hi]=domain;
    const valid=v=>Number.isFinite(v) && lo<=v && v<=hi;
    const Y=v=>y+h*((hi-v)/(hi-lo));
    // Compare the boundary as a ratio so exact frame fractions survive rounding.
    const reached=n=>{
      const t=clamp(p), k=Math.floor(n*t);
      if (k>0 && t<k/n) return k-1;
      return k<n && t>=(k+1)/n?k+1:k;
    };
    const rows=Array.from(values,(row,i)=>{
      const {open,high,low,close}=row||{};
      if (![open,high,low,close].every(valid) || low>Math.min(open,close) || high<Math.max(open,close))
        throw Error("Invalid or out-of-domain OHLC bar at index "+i);
      return {open,high,low,close};
    });
    if (live) {
      const seen=1+reached(current.length-1);
      let low=current[0], high=low;
      for (let i=0;i<current.length;i++) {
        const v=current[i];
        if (!valid(v)) throw Error("Invalid or out-of-domain price at index "+i);
        if (i<seen) {low=Math.min(low,v); high=Math.max(high,v);}
      }
      rows.push({open:current[0],high,low,close:current[seen-1],seen});
    } else {
      rows.length=reached(rows.length);
    }
    const bars=rows.map((row,i)=>{
      const {open,high,low,close}=row, cx=x+(i+.5)*slot;
      const kind=close>open?"up":close<open?"down":"flat";
      return {...row,i,kind,color:{up,down,flat}[kind],x:cx,left:cx-width/2,right:cx+width/2,
        width,openY:Y(open),highY:Y(high),lowY:Y(low),closeY:Y(close)};
    });
    const rule=(left,cy,length,thickness,color)=>
      s.rect(left,clamp(cy-thickness/2,y,y+h-thickness),length,thickness,color);
    if (guide!==null && bars.length) rule(x,bars.at(-1).closeY,w,Math.min(2,wick),guide);
    for (const b of bars) {
      const {x,left,openY,highY,lowY,closeY,color}=b;
      const doji=b.kind==="flat";
      const top=doji?clamp(openY-wick/2,y,y+h-wick):Math.min(openY,closeY);
      const bottom=doji?top+wick:Math.max(openY,closeY);
      if (top>highY) s.rect(x-wick/2,highY,wick,top-highY,color);
      if (bottom<lowY) s.rect(x-wick/2,bottom,wick,lowY-bottom,color);
      s.rect(left,top,width,bottom-top,color);
    }
    return bars;
  });
})();

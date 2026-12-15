/* Bounded, deterministic effects. The texture stays attached to its drawing coordinates. */
(() => {
  "use strict";
  const {register,mix,clamp,noise,TAU}=MD;
  // Average isolated, transparent subframes. Parent transforms and clip paths apply once.
  const shutters=new WeakMap();
  function buffer(src){
    const el=document.createElement("canvas");
    el.width=src.width;el.height=src.height;
    return el.getContext("2d",{willReadFrequently:true});
  }
  register("fx.shutter",(s,o)=>{
    const {content,samples=5,exposure=.5}=o;
    if(typeof content!=="function" || !Number.isInteger(samples) || samples%2!==1 ||
       samples<1 || samples>31 || !Number.isFinite(exposure) || exposure<0 || exposure>2)
      throw Error("Use a drawing callback, 1–31 odd samples and 0–2 frames of exposure");
    if(samples===1 || !exposure)return content(s);
    if(s.shutterPass)throw Error("Keep exposure passes separate");
    if(!shutters.has(s.canvas))shutters.set(s.canvas,[buffer(s.canvas),buffer(s.canvas)]);
    const [sample,accum]=shutters.get(s.canvas);
    const {width,height}=s.canvas;
    if(sample.canvas.width!==width||sample.canvas.height!==height){
      for(const ctx of [sample,accum]){
        ctx.canvas.width=width;
        ctx.canvas.height=height;
      }
    }
    accum.clearRect(0,0,width,height);
    accum.globalCompositeOperation="lighter";
    const transform=s.c.getTransform();
    let result;
    for(let i=0;i<samples;i++){
      const center=i===(samples-1)/2;
      const delta=((i+.5)/samples-.5)*exposure;
      const local=clamp(s.local+delta,0,s.shot.frames-1);
      const frame=s.frame+(local-s.local);
      const layer=Object.assign(Object.create(s),{canvas:sample.canvas,c:sample,frame,local,
        time:frame/s.fps,boxes:center?s.boxes:[],shutterPass:true});
      sample.clearRect(0,0,width,height);
      layer.scope(()=>{
        sample.setTransform(transform);
        const value=content(layer);
        if(center)result=value;
      });
      const unit=255/samples;
      accum.globalAlpha=(Math.round((i+1)*unit)-Math.round(i*unit))/255;
      accum.drawImage(sample.canvas,0,0);
    }
    s.c.resetTransform();
    s.c.drawImage(accum.canvas,0,0);
    return result;
  });
  const tiles=new Map();
  function sheet(seed) {
    if(tiles.has(seed)) return tiles.get(seed);
    const tile=document.createElement("canvas");
    tile.width=tile.height=384;
    const c=tile.getContext("2d",{willReadFrequently:true});
    const image=c.createImageData(tile.width,tile.height);
    for(let i=0;i<image.data.length;i+=4){
      const n=mix(noise(i,seed),noise(i+1,seed),.38);
      image.data[i]=image.data[i+1]=image.data[i+2]=n>.5?255:0;
      image.data[i+3]=Math.abs(n-.5)*365;
    }
    c.putImageData(image,0,0);
    c.lineWidth=.7;
    for(let i=0;i<1300;i++) {
      const x=noise(i,seed+2)*384,y=noise(i,seed+3)*384;
      const a=TAU*noise(i,seed+4);
      c.beginPath();
      c.moveTo(x,y);c.lineTo(x+Math.cos(a)*6,y+Math.sin(a)*4);
      c.strokeStyle=i%2?"rgba(92,58,9,.45)":"rgba(255,250,228,.54)";
      c.stroke();
    }
    if(tiles.size>=8)tiles.delete(tiles.keys().next().value);
    tiles.set(seed,tile);
    return tile;
  }
  register("fx.fiber",(s,o,p)=>{
    const {seed=4,opacity=.17,scale=1.1,x=0,y=0,w=s.w,h=s.h,blend="source-over"}=o;
    if(!Number.isInteger(seed) || !(scale>0)) throw Error("Use a fixed integer seed and a positive scale");
    const c=s.c;
    c.globalCompositeOperation=blend;
    c.globalAlpha*=clamp(opacity*p);
    c.scale(scale,scale);
    c.fillStyle=c.createPattern(sheet(seed),"repeat");
    c.fillRect(x/scale,y/scale,w/scale,h/scale);
  });

  // A beam in a scattering medium. Paint foreground occluders after this layer.
  register("fx.beam",(s,o,p)=>{
    const {x,y,from=-.35,to=.35,length=900,width=180,color=s.theme.accent,
      power=.66,softness=.6,seed=1,dust=95,source=12}=o;
    if(!(length>0 && width>0 && softness>=0 && softness<=1) ||
      !Number.isInteger(dust) || dust<0 || dust>3000) throw Error("Check beam cone and particle count");
    const c=s.c;
    const angle=mix(from,to,p);
    c.translate(x,y);
    c.rotate(angle);
    c.globalCompositeOperation="screen";
    const alpha=c.globalAlpha*clamp(power);
    // Integrate overlapping cones with smooth falloff at the outer edge.
    const layers=20;
    const fade=c.createLinearGradient(0,0,length,0);
    fade.addColorStop(0,color);fade.addColorStop(.24,color);fade.addColorStop(1,"transparent");
    c.fillStyle=fade;
    for(let i=0;i<layers;i++){
      const q=i/(layers-1), r=width*(1-q*softness);
      c.globalAlpha=alpha*(.8+.5*q)/layers;
      c.beginPath();
      c.moveTo(0,-source*.3);c.lineTo(length,-r);
      c.lineTo(length,r);c.lineTo(0,source*.3);c.closePath();c.fill();
    }
    for(let i=0;i<dust;i++){
      const u=Math.sqrt(noise(i,seed));
      const a=noise(i,seed+1)*2-1;
      c.globalAlpha=alpha*(1-u*u)*(1-a*a)*(.32+.23*Math.sin(TAU*(noise(i,seed+2)+p)));
      s.circle(length*u,width*(a+.06*p)*u,noise(i,seed+3)*1.8+.6,color);
    }
    const halo=c.createRadialGradient(0,0,0,0,0,source*8);
    halo.addColorStop(0,color);halo.addColorStop(1,"transparent");
    c.globalAlpha=alpha*.72;
    s.circle(0,0,source*8,halo);
    c.globalAlpha=alpha;
    s.circle(0,0,source,color);
    return {angle,x:x+length*Math.cos(angle),y:y+length*Math.sin(angle)};
  });

  // Read the current image once, before reflecting it. Work in whole backing rows
  // to avoid hairline gaps between strips at a fractional proof scale.
  const waters=new WeakMap();
  register("fx.water",(s,o,p)=>{
    const {line,x=0,w=s.w-x,depth=s.h-line,span=Math.min(line,depth),
      amplitude=13,period=34,cycles=1,tint="#082956",opacity=.78}=o;
    const c=s.c,m=c.getTransform();
    if(![line,x,w,depth,span,amplitude,period,cycles,opacity].every(Number.isFinite) ||
       Math.min(w,span,depth,period)<=0 || opacity<0 || opacity>1 || amplitude<0 ||
       m.b || m.c || m.a<=0 || m.d<=0)
      throw Error("Use positive dimensions and a horizontal waterline");
    const left=Math.round(x*m.a+m.e),top=Math.round((line-span)*m.d+m.f);
    const y=Math.round(line*m.d+m.f);
    const width=Math.round((x+w)*m.a+m.e)-left;
    const height=Math.round((line+depth)*m.d+m.f)-y;
    if(left<0 || top<0 || left+width>s.canvas.width || y+height>s.canvas.height ||
       width<1 || height<1 || y<=top)
      throw Error("Keep the reflection and its source inside the current canvas");
    let layer=waters.get(s);
    if(!layer){
      layer=buffer(s.canvas);
      waters.set(s,layer);
    }
    // Stretch the mirror once. Pad departing rows with their own edge color.
    layer.setTransform(1,0,0,-1,0,height);
    layer.clearRect(0,0,width,height);
    layer.drawImage(s.canvas,left,top,width,y-top,0,0,width,height);
    c.resetTransform();
    c.imageSmoothingEnabled=false;
    c.fillStyle=tint;
    c.fillRect(left,y,width,height);
    c.globalAlpha*=opacity;
    const phase=p*cycles*TAU;
    let bands=0;
    for(let j=0;j<height;){
      const q=j/height;
      const step=amplitude===0?height:Math.min(height-j,Math.max(1,Math.round((1+q*2.5)*m.d)));
      // Short ripples on the far shore, longer swells near the camera.
      const a=TAU*depth/period*Math.log1p(q*3)*.65;
      const wind=Math.sin(a*1.17-phase)+.48*Math.cos(a*2.29+phase*1.6);
      const ripple=.32*Math.sin(a*4.6-phase*2.3)+.2*Math.cos(a*8.72+phase);
      const gain=amplitude*q**.78;
      const dx=clamp(Math.round((wind+ripple)*gain*m.a),1-width,width-1);
      const src=clamp(j+Math.round((.5*wind+1.3*ripple)*gain*m.d),0,height-step);
      const n=width-Math.abs(dx);
      layerRow(Math.max(-dx,0),n,Math.max(0,dx),n);
      if(dx>0)layerRow(0,1,0,dx);
      if(dx<0)layerRow(width-1,1,n,-dx);
      function layerRow(start,sw,dest,dw){
        c.drawImage(layer.canvas,start,src,sw,step,left+dest,y+j,dw,step);
      }
      j+=step;
      bands++;
    }
    return {left,y,width,height,bands};
  });

  // Absolute positions and derivatives from a shared wind field. Near flakes
  // move faster and expose longer tracks. Wrap outside the visible region.
  register("fx.snow",(s,o,p)=>{
    const {count=170,seed=8,wind=-112,fall=115,gust=38,radius=3,exposure=.52,
      seconds=((o.frames??s.frames)-1)/s.fps,
      color="#fff9e5",opacity=.83,x=0,y=0,w=s.w,h=s.h}=o;
    if(!Number.isSafeInteger(count) || count<0 || count>12000 || !Number.isSafeInteger(seed) ||
       ![wind,fall,gust,radius,seconds,exposure,opacity,x,y,w,h].every(Number.isFinite) ||
       Math.min(radius,w,h)<=0 || Math.min(fall,seconds,exposure,opacity,gust)<0 ||
       opacity>1 || exposure>2)
      throw Error("Check snow dimensions, speed, seed, density and exposure");
    const c=s.c,t=p*seconds,shutter=exposure/s.fps;
    const pad=2*radius+shutter*(Math.abs(wind)+fall+gust*3);
    const wrap=(a,b)=>a-b*Math.floor(a/b);
    const alpha=c.globalAlpha*opacity;
    c.beginPath();c.rect(x,y,w,h);c.clip();
    c.lineCap="round";
    const points=[];
    for(let i=0;i<count;i++){
      const z=.27+noise(i,seed+2)**2*1.24;
      const a=noise(i,seed+3)*TAU+t*.97;
      const b=noise(i,seed+4)*TAU+t*1.53;
      const drift=wind*(.94+.12*noise(i,seed+5));
      const vertical=fall*(.76+.48*noise(i,seed+6));
      const sx=z*(drift*t+gust*(Math.sin(a)+.31*Math.cos(b)));
      const sy=z*(vertical*t+gust*.15*Math.sin(b));
      const px=x+wrap(noise(i,seed)*(w+pad*2)+sx,w+pad*2)-pad;
      const py=y+wrap(noise(i,seed+1)*(h+pad*2)+sy,h+pad*2)-pad;
      const vx=z*(drift+gust*(.97*Math.cos(a)-.31*1.53*Math.sin(b)));
      const vy=z*(vertical+gust*.15*1.53*Math.cos(b));
      const r=z*radius;
      c.globalAlpha=alpha*(.56+.28*z)*(.84+.16*Math.cos(a+b));
      if(shutter*Math.hypot(vx,vy)>.5)
        s.line(px-vx*shutter/2,py-vy*shutter/2,px+vx*shutter/2,py+vy*shutter/2,color,2*r);
      else s.circle(px,py,r,color);
      points.push({x:px,y:py,vx,vy,r});
    }
    return points;
  });

  // Project a seeded orbital spray onto a supplied set of landing points.
  // This is an analytic trajectory, so the same frame needs no prior simulation.
  register("fx.gather",(s,o,p)=>{
    const {x=s.w/2,y=s.h/2,targets,radius=600,size=5,seed=12,turns=.62,stagger=.35,
      color=s.theme.accent,shutter=.012,origin=[x,y]}=o;
    if(!targets?.length || targets.length>50000 || !(stagger>=0 && stagger<1) || shutter<0)
      throw Error("Use 1 to 50,000 targets and a fractional stagger");
    if(!origin || ![origin[0],origin[1],radius,seed,turns,shutter].every(Number.isFinite))
      throw Error("Use finite particle coordinates and motion parameters");
    const c=s.c;
    c.lineCap="round";
    return targets.map(([tx,ty],i)=>{
      if(!Number.isFinite(tx)||!Number.isFinite(ty))throw Error("Invalid target at "+i);
      const start=noise(i,seed)*stagger;
      const a=noise(i,seed+1)*TAU, distance=radius*Math.sqrt(noise(i,seed+2));
      const speed=turns*(.5+.65*noise(i,seed+3));
      const u=t=>clamp((t-start)/(1-stagger));
      const point=t=>{
        const v=MD.ease.glide(u(t));
        const theta=a+TAU*v*speed;
        const r=distance*(1-v);
        return [mix(origin[0],tx,v)+Math.cos(theta)*r,mix(origin[1],ty,v)+Math.sin(theta)*r];
      };
      const pos=point(p);
      const r=typeof size==="function"?size(i,u(p)):size;
      const ink=typeof color==="function"?color(i,u(p)):color;
      if(shutter>0 && u(p)>0 && u(p)<1) s.line(...point(p-shutter),...pos,ink,r*2);
      else s.circle(...pos,r,ink);
      return pos;
    });
  });
})();

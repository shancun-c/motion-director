/* Geometry is independent of duration. Path parameters are fractions of distance. */
(() => {
  "use strict";
  const {register,mix,clamp,TAU}=MD;
  // A measured take keeps sample times through pauses, reversals and changes of depth.
  register("shape.follow",(s,o,p)=>{
    const {keys,content,facing=false,x=0,y=0,w=s.w,h=s.h}=o;
    if (!Array.isArray(keys) || keys.length<2 || typeof content!=="function" ||
        !keys.every((v,i)=>Array.isArray(v) && v.length===4 && v.every(Number.isFinite) &&
          (i===0 || v[0]>keys[i-1][0]) && v[3]>0) || !(w>0 && h>0))
      throw Error("Use increasing [time,x,y,diameter] keys and a drawing callback");
    const frame=mix(keys[0][0],keys.at(-1)[0],clamp(p));
    let lo=0, hi=keys.length-1;
    while (hi-lo>1){
      const m=(lo+hi)>>1;
      if (keys[m][0]<=frame) lo=m;
      else hi=m;
    }
    const a=keys[lo], b=keys[hi], u=(frame-a[0])/(b[0]-a[0]);
    const pose={frame,x:x+mix(a[1],b[1],u)*w,y:y+mix(a[2],b[2],u)*h,
      d:mix(a[3],b[3],u)*Math.min(w,h),angle:Math.atan2((b[2]-a[2])*h,(b[1]-a[1])*w)};
    s.c.translate(pose.x,pose.y);
    if(facing) s.c.rotate(pose.angle);
    content(pose,s);
    return pose;
  });

  const mod=t=>t-Math.floor(t);
  const interpolate=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];

  function contour(vertices,closed) {
    if(!Array.isArray(vertices) || vertices.length < (closed?3:2) ||
       !vertices.every(v=>Array.isArray(v) && v.length===2 && v.every(Number.isFinite)))
      throw Error("Use a path of finite [x,y] vertices");
    const points=[vertices[0]], lengths=[0];
    let length=0,area=0;
    for(let i=1;i<vertices.length+Number(closed);i++){
      const a=points[points.length-1], b=vertices[i%vertices.length];
      const dl=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(dl<1e-8) continue;
      area+=a[0]*b[1]-a[1]*b[0];
      points.push(b);length+=dl;lengths.push(length);
    }
    if(!length || (closed && Math.abs(area)<1e-7)) throw Error("Degenerate contour");
    const knots=lengths.map(d=>d/length);
    function sample(t) {
      const u=closed?mod(t):clamp(t);
      let low=0,high=knots.length-1;
      while(high>low+1){
        const mid=(low+high)>>1;
        if(knots[mid]<=u) low=mid; else high=mid;
      }
      return interpolate(points[low],points[high],(u-knots[low])/(knots[high]-knots[low]));
    }
    return {points,knots,length,sample,area:area/2};
  }

  function polygon(c,points,fill,stroke,width=2,closed=true) {
    c.beginPath();
    c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++) c.lineTo(...points[i]);
    if(closed)c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke && width>0){
      c.lineWidth=width;c.strokeStyle=stroke;c.lineCap="round";c.lineJoin="round";c.stroke();
    }
  }

  // Preserve every corner of both silhouettes. Align winding and minimize travel at the seam.
  register("shape.morph",(s,o,p)=>{
    const {from,to,seam="auto",color=s.theme.ink,stroke,width}=o;
    const a=contour(from,true);
    let b=contour(to,true);
    if(a.area*b.area<0) b=contour([to[0],...to.slice(1).reverse()],true);
    let offset=seam;
    if (seam==="auto") {
      let best=Infinity;
      const ring=Array.from({length:32},(_,i)=>a.sample(i/32));
      for(let j=0;j<64;j++){
        let cost=0;
        for(let i=0;i<ring.length;i++){
          const u=ring[i], v=b.sample(i/32+j/64);
          cost+=(u[0]-v[0])**2+(u[1]-v[1])**2;
        }
        if(cost<best){best=cost; offset=j/64;}
      }
    }
    if(!Number.isFinite(offset)) throw Error("Use auto or a fractional seam");
    const stops=Array.from(new Set([...a.knots,...b.knots.map(t=>mod(t-offset))])).sort((a,b)=>a-b);
    const points=stops.map(t=>interpolate(a.sample(t),b.sample(t+offset),p));
    polygon(s.c,points,color,stroke,width);
    return {points,offset};
  });

  // A pen, a moving dash and a path-following marker share one length parameter.
  register("shape.pen",(s,o,p)=>{
    const {points,trail=1,width=8,color=s.theme.accent,nib,closed=false}=o;
    if (!(trail>=0 && trail<=1)) throw Error("trail must be a fraction of the path");
    const path=contour(points,closed);
    const end=clamp(p),start=Math.max(0,end-trail);
    const slice=[path.sample(start)];
    path.knots.forEach((t,i)=>{
      if(t>start && t<end) slice.push(path.points[i]);
    });
    const tip=path.sample(end);
    slice.push(tip);
    if(end>start) polygon(s.c,slice,null,color,width,false);
    const left=path.sample(end-.0001),right=path.sample(end+.0001);
    const angle=Math.atan2(right[1]-left[1],right[0]-left[0]);
    const info={x:tip[0],y:tip[1],angle,length:path.length*end,total:path.length};
    if(nib) nib(info);
    return info;
  });

  // A crease is a local X-axis. Two independent paper faces rotate away from it.
  register("shape.fold",(s,o,p)=>{
    const {x,y,length,width,angle=0,lift=.26,splay=.04,
      profile=[[0,0],[.16,.48],[.41,.94],[.63,1],[.88,.66],[1,0]],
      colors=[s.theme.second,s.theme.accent],shadow=.22,grain,light=[.32,.65]}=o;
    if(!(length>0 && width>0) || profile.length<3 || !profile.every(pair=>
        pair.length===2 && pair.every(Number.isFinite) && pair[1]>=0))
      throw Error("Use a positive paper length, width and a nonnegative section");
    const c=s.c;
    const tilt=mix(Math.PI/2,lift,p);
    const cs=Math.cos(angle),sn=Math.sin(angle);
    const faces=[-1,1].map((side,i)=>{
      const projected=[],cast=[];
      const lean=tilt+side*splay*p;
      for(const [u,v] of profile) {
        const dz=v*width*Math.sin(lean);
        const dx=u*length,dy=side*v*width*Math.cos(lean);
        const pt=[x+dx*cs-dy*sn,y+dx*sn+dy*cs];
        projected.push(pt);
        cast.push([pt[0]+light[0]*dz,pt[1]+light[1]*dz]);
      }
      return {side,i,projected,cast,lean};
    });
    if(shadow>0 && p>0) s.scope(()=>{
      c.globalAlpha*=clamp(shadow)*clamp(p*4);
      for(const face of faces) polygon(c,face.cast,"#361d0e");
    });
    if(p>0) for(const face of faces) s.scope(()=>{
      const base=colors[face.i];
      polygon(c,face.projected,base);
      c.clip();
      const nx=-sn*face.side,ny=cs*face.side;
      const span=width*Math.max(.01,Math.cos(face.lean));
      const reflection=c.createLinearGradient(x,y,x+span*nx,y+span*ny);
      const shade=.14+.34*Math.sin(face.lean)**2;
      reflection.addColorStop(0,"rgba(29,13,5,"+shade+")");
      reflection.addColorStop(.2,"rgba(37,19,8,.05)");
      reflection.addColorStop(1,face.i?"rgba(0,0,0,.03)":"rgba(255,253,219,.20)");
      polygon(c,face.projected,reflection);
      if(grain) grain(face);
    });
    return faces;
  });

  // Nested closed phase curves. Integer lobes and rotations ensure a periodic seam.
  register("shape.phase",(s,o,p)=>{
    const {x,y,radius,spread=.36,amplitude=.19,lobes=4,cycles=1,twist=1.5,
      inner=0,layers=40,samples=240,width=2.5,color=s.theme.ink,angle=0}=o;
    if(![layers,lobes,samples].every(Number.isInteger) || layers<1 || layers>400 ||
        lobes<1 || samples<lobes*4 || samples*layers>240000 || !(radius>inner && inner>=0))
      throw Error("Check phase resolution, number of layers and radius");
    const offsets=[];
    for(let i=0;i<layers;i++){
      const v=i/Math.max(1,layers-1);
      const ring=[];
      for(let j=0;j<samples;j++) {
        const a=TAU*j/samples;
        const b=a*lobes+(v*twist-p*cycles)*TAU;
        const raw=radius*(1+spread*(v-.5)+amplitude*(Math.sin(b)+.28*Math.cos(b*2+TAU*p*cycles)));
        const bend=radius*.126;
        // Gently compress inward excursions to keep a clear central aperture.
        const r=inner && raw<inner+bend ? inner+bend*Math.exp((raw-inner)/bend-1) : raw;
        const theta=a+angle+.12*Math.cos(b+p*cycles*TAU);
        ring.push([x+Math.cos(theta)*r,y+Math.sin(theta)*r]);
      }
      const ink=typeof color==="function"?color(i,v):color;
      polygon(s.c,ring,null,ink,typeof width==="function"?width(i,v):width);
      offsets.push(ring[0]);
    }
    return offsets;
  });
})();

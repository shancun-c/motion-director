/* Shared drawing tools. Each print layer is made from original paths, never a photograph. */
globalThis.Post = (() => {
  "use strict";
  const {mix,noise,TAU,clamp,ease}=MD;
  const {sin,cos,PI}=Math;
  const range=(a,b,n,seed)=>mix(a,b,noise(n,seed));
  const tween=(f,a,b,mode="smooth")=>ease[mode](clamp((f-a)/(b-a)));
  const inks={navy:"#091738",paper:"#fae8bf",red:"#cd312a",white:"#fff1c8",coal:"#080e24"};
  function box(c,x,y,w,h,fill,r=0){
    c.fillStyle=fill;
    if(!r)return c.fillRect(x,y,w,h);
    c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function oval(c,x,y,rx,ry,fill,angle=0){
    c.fillStyle=fill;
    c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fill();
  }
  const disk=(c,x,y,r,fill)=>oval(c,x,y,r,r,fill);
  const paths=new Map();
  function path(c,d,fill,stroke,width=1){
    if(!paths.has(d)){
      if(paths.size>420)paths.clear();
      paths.set(d,new Path2D(d));
    }
    const item=paths.get(d);
    if(fill){c.fillStyle=fill;c.fill(item);}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(item);}
    return item;
  }
  function poly(c,pts,fill,stroke,width=1){
    c.beginPath();
    for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  const line=(c,x,y,u,v,color,width=1)=>poly(c,[x,y,u,v],null,color,width);
  const ring=(c,x,y,r,color,width=1)=>{
    c.beginPath();c.arc(x,y,r,0,TAU);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  };
  function stops(g,colors){
    colors.forEach((v,i)=>Array.isArray(v)?g.addColorStop(...v):g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  const grad=(c,x,y,u,v,...colors)=>stops(c.createLinearGradient(x,y,u,v),colors);
  const down=(c,y,v,...colors)=>grad(c,0,y,0,v,...colors);
  const halo=(c,x,y,r,...colors)=>stops(c.createRadialGradient(x,y,0,x,y,r),colors);
  function sheet(w,h,paint){
    const el=document.createElement("canvas");
    el.width=w;el.height=h;
    paint(el.getContext("2d",{willReadFrequently:true}));
    return el;
  }
  const memo=new Map();
  function plate(name,w,h,paint){
    if(!memo.has(name))memo.set(name,sheet(w,h,paint));
    return memo.get(name);
  }
  // Roughen a hand-drawn slope along its tangent. Each pass is fixed to the land.
  function ridge(points,seed,step=8,gain=.36){
    const out=points.slice(0,2);
    for(let i=2;i<points.length;i+=2){
      const x=points[i-2],y=points[i-1],dx=points[i]-x,dy=points[i+1]-y;
      const length=Math.hypot(dx,dy);
      const n=Math.ceil(length/step);
      for(let k=1;k<n;k++){
        const h=(noise(i*1000+k,seed)-.5)*2*step*gain;
        out.push(x+dx*k/n-dy/length*h,y+dy*k/n+dx/length*h);
      }
      out.push(x+dx,y+dy);
    }
    return out;
  }
  function finish(s){
    const c=s.c;
    box(c,0,0,1920,1080,halo(c,942,507,1172,"#0a122300",[.64,"#0a122300"],"#0607203b"));
    s.use("fx.fiber",{seed:753,p:1,scale:1.17,opacity:.141,blend:"soft-light"});
    s.use("fx.fiber",{seed:43,p:1,scale:1.35,opacity:.058});
  }
  return {mix,noise,TAU,clamp,PI,sin,cos,range,tween,inks,box,oval,disk,path,poly,line,ring,
          grad,down,halo,sheet,plate,ridge,finish};
})();

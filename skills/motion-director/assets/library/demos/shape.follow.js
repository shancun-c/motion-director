globalThis.drawFrame=s=>{
  const {c,w,h,theme:t}=s;
  s.fill("#df3b1d");
  const keys=Array.from({length:361},(_,i)=>{
    const u=i/360, a=u*MD.TAU, x=.15+.7*u+.135*Math.sin(a), y=.68-.36*u-.32*Math.sin(a);
    return [i/4,s.tall?1-y:x,s.tall?1-x:y,.232+.116*Math.sin(u*Math.PI)**2];
  });
  const draw=(pts,ink)=>{
    c.beginPath();
    pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.closePath();c.fillStyle=ink;c.fill();
  };
  const progress=s.at(0,90,"sine");
  c.lineCap="round";
  for(const past of [false,true]) {
    c.beginPath();
    for(const [i,x,y] of keys){
      if(past && i/90>progress)break;
      if(i)c.lineTo(x*w,y*h);
      else c.moveTo(x*w,y*h);
    }
    c.setLineDash(past?[19,19]:[1,23]);
    c.strokeStyle=past?"#ffeec3":"#a72d18";
    c.lineWidth=past?5:4;
    c.stroke();
  }
  s.use("shape.follow",{keys,p:progress,facing:true,content:({d,frame})=>{
    c.scale(d,d);
    const bank=.26+.12*Math.sin(frame/6);
    draw([[-.54,-bank],[.67,0],[-.17,.045]],"#fff4d4");
    draw([[-.17,.045],[.67,0],[-.36,.29]],"#f5bd2e");
    draw([[-.17,.045],[.67,0],[-.29,.12]],t.ink);
    draw([[-.17,.045],[-.29,.12],[-.23,.04]],"#91301f");
  }});
};

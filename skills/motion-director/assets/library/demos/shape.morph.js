globalThis.drawFrame = s => {
  const {w,h,theme:t,c}=s;
  c.translate(w/2,h/2);
  const ring=(n,radius)=>Array.from({length:n},(_,i)=>{
    const angle=MD.TAU*i/n-Math.PI/2;
    const r=typeof radius==="function"?radius(i):radius;
    return [r*Math.cos(angle),r*Math.sin(angle)];
  });
  const from=ring(4,405),to=ring(18,i=>i%2?203:397);
  const u=s.at(4,58);
  for(let i=2;i>=0;i--) {
    const p=MD.ease.glide(MD.clamp((u-.075*i)/.85));
    s.scope(()=>{
      c.rotate(.27*(i-1.5)*(1-p));
      c.translate(i*28*(1-p),-i*33*(1-p));
      s.use("shape.morph",{p,from,to,color:[t.ink,t.accent,t.second][i]});
    });
  }
  s.circle(0,0,51,t.paper);
};

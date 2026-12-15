globalThis.drawFrame = s => {
  const {w,h,theme:t,c}=s;
  const mid=[w/2,h/2];
  s.use("camera.dolly",{to:[mid[0]+196,mid[1]-112,5.2],p:s.at(6,73,"glide"),content:()=>{
    c.translate(...mid);
    s.rect(-390,-340,780,680,t.ink,91);
    for(let j=-2;j<=2;j++) for(let i=-3;i<=3;i++){
      const x=i*98, y=j*112;
      const hot=i===2 && j===-1;
      s.circle(x,y,37,hot?t.accent:"#080909");
      s.circle(x,y,24,hot?t.paper:"#45494c");
      s.circle(x,y,15,t.ink);
      if(hot)for(let n=0;n<12;n++) {
        const a=n*MD.TAU/12;
        s.circle(x+30*Math.cos(a),y+30*Math.sin(a),1.6,t.paper);
      }
    }
  }});
};

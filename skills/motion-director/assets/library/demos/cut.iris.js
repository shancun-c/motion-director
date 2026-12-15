globalThis.drawFrame = s => {
  const {w,h,theme:t}=s;
  const x=w/2,y=h*.45;
  const draw=night=>{
    s.fill(night?t.paper:"#c6552d");
    if(night)for(let i=0;i<110;i++)s.circle(w*MD.noise(i,1),h*MD.noise(i,2),2+i%2,t.ink);
    s.circle(x,y,256,night?t.ink:"#ffd47d");
    if(night)s.circle(x+94,y-56,216,t.paper);
    const lake=h*.685;
    s.rect(0,lake,w,h-lake,night?"#12303c":"#98342a");
    for(let i=0;i<26;i++){
      const v=i/26, size=170*(1-v)*MD.noise(i,4)+16;
      const mid=x+57*Math.sin(i+s.frame*.05);
      s.line(mid-size,lake+v*h*.313,mid+size,lake+v*h*.313,night?t.second:"#fda66d",6);
    }
  };
  draw(false);
  s.use("cut.iris",{x,y,rim:7,color:"#ffe9ad",start:9,frames:59,curve:"glide",content:()=>draw(true)});
};

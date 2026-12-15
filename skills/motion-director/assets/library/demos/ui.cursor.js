globalThis.drawFrame = s => {
  const {w,h,tall,theme:t,c}=s;
  const x=w/2,y=h/2, press=s.at(35,7,"smooth")-s.at(41,10,"release");
  s.scope(()=>{
    c.translate(x,y);c.scale(1-.08*press,1-.08*press);
    s.circle(0,13,214,t.rule);s.circle(0,0,214,"#fff");
    const u=s.at(41,12,"glide"),r=143-21*u;
    s.rect(-r,-r,r*2,r*2,t.accent,r*(1-.8*u));
  });
  s.use("ui.cursor",{from:[w*.15,h*.77],via:[w*.59,h*.8],to:[x+57,y+33],
    p:s.at(3,33,"glide"),size:tall?112:120,ring:s.at(41,26),press});
};

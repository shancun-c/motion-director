globalThis.drawFrame = s => {
  const {w,h,c,tall,theme:t}=s;
  const from={x:w*.5-303,y:h*.5-303,w:606,h:606,r:152};
  s.fill(t.ink);
  s.use("cut.match",{from,p:s.at(7,59,"glide"),content:box=>{
    const center=box.x+box.w/2;
    const horizon=box.y+box.h*.62;
    const r=Math.min(box.w,box.h)*.231;
    const sunX=center+box.w*.17*s.at(8,58,"sine");
    s.fill("#f07043");
    s.circle(sunX,horizon-r*.33,r,"#ffe7a1");
    s.rect(0,horizon,w,h-horizon,"#2a565d");
    for(let i=1;i<24;i++){
      const v=i/24, width=Math.max(9,r*(1-v)*MD.noise(i,52));
      const dx=width*.65*Math.sin(i*4+s.time);
      const y=horizon+(1-.62)*box.h*v;
      s.line(sunX+dx-width,y,sunX+dx+width,y,"#fcad69",4);
    }
  }});
};

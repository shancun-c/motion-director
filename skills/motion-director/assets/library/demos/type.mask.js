globalThis.drawFrame = s => {
  const {w,h,tall,theme:t}=s;
  const width=w*.82, x=(w-width)/2, base=h/2+(tall?95:112);
  const e=s.at(0,24,"glide");
  s.line(x,base+74,x+width*e,base+74,t.accent,12);
  s.use("type.mask",{id:"lead",text:s.plan.title,x,y:base,size:tall?212:304,maxWidth:width,
    start:8,frames:53,lift:1.54,font:t.sans,weight:600,tracking:-.052});
  s.use("type.mask",{id:"mark",text:"01",x,y:base-(tall?261:350),
    font:t.mono,weight:500,size:65,color:t.accent,start:30,frames:29});
};

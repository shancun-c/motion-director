globalThis.drawFrame = s => {
  const {w,h,tall,theme:t}=s;
  const u=s.at(10,48,"glide");
  s.use("type.reel",{id:"readout",x:w/2,y:h/2+73,align:"center",from:83.5,to:96.5,
    decimals:1,suffix:"%",size:tall?270:376,maxWidth:w*.88,font:t.display,
    color:t.ink,delay:.42,p:s.at(10,48)});
  const left=w*.118, width=w*.764, y=h/2+240;
  s.line(left,y,left+width,y,t.rule,10);
  s.line(left,y,left+width*MD.mix(.835,.965,u),y,t.second,10);
  s.circle(left+width*MD.mix(.835,.965,u),y,22,t.second);
};

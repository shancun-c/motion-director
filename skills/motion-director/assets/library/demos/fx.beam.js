globalThis.drawFrame = s => {
  const {w,h,tall,theme:t}=s;
  const light=s.use("fx.beam",{x:w*.138,y:h*.50,length:w*.71,width:tall?322:247,
    from:tall?-.9:-.29,to:tall?.9:.29,source:20,dust:390,
    power:.93,p:s.at(0,90,"sine")});
  s.circle(light.x,light.y,83,t.accent);
  s.circle(light.x+29,light.y-15,63,t.paper);
  s.rect(0,h*.5-52,.131*w,105,"#172d35");
};

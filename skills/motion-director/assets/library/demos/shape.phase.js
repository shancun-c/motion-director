globalThis.drawFrame = s => {
  const {w,h,theme:t}=s;
  s.use("shape.phase",{p:s.frame/90,x:w/2,y:h/2,radius:319,spread:.47,
    amplitude:.24,lobes:5,twist:1.46,layers:37,width:(i,v)=>2+v*3.3,
    color:i=>i%5?t.second:t.accent});
};

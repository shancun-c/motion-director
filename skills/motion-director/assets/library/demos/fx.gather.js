globalThis.drawFrame = s => {
  const {w,h,theme:t}=s;
  const targets=[];
  for(let i=0;i<720;i++){
    const a=MD.TAU*i/720;
    const r=313+68*Math.cos(5*a)+34*Math.sin(i*MD.TAU*29/720);
    targets.push([w/2+r*Math.cos(a),h/2+r*Math.sin(a)]);
  }
  s.use("fx.gather",{targets,x:w/2,y:h/2,radius:920,turns:.55,stagger:.45,
    p:s.at(0,83),shutter:.005,size:i=>3+MD.noise(i,1)*4,
    color:i=>i%17===0?t.ink:i%4?t.second:t.accent});
};

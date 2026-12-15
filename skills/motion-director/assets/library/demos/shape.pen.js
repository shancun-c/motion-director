globalThis.drawFrame = s => {
  const {w,h,theme:t,c}=s;
  const path=Array.from({length:265},(_,i)=>{
    const a=i*MD.TAU/264;
    return [w/2+390*Math.sin(a*3),h/2+362*Math.sin(2*a+.54)];
  });
  s.use("shape.pen",{points:path,p:1,width:5,color:t.rule});
  s.use("shape.pen",{points:path,p:s.at(0,90,"sine"),width:28,color:t.ink,trail:.56,
    nib:({x,y,angle})=>{
      c.translate(x,y);c.rotate(angle);
      s.circle(0,0,41,t.accent);
      s.line(12,0,-7,-13,t.paper,6);s.line(12,0,-7,13,t.paper,6);
    }});
};

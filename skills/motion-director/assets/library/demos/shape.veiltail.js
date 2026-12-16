globalThis.drawFrame=s=>{
  const {w,h,tall}=s;
  const u=s.at(0,90,"sine"),t=s.frame;
  const x=tall?(.52+.16*Math.sin((u-.5)*3)):(.46-.34*u);
  const y=tall?.48-.35*u:.52-.16*Math.cos(4*u);
  s.use("shape.veiltail",{x:w*x,y:h*y,length:673,
    heading:tall?4.72+.41*Math.sin(3*u):3.28-.36*Math.sin(3*u),
    phase:t/56,bend:.47-.97*u,stroke:.64});
  s.use("fx.fiber",{opacity:.17,p:1});
};

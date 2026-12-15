globalThis.drawFrame = s => {
  const {w,h,tall,theme:t}=s;
  const items=["Orbit","Horizon","Velvet","Amber",s.plan.title,"Studio","Field","Echo"];
  const span=Math.min(w*.84,1102);
  s.use("ui.picker",{items,p:s.at(9,59,"glide"),from:1,to:4,x:w/2-span/2,y:h/2,w:span,
    visible:5,row:tall?239:199});
};

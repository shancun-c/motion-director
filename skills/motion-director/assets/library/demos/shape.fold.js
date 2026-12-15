globalThis.drawFrame = s => {
  const {w,h,theme:t,c}=s;
  const n=8;
  for(let i=0;i<n;i++){
    s.use("shape.fold",{p:s.at(3+6*i,32,"settle"),x:w/2,y:h/2,length:405,width:131,
      angle:i*MD.TAU/n+s.time*.16,colors:i%2?["#dc5d32","#ad3827"]:["#e88c46","#c3572c"],
      lift:.39,shadow:.25});
  }
  s.circle(w/2,h/2,81,t.ink);
  s.circle(w/2,h/2,69,"#e5a32a");
  s.use("fx.fiber",{p:1,opacity:.195,scale:1.55});
};

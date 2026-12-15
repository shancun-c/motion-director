globalThis.drawFrame = s => {
  const {w,h,tall,theme:t}=s;
  const u=s.at(0,72,"sine");
  const span=w*(.86-.39*u);
  const x=w/2,y=h/2;
  s.circle(x,y-239,15,t.accent);
  s.use("type.track",{text:s.plan.title,x,y:y+73,align:"center",from:.65,tracking:.075,
    maxWidth:w*.83,font:t.display,size:tall?160:227,weight:500,frames:70,id:"title"});
  s.line(x-span/2,y+192,x+span/2,y+192,t.accent,3);
};

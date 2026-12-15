globalThis.drawFrame = s => {
  const {w,h,tall,theme:t,c}=s;
  s.circle(w/2,h/2,389,"#d3522d");
  s.circle(w/2,h/2,232,t.paper);
  s.circle(w/2,h/2,124,t.second);
  const x=w*(.12+.76*s.at(5,64,"sine"));
  s.use("fx.fiber",{p:1,x:0,w:x,scale:3.72,opacity:.64,blend:"multiply",seed:321});
  s.use("fx.fiber",{p:1,x:0,w:x,scale:1.63,opacity:.28,seed:512});
  s.line(x,0,x,h,t.ink,4);
  s.circle(x,h/2,18,t.ink);
};

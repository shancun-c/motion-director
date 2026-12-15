globalThis.drawFrame = s => {
  const {w,h,tall,theme:t}=s;
  const bar={x:w*.105,y:h*.392,w:w*.79,h:h*.216,columns:20,gap:tall?5:8};
  const grid={x:w/2-394,y:h/2-394,w:788,h:788,columns:10,gap:11};
  const count=100;
  s.use("chart.units",{count,from:bar,to:grid,p:s.at(3,69,"glide"),stagger:.24,
    paint:i=>({color:i<50?t.second:i<80?t.accent:"#d7b670",radius:3})});
};

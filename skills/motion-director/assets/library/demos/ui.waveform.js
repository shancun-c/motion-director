globalThis.drawFrame = s => {
  const {w,h,tall,theme:t}=s;
  const peaks=s.peaks.length?s.peaks:Array.from({length:90},(_,i)=>Math.exp(-(i%15)/4));
  const x=w*.113,y=h*.536,span=w-2*x;
  const cursor=s.at(0,90);
  s.fill(t.ink);
  s.use("ui.waveform",{x,y,w:span,h:tall?680:608,peaks,p:1,cursor,played:"#ff6e32",
    color:"#70797c",gap:.30,floor:13});
  const line=x+cursor*span;
  s.line(line,y-356,line,y+356,t.paper,5);
  s.circle(line,y-355,16,t.paper);
  s.text(s.plan.title,x,y-416,{size:66,color:t.paper,weight:500,maxWidth:w*.43});
  s.text(s.time.toFixed(2)+" s",w-x,y-416,{align:"right",font:t.mono,size:55,color:t.paper});
};

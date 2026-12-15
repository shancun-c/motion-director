globalThis.drawFrame = s => {
  const {w,h,theme:t}=s;
  const peaks=s.peaks.length?s.peaks:Array.from({length:90},(_,i)=>Math.exp(-(i%15)/4));
  const x=w*.129,y=h/2,span=w-2*x;
  const from=[.018,.979],to=[.179,.823],p=s.at(14,48,"glide");
  const [a,b]=from.map((v,i)=>MD.mix(v,to[i],p));
  s.use("ui.waveform",{p:1,x,y,w:span,h:462,peaks,
    color:i=>i/peaks.length<a||i/peaks.length>b?t.rule:t.ink,floor:22});
  const edges=s.use("ui.trim",{p,x,y:y-306,w:span,h:612,from,to,line:6,handle:45,tint:.076});
  for(const [i,edge] of [edges.left,edges.right].entries())
    s.text((3*[a,b][i]).toFixed(2),edge,y+395,{font:t.mono,weight:600,size:56,
      align:"center",color:t.ink,id:"time-"+i});
};

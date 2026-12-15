globalThis.drawFrame = s => {
  const {w,h,theme:t}=s;
  const peaks=s.peaks.length?s.peaks:Array.from({length:90},(_,i)=>Math.exp(-(i%15)/4));
  const ceiling=Math.max(.01,...peaks);
  const energy=s.use("audio.pulse",{peaks,ceiling,floor:0,release:14});
  for(let k=9;k>=0;k--){
    const power=s.use("audio.pulse",{peaks,ceiling,floor:0,release:13,frame:s.frame-k*2});
    const r=145+k*27+78*power;
    const c=s.c;
    c.strokeStyle=k%2?t.second:t.ink;
    c.lineWidth=3+7*power;c.beginPath();c.arc(w/2,h/2,r,0,MD.TAU);c.stroke();
  }
  s.circle(w/2,h/2,98+92*energy,t.accent);
};

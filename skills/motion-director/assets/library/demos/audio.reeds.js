globalThis.drawFrame = s => {
  const {w,h,tall,c}=s;
  const peaks=s.peaks.length?s.peaks:Array.from({length:90},(_,i)=>Math.exp(-(i%15)/4));
  const ceiling=Math.max(.01,...peaks);
  const values=peaks.map(v=>Math.sqrt(v/ceiling));
  s.fill("#151619");
  c.translate(w/2,h/2);
  if(tall)c.rotate(-Math.PI/2);
  const energy=s.use("audio.pulse",{peaks,ceiling,floor:0,release:9});
  s.use("audio.reeds",{x:-735,y:0,w:1470,h:332,peaks:values,color:"#fa6526",
    open:s.at(0,26,"glide")-s.at(67,23,"glide"),energy});
};

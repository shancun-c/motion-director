globalThis.drawFrame=s=>{
  const travel=s.at(0,90,"sine");
  const peaks=s.peaks.length?s.peaks:Array.from({length:90},(_,n)=>.78*Math.exp(-(n%15)/5));
  const energy=s.use("audio.pulse",{peaks,release:13,attack:3});
  s.use("fx.filaments",{phase:-.21+.68*travel,roll:(s.tall?1.14:-.45)+.46*travel,
    scale:1.08+.22*Math.sin(Math.PI*travel),focus:.27+.51*travel,aperture:.043,
    pulse:-.7+1.4*travel,energy,layers:144,skew:.18});
};

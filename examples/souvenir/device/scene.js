/* The pickup starts on the last frame of the edit interface in TIMBRE 01.
   The display runs on the original product clock and stays in its saved state. */
globalThis.drawFrame=s=>{
  const q=s.at(0,43,"glide"), tilt=s.at(0,56,"sine");
  const {mix}=MD;
  const target=(s.tall?167:135)-4*tilt;
  const viewHeight=Math.exp(mix(Math.log(recorderView(s).viewHeight),Math.log(target),q));
  const product=Object.assign(Object.create(s),{frame:655,time:655/s.fps});
  recorder(product,{
    aim:[0,mix(-4,0,q),mix(8.32,1,q)],offset:[0,0],
    pose:[q*(.41-.21*tilt),q*(-.22+.11*tilt),q*(-.28+.145*tilt)],
    viewHeight,light:mix(-.25,.45,tilt),aperture:mix(.05,.19,q)
  },s.plan.take);
};

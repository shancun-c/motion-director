/* The axis of the red control substitutes for the red enamel of the postmark. */
globalThis.drawFrame=s=>{
  const t=s.at(0,45,"sine"),k=s.at(0,45,"glide");
  const {mix}=MD;
  recorder(s,{
    pose:[mix(.44,.015,t),mix(-.47,-.015,t),mix(-.20,-.04,t)],
    aim:[-13.9,-29,9.65],offset:[mix(-.147,-.067,k),mix(.038,.012,k)],
    viewHeight:mix(53,44.8,t),lens:mix(2.43,2.68,t),
    light:mix(-.43,.27,t),aperture:mix(.63,.23,t),
    push:s.at(38,7,"gather")
  },[]);
};

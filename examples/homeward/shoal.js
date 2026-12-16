/* Flecks of gold take the form of minnows and pass beyond the rim of the moon.
   Each leader swims the same course as its followers at a different offset. */
(() => {
  "use strict";
  const {noise,mix,clamp,TAU}=MD;
  const {cos,sin,PI}=Math;
  function minnow(c,n,a,phase,l,depth) {
    const beat=.35*Math.sin(phase);
    c.save();c.translate(...n);c.rotate(a);c.scale(l,l);
    c.globalAlpha*=.56+.44*depth;
    const g=c.createLinearGradient(-.07,-.09,-.31,.053);
    g.addColorStop(0,"#b58129");g.addColorStop(.46,"#fff5b5");g.addColorStop(1,"#e5b059");
    c.fillStyle=g;
    const swim=(u,m)=>[-u,Math.sin(5.1*u-phase)*u*u*.108+m];
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-.069,-.11,-.409,-.069,...swim(.79,-.016));
    c.quadraticCurveTo(...swim(.90,-.049),...swim(1,-.149+.08*beat));
    c.lineTo(...swim(.948,0));
    c.lineTo(...swim(1,.149+.08*beat));
    c.quadraticCurveTo(...swim(.92,.065),...swim(.79,.016));
    c.bezierCurveTo(-.38,.063,-.056,.122,0,0);
    c.fill();
    for(const j of [-1,1]){
      c.beginPath();
      c.moveTo(-.21,j*.043);
      c.quadraticCurveTo(-.39,j*(.14+j*beat*.07),-.47,j*.11);
      c.lineTo(-.36,j*.04);c.fill();
    }
    if(l>74){
      c.fillStyle="#153135";
      c.beginPath();c.arc(-.093,-.015,.012,0,TAU);c.fill();
    }
    c.restore();
  }
  globalThis.shoal=(s,{x,y,radius})=>{
    const {c,w,h,tall,frame:f}=s;
    if(f<85||f>=281)return;
    s.scope(()=>{
      if(radius>0) {
        c.beginPath();c.rect(0,0,w,h);c.moveTo(w/2+1080*(x+radius),h/2+1080*y);
        c.arc(w/2+1080*x,h/2+1080*y,1080*radius,0,TAU);
        c.clip("evenodd");
      }
      c.translate(w/2,h/2);
      if(tall)c.rotate(-PI*.5);
      // Advance along the lit arc, first over the drop, then around its far side.
      for(let i=0;i<37;i++){
        const u=noise(i,46),z=noise(i,37),seed=noise(i,29);
        const delay=15*(u-.5)+i*1.37;
        const t=(f-102-delay)/109;
        if(t<0||t>1)continue;
        const arc=d=>{
          const b=PI*(1.419-d*1.82);
          const r=418+188*(seed-.52)+39*cos(d*9.3+i*.43);
          return [cos(b)*r*1.46+(d-.5)*2021,sin(b)*r-47+40*sin(7*d+1.75)];
        };
        const n=arc(t);
        if(Math.abs(n[0])>1120||Math.abs(n[1])>719)continue;
        const m=arc(t+.001);
        const a=Math.atan2(m[1]-n[1],m[0]-n[0]);
        minnow(c,n,a,i+f*(.29+.1*z),46+z*z*83,z);
      }
    });
  };
})();

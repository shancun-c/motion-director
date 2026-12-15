/* A single moving sail and a still setting sun go through the same mirror. */
globalThis.drawFrame = s => {
  const {w,h,c,tall}=s;
  const line=h*.57,p=s.at(0,90),sun=w*(tall?.65:.69),r=tall?233:208;
  const sky=c.createLinearGradient(0,0,0,line);
  sky.addColorStop(0,"#668783");sky.addColorStop(.76,"#ffc487");sky.addColorStop(1,"#fa8258");
  s.fill(sky);
  s.circle(sun,line-r*.55,r,"#fff3be");
  for(let i=0;i<2;i++){
    c.beginPath();c.moveTo(-1,line);
    for(let x=-1;x<=w+6;x+=6){
      const u=x*.006-.12*p-i;
      const y=(15+21*Math.cos(u)+12*Math.sin(u*2.7)+9*Math.sin(u*4.87)+37*(1-i));
      c.lineTo(x,line-y);
    }
    c.lineTo(w,line);c.fillStyle=i?"#4e414b":"#a05545";c.fill();
  }
  c.save();
  c.translate(w*(tall?.25+.49*p:.19+.54*p),line-5+2*Math.cos(4*p*MD.TAU));
  c.scale(tall?1.17:1,tall?1.17:1);
  c.rotate(Math.sin(p*MD.TAU)*.028);
  const mast="#102b35";
  s.line(0,0,0,-332,mast,7);
  c.fillStyle="#da301f";
  c.beginPath();c.moveTo(-7,-320);c.lineTo(-7,-58);
  c.lineTo(-164,-65);c.quadraticCurveTo(-129,-131,-7,-320);c.fill();
  s.line(-146,-58,-140,-34,mast,3);
  s.line(2,-274,149,-33,mast,2);
  c.fillStyle="#ed6b24";
  c.beginPath();c.moveTo(9,-269);c.quadraticCurveTo(87,-160,128,-50);c.lineTo(9,-38);c.fill();
  c.save();c.clip();
  s.line(3,-148,129,-107,"#fff1d4",13);
  s.line(3,-166,129,-125,"#fff1d4",5);
  c.restore();
  c.fillStyle=mast;
  c.beginPath();c.moveTo(-162,-33);c.lineTo(162,-33);
  c.lineTo(110,7);c.lineTo(-129,7);c.fill();
  s.line(-162,-33,162,-33,"#ffd897",6);
  for(let n=0;n<4;n++)s.circle(21+n*20,-16,4,"#ffc781");
  c.restore();
  s.use("fx.water",{line,span:line*.93,amplitude:26,cycles:2.4,period:45,
    tint:"#0b3945",opacity:.75});
  s.rect(0,line-3,w,4,"#f9d083");
  s.use("fx.fiber",{p:1,seed:2,opacity:.115});
};

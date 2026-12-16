/* Homeward · one overhead view, with the paper itself taking the role of the water. */
(() => {
  "use strict";
  const {cos,sin,PI,atan2}=Math;
  const {TAU,mix,noise,clamp}=MD;

  function pair(s,isRed,moon){
    const {tall,w,h,frame:f}=s;
    const approach=s.at(217,118,"sine");
    const emerge=s.at(204,117,"sine");
    const relax=s.at(309,111,"sine");
    const i=isRed?0:1;
    const angle=(tall?-2.941:-1.37)+.0111*(f-420)-1.16*(1-s.at(199,191,"sine"))+i*PI;
    const rx=mix(185,tall?425:605,emerge),ry=mix(185,tall?631:423,emerge);
    const orbit=t=>[rx*cos(t),ry*sin(t)];
    const [x,y]=orbit(angle);
    const distance=isRed?(1-approach)*1177:0;
    const z=mix(333,tall?547:539,emerge)+(isRed?167*(1-approach):71*(1-approach));
    const heading=atan2(ry*cos(angle),-rx*sin(angle))-.053;
    const spin=heading+(isRed?.788*(1-approach):-.19*(1-approach));
    const streak=isRed?.2:0;
    const easeTail=tall?.24*s.at(379,64,"sine"):.041*relax;
    s.scope(c=>{
      if(!isRed && moon.radius<1.11){
        c.beginPath();c.arc(w/2+1080*moon.x,h/2+1080*moon.y,1080*moon.radius,0,TAU);c.clip();
      }
      const ax=w/2+x+cos(angle)*distance,ay=h/2+y+sin(angle)*distance;
      s.use("shape.veiltail",{x:ax,y:ay,length:z,heading:spin,phase:f/74+streak,
        bend:-1.51+.66*emerge+easeTail+.14*s.at(444,36,"sine"),seed:isRed?3:15,
        color:isRed?"cinnabar":"ink",stroke:.6-.27*relax});
    });
  }
  function ripple(s,x,y){
    const {frame:f,c}=s;
    s.scope(()=>{
      c.translate(x,y);
      for(let i=0;i<15;i++){
        const u=s.at(28+2*i,59,"release"),radius=(510+12*i)*u;
        c.globalAlpha=(.62-.029*i)*sin(PI*u);
        c.lineWidth=i%6?1.27:3.9;c.strokeStyle=i%3?"#b5803c":"#224a49";
        c.beginPath();c.arc(0,0,51+radius,0,TAU);c.stroke();
      }
    });
  }
  function approach(s){
    const {tall,c,frame:f,w,h}=s;
    const retreat=s.at(47,103,"glide"),current=s.at(29,125,"sine");
    const x=tall?.036:-.238,y=tall?.235:.101;
    const move=(f-34)*(.0086+.002*retreat)+.576*s.at(87,84,"sine");
    const z=1194-522*retreat;
    const a=tall?1.907:2.754;
    const b=a+.31*retreat;
    const ax=x+cos(a)*move+.016*sin(f*.07),ay=y+sin(a)*move;
    return {x,y,ax,ay,z,b,retreat,current};
  }

  // The raised edge of the moon leaves fine, broken lines of gold on the paper.
  function rings(s,moon){
    const {w,h,c,tall,frame:f}=s;
    const round=s.at(226,126,"glide");
    const wet=s.at(212,76,"sine");
    s.scope(()=>{
      c.translate(w/2,h/2);
      if(moon.radius<1.1){
        c.beginPath();c.arc(0,0,moon.radius*1080-2,0,TAU);c.clip();
      }
      if(tall)c.rotate(PI/2);
      c.scale(1+.347*round,1);
      for(let i=0;i<53;i++){
        const r=311+14.47*i+7*cos(.328*i-.032*f)+26*(1-round);
        const a=1.133*i-.0034*f,wide=1+.054*sin(i*.36)*round;
        const fade=wet*(.82-.009*i)*clamp((moon.radius*1080-r)/56);
        if(!fade)continue;
        c.globalAlpha=fade*(.43+.18*cos(i*.48));
        c.lineWidth=i%9===0?2.55:1.07;
        c.strokeStyle=i%7===2?"#345851":"#b17e36";
        c.beginPath();
        c.ellipse(7*sin(i*.21),12*cos(i*.27),r*wide,r,.043*cos(i*.091),a,a+TAU*(i%8?.974:.71));
        c.stroke();
      }
      // Small scraps of foil turn in the same current as the returning fish.
      for(let i=0;i<301;i++){
        const a=TAU*noise(i,39)+f*.00276;
        const r=350+517*noise(i,411)+42*sin(a*4);
        const u=wet*clamp((moon.radius*1080-r)/190);
        if(!u)continue;
        const k=(.83+14.2*noise(i,46)**6)*u;
        c.save();
        c.translate(1.03*r*cos(a),r*sin(a));c.rotate(a+i);
        c.globalAlpha=u*(.64+.28*sin(a*21+i));c.fillStyle=i%4?"#c38a2f":"#ecb33d";
        c.beginPath();c.moveTo(-k,-k*.39);c.lineTo(-.48*k,-k*.59);
        c.lineTo(.79*k,-k*.41);c.lineTo(1.03*k,k*.11);c.lineTo(.16*k,.74*k);
        c.lineTo(-.92*k,k*.43);c.fill();c.restore();
      }
    });
  }

  globalThis.drawFrame=s=>{
    const {w,h,tall,frame:f}=s;
    const {x,y,ax,ay,z,b,retreat,current}=approach(s);
    const open=s.at(148,69,"glide");
    const flood=s.at(225,113,"glide");
    const moon={x:0,y:.055*(1-open),radius:-.024+.375*open+.86*flood};
    marble(s,{amount:.042+1.86*current,spin:s.at(33,78,"sine"),center:[x,y],
      size:1.05-.11*retreat,arc:tall?-1.1:-.19,pin:1-.85*retreat,
      rest:.81*(1-s.at(100,45,"sine")),shelter:[ax-.24*cos(b),ay-.24*sin(b)],
      moon:[moon.x,moon.y],radius:moon.radius,silk:1-.789*s.at(100,64,"sine")});
    if(f<208){
      ripple(s,w/2+1080*x,h/2+1080*y);
      s.use("shape.veiltail",{x:w/2+1080*ax,y:h/2+1080*ay,length:z,heading:b,phase:f/67+.34,
        bend:-.682+.76*retreat,stroke:.46,seed:3});
    }
    shoal(s,moon);
    if(f>=212)rings(s,moon);
    if(moon.radius>0)pair(s,false,moon);
    if(f>=220)pair(s,true,moon);
    if(f>=309)title(s);
    s.use("fx.fiber",{p:1,opacity:.117});
  };
})();

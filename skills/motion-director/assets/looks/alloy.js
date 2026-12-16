/* A precision dial in three sections. Angles, counterweight and spacing are frame-addressed. */
MD.look("alloy",s=>{
  const {w,h,tall,c,theme:t}=s;
  const {mix,TAU}=MD;
  const lock=s.at(0,59,"glide");
  const turn=s.at(33,49,"glide")+.045*s.at(80,40,"sine");
  const drift=s.at(0,120,"sine");
  const frame=s.at(0,32,"glide");
  const x=w*(tall?.50:mix(.51,.731,frame))+mix(0,14,drift);
  const y=h*(tall?mix(.506,.625,frame):.492);
  const radius=tall?377:364, tilt=mix(.51,.837,lock)+.026*drift;
  const gap=(1-lock)*(tall?160:123);
  const key=mix(.20,.60,drift);
  const paint=(p0,p1,stops)=>{
    const g=c.createLinearGradient(...p0,...p1);
    for(const [i,a] of stops.entries()){
      if(Array.isArray(a))g.addColorStop(...a);
      else g.addColorStop(i/(stops.length-1),a);
    }
    return g;
  };
  s.fill(paint([0,0],[w,h],["#fcfcfa","#e7e8e7","#c6c8c9"]));
  s.scope(()=>{
    c.translate(x,y+142+gap*.57);
    c.rotate(-.12);c.scale(1.46,tilt*.93);
    const g=c.createRadialGradient(22,-28,60,25,14,radius*1.22);
    g.addColorStop(0,"#2824207c");g.addColorStop(.55,"#25252354");g.addColorStop(1,"#484f5500");
    s.circle(25,0,radius*1.28,g);
  });
  s.scope(()=>{
    c.translate(x,y);
    c.rotate(-.15+.05*drift);
    const ellipse=(r,cy,fill)=>{
      c.beginPath();c.ellipse(0,cy,r,r*tilt,0,0,TAU);
      c.fillStyle=fill;c.fill();
    };
    const drum=(r,cy,d,edge,face)=>{
      c.fillStyle=edge;
      c.beginPath();
      c.ellipse(0,cy+d,r,r*tilt,0,0,Math.PI);
      c.ellipse(0,cy,r,r*tilt,0,Math.PI,TAU);c.closePath();c.fill();
      ellipse(r,cy,face);
    };
    const metal=paint([-radius,0],[radius,0],[
      [0,"#54585e"],[.055,"#b2b5b8"],[.16,"#656b71"],[.26,"#bbc0c5"],
      [key+.11,"#f9f9f7"],[.73,"#b9bdc3"],[.83,"#7b8087"],[.97,"#43474d"],[1,"#b1b6bc"]
    ]);
    const black=paint([-radius,0],[radius,0],["#141515","#414548","#1b1f21","#18191b","#060709"]);
    const rim=paint([-260,-220],[302,285],["#979da5","#faf9f6","#737980","#e9e8e5"]);
    drum(radius,y0(0),56,metal,rim);
    ellipse(radius-10,y0(0),"#6c7075");
    ellipse(radius-15,y0(0),black);
    drum(radius-38,y0(0)-15,15,black,"#18191a");
    drum(90,y0(1),gap+42,black,rim);
    drum(radius-32,y0(1),35,black,"#181a1d");
    drum(radius-36,y0(1)-13,10,t.accent,"#f67332");
    drum(radius-32,y0(1)+27,6,t.accent,"#fa692e");
    drum(radius-55,y0(1)-20,10,black,"#383a3c");
    drum(85,y0(2),gap+62,metal,"#262827");
    const cy=y0(2);
    const r=radius-25;
    drum(r,cy,74,metal,rim);
    for(let i=0;i<210;i++){
      const a=i*TAU/210+turn*1.64;
      if(Math.sin(a)<0) continue;
      const u=Math.cos(a)*r,v=cy+Math.sin(a)*r*tilt;
      const shade=Math.sin(a);
      s.line(u,v+5,u,v+69,"#10161b7d",2.05*shade);
      s.line(u+2*shade,v+5,u+2*shade,v+68,"#ffffff92",1.56*shade);
    }
    ellipse(r-4,cy-2,"#fff");
    ellipse(r-7,cy-3,paint([-r,-r*.3],[r,r*.38],["#aeafb0","#f0f0ee","#c4c9cf"]));
    c.translate(0,cy-4);c.scale(1,tilt);
    const theta=-3.52+1.98*turn;
    const highlight=c.createConicGradient(.38+key,0,0);
    ["#a9aeb1","#dddfe0","#fafaf8","#b9bdc1","#92999e","#e7e7e8","#a9aeb1"]
      .forEach((v,i)=>highlight.addColorStop(i/6,v));
    s.circle(0,0,r-11,highlight);
    for(let i=17;i<r-12;i+=2.8) {
      c.strokeStyle=i%2>.7?"#7c84901f":"#ffffff35";c.lineWidth=1.2;
      c.beginPath();c.arc(0,0,i,0,TAU);c.stroke();
    }
    for(let i=0;i<84;i++){
      const a=i*TAU/84+theta;
      const inner=r-(i%7===0?60:45),outer=r-31;
      s.line(Math.cos(a)*inner,Math.sin(a)*inner,Math.cos(a)*outer,Math.sin(a)*outer,
             i%7===0?"#44494c":"#555c62a0",i%7===0?4:2.8);
    }
    s.circle(0,0,r-83,"#666d74");
    s.circle(0,0,r-80,paint([-r,-r],[r,r],["#fefef9","#cfd1d2","#a6a9ad"]));
    s.circle(0,0,r-85,"#f8f8f6");
    s.circle(0,0,r-87,paint([-r,0],[r,r],["#f9faf7","#bdc0c3"]));
    c.rotate(theta);
    s.rect(r-165,-10,60,20,"#ac3511",10);
    s.rect(r-165,-7,60,16,t.accent,8);

    function y0(layer){return -(layer-1)*gap+47-layer*54;}
  });
  const tx=tall?87:139;
  const opts={...s.lettering("display",{font:t.sans,weight:600,tracking:-.064}),size:tall?206:219,maxWidth:tall?885:w*.426};
  const title=s.titleLines(s.plan.title,opts);
  const px=Math.min(title.size,title.lines.length>1? (tall?156:167):opts.size);
  const baseline=(tall?397:586)-(title.lines.length-1)*px*.39;
  s.scope(()=>{
    c.globalAlpha*=s.at(2,16,"glide");
    const yy=baseline-px*.78-61;
    c.translate(tx+6,yy);
    c.rotate(-1.36*(1-lock));
    s.rect(0,-7,86,14,t.accent,7);
  });
  title.lines.forEach((line,i)=>s.use("type.mask",{...opts,id:"name-"+i,x:tx-8,
    y:baseline+i*px*1.03,text:line,size:px,start:22+i*5,frames:35}));
  if(s.plan.subtitle)s.use("type.mask",{x:tx,y:baseline+(title.lines.length-1)*px*1.03+94,
    id:"subtitle",text:s.plan.subtitle,size:47,...s.lettering("sans",{tracking:-.018,weight:400}),maxWidth:opts.maxWidth,
    color:t.muted,start:53,frames:28});
});

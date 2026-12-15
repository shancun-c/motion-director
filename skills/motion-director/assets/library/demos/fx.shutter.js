globalThis.drawFrame=s=>{
  const {w,h,c}=s;
  s.fill("#142f32");
  c.translate(w/2,h/2);
  s.circle(0,0,448,"#cedcc6");
  s.circle(0,0,415,"#142f32");
  for(let i=0;i<80;i++){
    c.rotate(MD.TAU/80);
    s.line(421,0,i%5?430:442,0,"#142f32",i%5?2:5);
  }
  const rotor=layer=>{
    const q=layer.c;
    q.rotate(-1.35+MD.TAU*2.5*layer.at(0,90,"glide"));
    for(let i=0;i<8;i++){
      q.rotate(MD.TAU/8);
      const color=i%2?"#ff6424":"#fdf4d4";
      q.beginPath();
      q.arc(0,0,386,0,.36);
      q.arc(0,0,68,.7,.28,true);
      q.closePath();q.fillStyle=color;q.fill();
    }
  };
  for(const half of [0,1]) s.scope(()=>{
    c.beginPath();c.rect(half?0:-402,-402,402,804);c.clip();
    s.use("fx.shutter",{samples:15,exposure:half?.94:0,content:rotor});
  });
  s.line(0,-410,0,410,"#cedcc6",2.5);
  s.circle(0,0,76,"#ff6424");
  s.circle(0,0,27,"#142f32");
};

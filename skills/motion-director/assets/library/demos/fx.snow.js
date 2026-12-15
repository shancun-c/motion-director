/* A warm street lamp with snow on either side of the glass. */
globalThis.drawFrame = s => {
  const {w,h,c,tall}=s;
  const x=w*(tall?.48:.385),y=h*(tall?.45:.356);
  const gradient=c.createLinearGradient(0,0,0,h);
  gradient.addColorStop(0,"#10182c");gradient.addColorStop(1,"#20637a");
  s.fill(gradient);
  const light=c.createRadialGradient(x,y,29,x,y,tall?627:528);
  light.addColorStop(0,"#ffc756");light.addColorStop(.2,"#ca642b70");
  light.addColorStop(1,"#f0a76200");
  s.fill(light);
  const shade="#081020",glass="#fff5cb";
  s.use("fx.snow",{count:780,wind:-104,fall:155,gust:71,radius:2,opacity:.62,seed:77});
  s.rect(x-14,y+156,28,h,shade);
  s.rect(x-17,y+142,8,h,"#f79641");
  s.rect(x-97,y+124,194,29,shade);
  s.rect(x-60,y+150,120,17,shade);
  s.rect(x-36,y+167,72,42,shade,10);
  const poly=(points,color)=>{
    c.beginPath();points.forEach(([u,v])=>c.lineTo(x+u,y+v));c.fillStyle=color;c.fill();
  };
  poly([[-129,-112],[129,-112],[91,129],[-91,129]],shade);
  poly([[-106,-93],[106,-93],[74,111],[-74,111]],"#ffb13b");
  poly([[-77,-93],[54,-93],[37,111],[-51,111]],glass);
  s.line(x+53,y-96,x+36,y+115,shade,14);
  s.circle(x,y-220,24,shade);
  poly([[-145,-110],[0,-219],[145,-110]],shade);
  poly([[-146,-110],[0,-222],[43,-189],[-45,-110]],"#d2e5e9");
  s.rect(x-158,y-119,316,24,shade,9);
  s.rect(x-160,y-135,197,17,"#d2e5e9",8);
  s.use("fx.snow",{count:233,wind:-315,fall:326,gust:134,radius:4.6,seed:139,exposure:.72});
  s.use("fx.fiber",{p:1,opacity:.08});
};

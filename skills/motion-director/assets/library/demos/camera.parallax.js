globalThis.drawFrame = s => {
  const {w,h,c,theme:t}=s;
  s.fill("#f4bd7d");
  s.circle(w*.655,h*.358,175,"#fff4bd");
  const hills=(level,amplitude,frequency,paint,offset)=>()=>{
    c.beginPath();c.moveTo(-w,h*1.42);
    for(let x=-w;x<=w*2.1;x+=10){
      const a=x*frequency*.001+offset;
      const y=level*h+amplitude*(Math.cos(a)+.43*Math.sin(a*1.79)+.18*Math.cos(a*3.24));
      c.lineTo(x,y);
    }
    c.lineTo(w*2.1,h*1.42);c.closePath();c.fillStyle=paint;c.fill();
  };
  s.use("camera.parallax",{travel:[590,26],push:.07,p:s.at(0,90,"sine"),
    layers:[
      {z:6,content:hills(.51,106,5,"#dd7a45",1.6)},
      {z:3,content:hills(.61,138,4,"#aa5034",4)},
      {z:1.5,content:hills(.73,108,7,"#76372e",3)},
      {z:.74,content:hills(.85,94,9,"#331e2f",1.6)}
    ]});
};

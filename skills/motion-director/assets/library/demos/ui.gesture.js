/* An invented waterfront. Map, contacts and station label share one transform. */
globalThis.drawFrame = s => {
  const {w,h,tall,theme:t,c}=s;
  const center=[w/2,h/2], teal="#0a5b63", coral="#e75327";
  const point=(x,y)=>[x+center[0],y+center[1]];
  const tap=s.at(7,10,"release"), letGo=s.at(59,10,"smooth");
  const p=s.at(17,46,"glide");
  const dx=tall?269:421, dy=tall?422:225;
  const origin=point(-72,64), reach=point(tall?140:188,tall?28:117);
  const map=s.use("ui.gesture",{
    from:[point(-195,200),point(195,95)],
    to:[[reach[0]-dx,reach[1]+dy],[reach[0]+dx,reach[1]-dy]],
    p,radius:71,fill:"rgba(30,43,51,.46)",pressure:tap-letGo,release:s.at(61,23),accent:teal,
    content:()=>{
      s.fill("#f5f1e6");
      c.translate(...origin);
      c.rotate(.25);
      for(let a=-13;a<14;a++) for(let b=-13;b<14;b++) {
        const x=a*119-59, y=b*85-42;
        const park=(a===1 || a===2) && (b===0 || b===1) || MD.noise(37*a+b)>.93;
        s.rect(x+6,y+5,104,73,park?"#b8d1a8":"#e2decf",7);
        if (!park && b%3) s.line(x+32,y+5,x+32,y+78,"#f5f1e6",6);
      }
      c.lineJoin="round";
      c.beginPath();c.moveTo(-396,-1490);
      c.bezierCurveTo(430,-792,-577,-139,-303,313);
      c.bezierCurveTo(-124,591,436,405,579,1520);
      c.lineWidth=176;c.strokeStyle="#9ccbd2";c.stroke();
      c.beginPath();c.moveTo(-1450,-131);c.lineTo(-132,-131);
      c.quadraticCurveTo(-111,-131,-111,-106);c.lineTo(-111,-19);
      c.quadraticCurveTo(-111,0,-84,0);c.lineTo(254,0);
      c.quadraticCurveTo(270,0,282,12);c.lineTo(1410,1140);
      c.lineWidth=32;c.strokeStyle="#fffef7";c.stroke();
      c.lineWidth=15;c.strokeStyle=teal;c.stroke();
      for(const [x,y] of [[-605,-131],[-250,-131],[-111,-58],[0,0],[201,0],[390,120],[636,366]]) {
        s.circle(x,y,17,teal);s.circle(x,y,10,"#fff");
      }
    }
  });
  const [x,y]=map.transform(origin), r=23+5*tap;
  s.circle(x,y,r+6,"#fff");
  s.circle(x,y,r,coral);
  s.circle(x,y,9,"#fff");
  const title={id:"route",align:"center",weight:600,size:64,maxWidth:500,color:"#fff"};
  const span=s.measure(s.plan.title,title).width+75;
  s.rect(x-span/2,y-185,span,104,t.ink,36);
  s.text(s.plan.title,x,y-112,title);
  c.fillStyle=t.ink;
  c.beginPath();c.moveTo(x-15,y-84);c.lineTo(x+15,y-84);c.lineTo(x,y-64);c.fill();
};

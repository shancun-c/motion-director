globalThis.drawFrame = s => {
  const {w,h,tall,theme:t}=s;
  const values=[39,57,51,68,74,null,61,78,68,87,95];
  const x=w*.148, y=h*.27, width=w*.716, height=h*.50;
  s.text(s.plan.title,x,h*.167,{size:tall?94:80,font:t.display,weight:700,maxWidth:w*.48});
  s.text("DEMO",x+width,h*.16,{size:39,font:t.mono,color:t.muted,align:"right"});
  for(const n of [0,25,50,75,100]){
    const yy=y+height*(1-n/100);
    s.line(x,yy,x+width,yy,t.rule,2.6);
    s.text(n,x-30,yy+14,{size:39,font:t.mono,color:t.muted,align:"right"});
  }
  const points=s.use("chart.trace",{x,y,w:width,h:height,values,width:12,dot:14,
    p:s.at(4,66,"sine"),color:t.second,domain:[0,100]});
  const [nx,ny]=points.at(-1);
  if(s.frame>=69) s.circle(nx,ny,22,t.accent);
  s.use("type.mask",{text:"95",size:54,weight:700,font:t.mono,
    align:"right",x:nx+25,y:ny-42,start:69,frames:16,color:t.accent});
  s.text("01",x,h*.852,{size:43,font:t.mono,align:"center"});
  s.text("11",x+width,h*.852,{size:43,font:t.mono,align:"center"});
};

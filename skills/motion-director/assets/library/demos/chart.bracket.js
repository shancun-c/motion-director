globalThis.drawFrame = s => {
  const {w,h,theme:t}=s;
  const x=w*.105, length=w*.79, y=h*.645;
  const a=x+.51*length, b=x+.89*length;
  s.rect(x,y-77,a-x,104,t.ink);
  s.rect(x,y+60,b-x,104,t.second);
  s.line(a,y-87,a,y-207,t.rule,3);
  s.line(b,y+50,b,y-207,t.rule,3);
  s.use("chart.bracket",{x1:a,y1:y-207,x2:b,y2:y-207,
    p:s.at(6,56),width:7,depth:33,color:t.accent,
    label:(mid,Y)=>s.text("+38",mid,Y-56,{font:t.display,size:127,weight:700,align:"center",color:t.accent})});
  s.text("51",a-20,y-5,{id:"base",size:58,weight:600,font:t.mono,align:"right",color:t.paper});
  s.text("89",b-20,y+133,{id:"after",size:58,weight:600,font:t.mono,align:"right",color:t.paper});
  s.text("DEMO",x,y-311,{id:"source",size:39,font:t.mono,color:t.muted});
};

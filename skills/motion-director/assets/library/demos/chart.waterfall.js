globalThis.drawFrame = s => {
  const {w,h,tall,theme:t}=s;
  const x=w*.096, top=h*.163;
  s.text(s.plan.title,x,top,{font:t.display,size:84,maxWidth:w*.59,weight:700});
  s.text("DEMO",w-x,top,{align:"right",font:t.mono,size:39,color:t.muted});
  const values=[50,20,-30,40];
  s.use("chart.waterfall",{x,y:h*.32,w:w-2*x,h:h*.5,values,p:s.at(0,65),
    domain:[0,85],up:t.accent,down:t.second,
    label:({i,b,x,y,delta,color})=>{
      const isTotal=i===values.length;
      const text=i===0||isTotal ? String(b) : (delta>0?"+":"−")+Math.abs(delta);
      const yy=i===2?y+(tall?90:76):y-32;
      s.text(text,x,yy,{id:"bar-"+i,font:t.mono,align:"center",size:tall?55:65,
        weight:700,color,maxWidth:w*.147});
    }});
};

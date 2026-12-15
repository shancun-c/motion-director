globalThis.drawFrame = s => {
  const {w,h,theme:t}=s;
  const zh=/[\u3400-\u9fff]/.test(s.plan.title);
  const x=w*.085, y=h*.265, span=w*.705, height=h*.435;
  const values=[
    {open:96,high:104,low:94,close:102},
    {open:102,high:107,low:100,close:102},
    {open:102,high:105,low:93,close:97},
    {open:97,high:101,low:95,close:99}
  ];
  // One simulated observation per frame. The high and low arrive on separate beats.
  const turns=[[9,99],[20,106],[34,94],[47,108],[60,97],[71,103]];
  const start=turns[0][0], frames=turns.at(-1)[0]-start+1;
  const current=Array.from({length:frames},(_,i)=>{
    const f=i+start, k=turns.findIndex(([n])=>n>=f);
    if (!k) return turns[0][1];
    const [a,u]=turns[k-1], [b,v]=turns[k];
    return Math.round(MD.mix(u,v,(f-a)/(b-a))*10)/10;
  });
  s.text(zh?"教学模拟":"SIMULATION",x,h*.117,
    {id:"sim",size:33,weight:600,color:t.muted,font:t.mono,tracking:.08});
  s.text(s.plan.title,x,h*.203,
    {id:"title",size:76,weight:700,maxWidth:w*.83});
  const bar=s.use("chart.candles",{x,y,w:span,h:height,domain:[92,110],
    values,current,p:s.at(start,frames),body:.55,wick:7,guide:t.rule}).at(-1);
  s.text(bar.close.toFixed(1),w*.924,bar.closeY+14,
    {id:"quote",size:43,weight:700,font:t.mono,align:"right",color:bar.color,maxWidth:w*.12});
  s.circle(bar.right,bar.closeY,10,bar.color);
  const finish=s.at(turns.at(-1)[0],16,"release");
  if (finish>0 && finish<1) s.scope(c=>{
    c.globalAlpha=1-finish;
    c.strokeStyle=t.accent; c.lineWidth=5; c.beginPath();
    c.arc(bar.right,bar.closeY,10+finish*50,0,MD.TAU); c.stroke();
  });
  const done=bar.seen===current.length;
  const labels=zh?["开","高","低",done?"收":"现"]:["OPEN","HIGH","LOW",done?"CLOSE":"LAST"];
  [bar.open,bar.high,bar.low,bar.close].forEach((v,i)=>{
    const pos=x+(i+.5)*w*.2075;
    s.text(labels[i],pos,h*.807,{size:32,align:"center",font:t.mono,color:t.muted});
    s.text(v.toFixed(1),pos,h*.887,{size:64,weight:600,align:"center",font:t.mono,
      color:i===3?bar.color:t.ink,maxWidth:w*.175});
  });
};

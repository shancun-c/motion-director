// Original pedagogical sequence, not market data. A and B are hypothetical observations
// of the same commodity, grade, location, currency and futures contract.
globalThis.drawFrame = s => {
  const {w,h,c,tall} = s;
  const {scenario,accent,motionCurve} = s.plan.props;
  const positive = scenario === "backwardation";
  const spot = 1000, futureA = positive ? 950 : 1050, futureB = positive ? 980 : 1020;
  const a = spot-futureA, b=spot-futureB;
  const signed = n => (n<0?"−":"+")+Math.abs(n);
  const ink="#F5F3E8", muted="#A7B9C8", gold="#F5D297", panel="#152B38", line="#36505F";
  const margin=w*.075, content=w-2*margin;
  const label=(value,x,y,size,color=ink,maxWidth=content,align="left") =>
    s.text(String(value),x,y,{id:value,size,color,maxWidth,align});
  const box=(x,y,ww,hh,color=panel)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,ww,hh,18);c.fill();};
  const rule=(x,y,ww,color=line)=>{c.fillStyle=color;c.fillRect(x,y,ww,3);};
  const progress=(name)=>s.keyframes(name,[{frame:0,value:0},{frame:18,value:.65,curve:motionCurve},{frame:32,value:1,curve:motionCurve}]);
  s.fill("#0B1B26");
  s.scope(()=>{
    // Subtle grid, only behind content: stable across all seeks.
    c.strokeStyle="#142B39";c.lineWidth=1;
    for(let x=margin;x<w-margin;x+=100){c.beginPath();c.moveTo(x,h*.17);c.lineTo(x,h*.87);c.stroke();}
    c.fillStyle=accent;c.fillRect(margin,h*.045,52,7);
  });
  const index={quotes:0,calculate:1,compare:2}[s.shot.id];
  label("MARKET LAB  /  01",margin,h*.095,35,muted);
  label(["01 / QUOTES","02 / BASIS","03 / CHANGE"][index],w-margin,h*.095,32,accent,content*.42,"right");
  // Native scene proportions per orientation; text size never depends on tiny-screen pixel density.
  if(index===0){
    label("One market, two prices",margin,h*.20,tall?94:116,ink);
    label("TIME A  ·  SAME CONTRACT",margin,h*.26,40,muted);
    const cardW=tall?content:(content-36)/2, cardH=h*(tall?.215:.38);
    for(const [i,name,num,color] of [[0,"SPOT",spot,ink],[1,"FUTURES",futureA,accent]]){
      const x=margin+(tall?0:i*(cardW+36)), y=h*(tall?.32+i*.245:.34);
      box(x,y,cardW,cardH);
      c.fillStyle=color;c.fillRect(x+22,y+28,8,cardH-56);
      label(name,x+52,y+cardH*.27,44,muted,cardW-100);
      label(num,x+52,y+cardH*.64,tall?126:180,color,cardW-100);
      label("CNY / tonne",x+52,y+cardH*.86,38,muted,cardW-100);
      const p=progress("price-reveal");
      c.fillStyle=color;c.fillRect(x+52,y+cardH*.92,(cardW-104)*p,5);
    }
    label("What does the gap actually mean?",margin,h*.86,tall?49:56,gold);
  } else if(index===1){
    label("Basis = spot − futures",margin,h*.20,tall?88:116,ink);
    label("KEEP THE SUBTRACTION ORDER",margin,h*.26,38,muted);
    const p=progress("basis-reveal");
    box(margin,h*.32,content,h*.42);
    label(spot+" − "+futureA,margin+42,h*.43,tall?90:130,ink,content-84);
    rule(margin+42,h*.48,content-84);
    label(signed(a),margin+42,h*.65,tall?193:225,accent,content-84);
    label("CNY / tonne",margin+46,h*.704,40,muted,content-92);
    c.fillStyle=accent;c.fillRect(margin+42,h*.75,(content-84)*p,7);
    label(positive?"Spot is above futures.":"Spot is below futures.",margin,h*.86,tall?54:68,gold);
  }else{
    label("The gap narrows",margin,h*.20,tall?101:126,ink);
    label("SPOT HELD AT 1000  ·  FUTURES CHANGES",margin,h*.26,36,muted);
    const p=progress("gap-change");
    const half=tall?content:(content-36)/2, ch=h*(tall?.19:.39);
    const cards=[{name:"TIME A",num:a,future:futureA},{name:"TIME B",num:b,future:futureB}];
    cards.forEach((item,i)=>{
      const x=margin+(tall?0:i*(half+36)),y=h*(tall?.32+i*.22:.34);
      box(x,y,half,ch);
      label(item.name+"  /  FUT "+item.future,x+38,y+ch*.22,39,muted,half-76);
      label(signed(item.num),x+38,y+ch*.59,tall?111:146,i?accent:ink,half-76);
      const railX=x+38, railW=half-76, center=railX+railW/2, base=y+ch*.78;
      rule(railX,base,railW);
      c.fillStyle=gold;c.fillRect(center-2,base-15,4,30);
      const delta=item.num/60*railW*.47*(i?p:1);
      c.fillStyle=i?accent:gold;c.fillRect(Math.min(center,center+delta),base-8,Math.abs(delta),16);
      label("0",center,base+ch*.16,30,muted,70,"center");
    });
    label("Basis "+(b>a?"rises":"falls")+" by "+Math.abs(b-a)+" CNY / tonne",margin,h*.84,tall?51:66,gold);
    label("Magnitude shrinks: 50 → 20",margin,h*.89,38,muted);
  }
  rule(margin,h*.935,content);
  label("HYPOTHETICAL VALUES  ·  NOT LIVE QUOTES",margin,h*.974,31,muted,content*.86);
  for(let i=0;i<3;i++){c.fillStyle=i===index?accent:line;c.fillRect(w-margin-24*(3-i),h*.946,16,5);}
};

/* 先高，还是先低？ • 1920 × 1080 • simulated observations only */
globalThis.drawFrame = s => {
  const {frame:f,c,theme:t}=s, {mix,clamp,TAU}=MD;
  if (s.tall) throw Error("Use the landscape plan for this split-screen study.");
  const paper="#0b0c24", ink="#f4f5ff", soft="#b6beda", gold="#ffda85", violet="#bda8ff";
  const paths=[
    {id:"A",name:"甲",tone:"#50efd9",dx:0},
    {id:"B",name:"乙",tone:"#ff897e",dx:936}
  ];
  const ramp=(start,end,curve="smooth")=>s.at(start,end-start+1,curve);
  const alpha=(amount,draw)=>{
    if (amount>0) s.scope(g=>{g.globalAlpha*=clamp(amount);draw(g);});
  };
  const word=(id,label,x,y,size,color=ink,align="left",opts={})=>
    s.text(label,x,y,{id,size,weight:650,color,align,...opts});
  const digits=(id,n,x,y)=>word(id,n.toFixed(1),x,y,50,ink,"right",{font:t.mono,weight:600});
  const glow=(x,y,r,tone,opacity)=>alpha(opacity,()=>{
    const gradient=c.createRadialGradient(x,y,0,x,y,r);
    gradient.addColorStop(0,tone);
    gradient.addColorStop(.36,tone+"66");
    gradient.addColorStop(1,tone+"00");
    s.rect(x-r,y-r,2*r,2*r,gradient);
  });
  const dot=(x,y,tone,r)=>{
    glow(x,y,6*r,tone,.4);
    s.circle(x,y,r+5,paper);s.circle(x,y,r,tone);s.circle(x,y,r*.46,ink);
  };
  const pulse=(x,y,tone,at,r,frames=20)=>{
    const p=ramp(at,at+frames,"release");
    if (f<at || p===1) return;
    alpha(1-p,()=>{
      c.lineWidth=4; c.strokeStyle=tone;
      c.beginPath();c.arc(x,y,15+p*r,0,TAU);c.stroke();
    });
  };
  const poly=(points,tone,weight,opacity=1)=>alpha(opacity,()=>{
    if(points.length<2)return;
    c.lineJoin="round";c.lineCap="round";c.lineWidth=weight;c.strokeStyle=tone;
    c.beginPath();c.moveTo(...points[0]);
    for (let j=1;j<points.length;j++) c.lineTo(...points[j]);
    c.stroke();
  });
  const beam=(points,tone,weight)=>{
    poly(points,tone,weight*4,.045);poly(points,tone,weight*2,.1);
    poly(points,tone,weight);
  };
  const Y=value=>548-(value-100)*22;
  const merge=ramp(406,448,"glide");
  const closeUp=ramp(412,448,"sine");
  // Two separate signals share one background and the same fixed opening level.
  s.fill(paper);
  glow(960,510,1170,"#2e2d65",.52);
  const pool=.26-.16*ramp(65,80)+.08*merge;
  glow(mix(160,230,merge),242,750,"#164b62",pool);
  glow(mix(1740,1280,merge),802,780,"#642845",pool);
  for (let j=0;j<2;j++) {
    const z=j?1:-1;
    alpha(.10,()=>{
      c.strokeStyle=paths[j].tone;c.lineWidth=1.25;
      for(let k=0;k<9;k++) {
        c.beginPath();
        c.ellipse(960+z*904,540+z*580,614+k*13,462+k*15,-.44,0,TAU);
        c.stroke();
      }
    });
  }

  // No plotted prices in the opening move. The two light sources land on f80.
  function question() {
    for (const [i,{tone,dx}] of paths.entries()) {
      const q=i?1:-1, stop=144+dx;
      const point=(u,lane=0)=>{
        const p=clamp(u/44), turn=MD.ease.sine(clamp((u-44)/36));
        const x=960+q*792*Math.cos(Math.PI*p);
        const y=540+q*(260+68*Math.sin(Math.PI*p)+lane*(.95+.35*Math.cos(Math.PI*p)));
        return [mix(x,stop,turn),mix(y,548,MD.ease.glide(clamp((u-56)/24)))];
      };
      for(let k=-6;k<=6;k++) {
        const points=Array.from({length:81},(_,n)=>point(44*n/80,8*k));
        poly(points,tone,k===0?3:1.5,(k===0?.36:.1)*(1-ramp(56,78)));
      }
      const tail=Array.from({length:24},(_,n)=>point(f-(1-n/23)*Math.min(18,f+3)*(1-ramp(62,80))));
      for(let j=1;j<tail.length;j++) poly([tail[j-1],tail[j]],tone,1+j*.22,j/28);
      const [x,y]=point(f);
      dot(x,y,tone,16);
    }
    const leave=ramp(59,68);
    alpha(1-leave,()=>{
      const high=20*(1-ramp(0,15,"release")), low=30*(1-ramp(4,19,"release"));
      const base=530-60*leave;
      word("high-question","先高",540,base-high,183,paths[0].tone,"center");
      word("or","还是",958,base-10,101,ink,"center",{weight:500});
      word("low-question","先低",1374,base+low,183,paths[1].tone,"center");
      alpha(ramp(0,12),()=>word("question","一根 K 线能看出来吗？",960,664-35*leave,62,ink,"center"));
    });
  }
  if (f<80) question();

  function valuesAt(id) {
    // Slice first. Neither the plot nor the forming bar receives any later price.
    return CANDLE_PATHS[id].slice(0,Math.max(0,Math.min(f,356)-79)).map(n=>n/10);
  }
  function describe({id,name,tone,dx},current) {
    const points=current.map((v,i)=>[144+dx+2*i,Y(v)]);
    const [px,py]=points.at(-1);
    const first=f>=160, both=f>=276;
    const highFirst=first && current[80]>current[0];
    const phrase=both?(highFirst?"先高后低":"先低后高") :
      first?(highFirst?"先到高点":"先到低点"):"从 100 出发";
    s.circle(162+dx,204,39,tone);
    word(id+"-name",name,162+dx,221,44,paper,"center",{weight:750});
    word(id+"-title",phrase,226+dx,225,58);
    word(id+"-key","K 线",812+dx,220,36,soft,"center");
    s.scope(g=>{
      g.setLineDash([4,11]);g.lineCap="round";
      s.line(144+dx,548,867+dx,548,"#858db2",2);
    });
    alpha(.4,()=>s.line(px,py,812+dx,py,tone,2.8));
    s.circle(144+dx,548,9,tone);
    beam(points,tone,8);
    dot(px,py,tone,13);
    pulse(px,py,tone,80,60);
    pulse(px,py,tone,216,63);
    pulse(px,py,tone,356,82);
    for (const [n,at] of [[1,160],[2,276]]) {
      if(f<at)continue;
      const [x,y]=points[at-80];
      pulse(x,y,tone,at,87,25);
      const mark=y+(y<548?-46:46);
      s.line(x,y,x,mark,tone,3.5);
      s.circle(x,mark,27,paper);s.circle(x,mark,23,tone);
      word(id+"-visit-"+n,String(n),x,mark+11,32,paper,"center",{font:t.mono,weight:750});
    }
  }
  function readout({id,tone,dx},bar) {
    const keys=["open","high","low","close"], zh=["开","高","低",f<356?"现":"收"];
    keys.forEach((key,i)=>{
      const x=223+dx+192*i;
      word(id+"-key-"+key,zh[i],x,875,35,i===3?tone:soft,"center",{weight:550});
      digits(id+"-"+key,bar[key],x+75,956);
      // Underline equal values in both columns on the same frame, one pair at a time.
      const q=ramp(356+8*i,366+8*i,"sine");
      if(q>0) {
        const left=x-72+(bar[key]<100?29:0), right=mix(left,x+72,q);
        s.line(left,983,right,983,gold,6);
        if(q<1)dot(right,983,gold,7);
      }
    });
  }
  function candle(current,index) {
    const x=mix(index?1748:812,1280,merge), half=264+108*closeUp;
    const w=106+78*closeUp;
    const [bar]=s.use("chart.candles",{values:[],current,p:1,domain:[88,112],
      x:x-w/2,y:548-half,w,h:2*half,body:1,wick:8+4*closeUp,up:gold,down:violet,flat:ink});
    return bar;
  }

  const fading=1-ramp(396,406);
  let combined;
  if(f>=80) {
    const live=paths.map(({id})=>valuesAt(id));
    if (f>=356 && (Math.max(...live[0])!==Math.max(...live[1])||
        Math.min(...live[0])!==Math.min(...live[1])||live[0][0]!==live[1][0]||
        live[0].at(-1)!==live[1].at(-1))) throw Error("Update the ending for these prices.");
    if(f>=396 && f<448) {
      const align=ramp(396,413,"sine")*(1-merge);
      const a=mix(812,1280,merge),b=mix(1748,1280,merge);
      alpha(.85*align,()=>{
        for(const v of [100,110,90,104]) {
          const y=548-(v-100)*(22+9*closeUp);
          s.line(a,y,b,y,gold,2);
        }
      });
    }
    if(f>=404) {
      glow(1280,548,540,gold,.095*ramp(404,448));
      pulse(1280,486,gold,448,267,27);
    }
    for (let i=0;i<(f>=448?1:2);i++) {
      const p=paths[i];
      alpha(fading,()=>describe(p,live[i]));
      const bar=candle(live[i],i);
      if (f<406 || f>=448) s.reserve("bar-"+p.id,bar.left,bar.highY-6,bar.width,bar.lowY-bar.highY+12);
      alpha(fading,()=>readout(p,bar));
      if(i===0)combined=bar;
    }
  }

  function recap({id,tone},i) {
    const x=148+i*475, old=valuesAt(id);
    const reduced=old.map((v,j)=>[x+j*1.25,723-(v-100)*9]);
    const through=Math.round(276*ramp(467,528,"linear"));
    const [endX,endY]=reduced[through];
    s.line(x,723,x+345,723,"#545a7d",2);
    poly(reduced,tone,5,.32);beam(reduced.slice(0,through+1),tone,5);
    dot(endX,endY,tone,8);
    word("recap-"+id,old.indexOf(Math.max(...old))<old.indexOf(Math.min(...old))?
      "先高后低":"先低后高",x+172.5,923,48,tone,"center");
  }
  if(f>=424) {
    const a=ramp(424,443,"release"), b=ramp(435,456,"release");
    alpha(a,()=>word("answer-1","开高低收相同，",129,348+(1-a)*24,94,ink));
    alpha(b,()=>word("answer-2","看不出高低先后。",125,498+(1-b)*35,111,gold));
    alpha(ramp(450,473),()=>paths.forEach(recap));
    for (const [i,[key,label]] of [["high","高"],["close","收"],["open","开"],["low","低"]].entries()) {
      const q=ramp(448+i*3,463+i*3);
      const y=combined[key+"Y"], x=(i===1||i===2?combined.right:combined.x);
      alpha(q,()=>{
        s.line(x,y,mix(x,1498,q),y,gold,2.5);
        word("final-label-"+key,label,1535,y+17,41,soft,"center");
        digits("final-"+key,combined[key],1766,y+18);
      });
    }
  }

  // This disclaimer remains visible even while the two candles align.
  s.line(124,103,147,79,paths[0].tone,7);
  s.line(143,103,166,79,paths[1].tone,7);
  word("simulation","教学模拟",193,106,37,ink);
  word("disclaimer","不构成交易建议",1796,105,33,soft,"right",{weight:500});
};

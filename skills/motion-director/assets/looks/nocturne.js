/* Cape at blue hour. A moving lantern, five planes, sea ripples and occluding headlands. */
MD.look("nocturne",s=>{
  const {theme:t,w,h,c,tall}=s;
  const {noise,TAU,mix}=MD;
  const drift=s.at(0,120,"sine"), phase=s.at(0,120),fog=s.at(9,70,"sine");
  const horizon=h*(tall?.685:.695);
  const anchor=w*(tall?.695:.776), rock=horizon-(tall?158:90);
  const zoom=tall?1.23:1;
  const lantern=rock-262*zoom;
  const ramp=(top,bottom,stops)=>{
    const g=c.createLinearGradient(0,top,0,bottom);
    stops.forEach(([offset,color])=>g.addColorStop(offset,color));
    return g;
  };
  function silhouette(points,fill){
    c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    c.closePath();c.fillStyle=fill;c.fill();
  }
  function headland(points,fill,rough,seed) {
    const path=[];
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1], [a,b]=points[i];
      const count=Math.ceil(Math.hypot(x-a,y-b)/5);
      for(let j=0;j<count;j++){
        const q=j/count,k=i*328+j;
        const variation=noise(k,seed)*.33+noise(Math.floor(k/4),seed+9)*.41+
                        noise(Math.floor(k/12),seed+147)*.26-.5;
        path.push([mix(x,a,q),mix(y,b,q)+variation*rough]);
      }
    }
    path.push(points[points.length-1]);
    silhouette(path,fill);
  }
  const glow=(x,y,r,color,alpha)=>{
    s.scope(()=>{
      c.globalAlpha*=alpha;
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);g.addColorStop(1,"transparent");
      s.circle(x,y,r,g);
    });
  };
  function sky() {
    s.fill(ramp(0,horizon,[[0,"#050f18"],[.40,"#102635"],[.72,"#345268"],
      [.91,"#809196"],[.983,"#edaf85"],[1,"#efa373"]]));
    s.scope(()=>{
      for(let i=0;i<245;i++){
        const y=noise(i,15)*horizon*.71;
        c.globalAlpha=(.19+.63*noise(i,12))*(1-y/horizon);
        s.circle(w*noise(i,2),y,.65+1.23*noise(i,4),"#fee3c3");
      }
      for(let i=0;i<82;i++){
        const u=noise(i,1);
        const x=w*(noise(i,78)-.13)+36*phase;
        const y=(.58+u*.38)*horizon;
        c.globalAlpha=noise(i,798)*.054;
        c.beginPath();c.ellipse(x,y,80+440*noise(i,8),2+20*noise(i,2),-.014,0,TAU);
        c.fillStyle=i%3?"#a1c7cd":"#133149";c.fill();
      }
    });
    glow(w*.39,horizon,h*.29,"#ffaf73",.31);
    s.rect(0,horizon,w,h-horizon,ramp(horizon,h,[[0,"#46717c"],[.22,"#254454"],[1,"#081824"]]));
    s.scope(()=>{
      for(let i=0;i<650;i++){
        const v=noise(i,71)**1.7;
        const x=w*noise(i,43)+12*Math.sin(phase*4+TAU*noise(i,97)),y=horizon+v*(h-horizon);
        c.globalAlpha=(.32+.28*Math.cos(TAU*(noise(i,2)+phase*1.3)))*(1-v*.68);
        const warm=Math.abs(x-w*.38)<w*.135*noise(i,763);
        const len=(8+v*139)*noise(i,3);
        s.line(x-len,y,x+len,y,warm?"#efba8c":(i%2?"#9cb7ba":"#102c3b"),.78+v*2.5);
      }
    });
  }
  function far(){
    headland([[-130,horizon+4],[-130,horizon-180],[w*.075,horizon-118],[w*.17,horizon-130],
      [w*.34,horizon-32],[w*.395,horizon+9]],"#395766",19,41);
    headland([[w*.465,horizon+7],[w*.54,horizon-27],[w*.61,horizon-36],
      [w*.92,horizon-83],[w+330,horizon-123],[w+330,horizon+11]],"#3d5768",21,54);
  }
  function beacon(){
    const x=anchor,y=rock;
    headland([[x-442,horizon+68],[x-328,horizon+37],[x-255,horizon-26],
      [x-153,y+34],[x-85,y],[x+60,y],[x+178,y+21],[w+315,horizon-35],[w+315,horizon+68]],
      "#132a36",32,26);
    headland([[x-372,horizon+65],[x-202,horizon-5],[x-128,y+50],
      [x+55,y+66],[x+242,horizon+8],[w+315,horizon+65]],"#0b202d",24,62);
    s.scope(()=>{
      for(let i=0;i<29;i++) {
        const u=noise(i,62),r=.4+.6*noise(i,8),wave=Math.sin(TAU*(phase*1.2+u));
        const a=x+(noise(i,3)-.5)*(24+129*u)+10*wave,b=horizon+76+u*(tall?250:129);
        c.globalAlpha=.22*(1-u)*r*(1+.74*wave);
        s.line(a-14*r,b,a+14*r,b,"#ffd09b",1+2*r);
      }
      c.globalAlpha=1;
      c.translate(x,y);c.scale(zoom,zoom);
      s.rect(-104,-41,99,60,"#172c36");
      silhouette([[-114,-42],[-96,-63],[-46,-63],[-21,-42]],"#0d202b");
      s.rect(-89,-29,9,15,"#bd8c5c");s.rect(-68,-29,9,15,"#eba35e");
      silhouette([[-45,3],[-23,-226],[23,-226],[45,3]],
        ramp(-226,3,[[0,"#92a4ae"],[1,"#354c5e"]]));
      silhouette([[0,-225],[23,-225],[45,3],[9,3]],"#183444");
      silhouette([[-45,3],[-23,-226],[-17,-226],[-37,3]],"#a0aaac");
      s.rect(-33,-232,66,9,"#142835");
      s.rect(-42,-238,84,7,"#102531");
      s.rect(-40,-252,80,3,"#102531");
      for(let i=-3;i<=3;i++)s.rect(i*13-1,-252,2,15,"#142d37");
      for(let i=0;i<3;i++)s.rect(-13,-188+58*i,9,17,i===0?"#be8858":"#122632");
      s.rect(-25,-283,50,46,"#122636");
      s.rect(-19,-277,38,29,"#f8b268");
      silhouette([[-34,-283],[-6,-303],[3,-305],[34,-283]],"#0c1d29");
      s.line(0,-314,0,-302,"#0c1d29",3);
      s.circle(0,-315,4,"#e5724c");
    });
    s.scope(()=>{
      c.translate(x,lantern);
      const sweep=.09+.69*Math.sin(Math.PI*(.13+phase*.89));
      const aim=-Math.PI+.058-.154*Math.cos(phase*4);
      s.use("fx.beam",{x:0,y:0,length:w*.92,width:w*.093,source:12*zoom,color:"#ffd499",
        from:aim,to:aim,dust:125,p:phase,power:sweep});
      glow(0,0,221*zoom,"#ffb05e",.36+sweep*.42);
      glow(0,0,76*zoom,"#ffe4ad",.65);
      s.rect(-17*zoom,-11*zoom,34*zoom,21*zoom,"#fff1cf",4);
    });
  }
  function shore(){
    headland([[-122,horizon+33],[-122,horizon-61],[w*.08,horizon-76],
      [w*.14,horizon-47],[w*.21,horizon+16],[w*.33,horizon+33]],"#193344",34,17);
    for(let j=0;j<10;j++) {
      const x=w*.018*j,y=horizon-10+24*noise(j,2);
      s.rect(x,y,4,3,"#febf76");glow(x,y,12,"#f9a751",.64);
    }
    headland([[-100,h+135],[-100,horizon+84],[w*.09,horizon+141],[w*.21,horizon+194],
      [w*.37,h-41],[w*.57,h+55]],"#0b1c26",42,22);
    headland([[w*.43,h+108],[w*.67,h-72],[w*.81,h-117],[w+354,horizon+33],
      [w+354,h+144]],"#091821",42,10);
  }
  sky();
  s.use("camera.parallax",{p:drift,travel:[163,6],push:.042,layers:[
    {z:9,content:far},{z:3.4,content:beacon},{z:1.1,content:shore},
    {z:.72,content:()=>headland([[-48,h+185],[-48,h-122],[w*.28,h-24],
      [w*.51,h+145]],"#051119",53,63)}
  ]});
  const tx=tall?98:155;
  if(!tall) glow(w*.25,h*.283,675,"#051321",.44*s.at(19,30,"sine"));
  const opt={...s.lettering("display",{font:t.display,weight:500,tracking:.037}),size:tall?158:145,maxWidth:w*(tall?.82:.57)};
  const title=s.titleLines(s.plan.title,opt);
  const px=Math.min(title.size,title.lines.length>1?(tall?137:108):opt.size);
  const y=h*(tall?.266:.318)-(title.lines.length-1)*px*.52;
  s.scope(()=>{
    c.globalAlpha*=s.at(12,37,"sine");
    for(const [i,line] of title.lines.entries())
      s.use("type.track",{x:tx,y:y+i*px*1.15,text:line,...opt,size:px,
        from:.11,start:12+i*7,frames:68,id:"title-"+i});
    if(s.plan.subtitle) s.use("type.mask",{text:s.plan.subtitle,id:"echo",x:tx+5,
      y:y+(title.lines.length-1)*px*1.15+(tall?99:86),size:tall?41:38,
      ...s.lettering("sans",{weight:500,tracking:.171}),
      maxWidth:opt.maxWidth,color:"#edd4ad",start:50,frames:32});
  });
  s.use("fx.fiber",{opacity:.11+.025*fog,p:1,scale:1.16});
});

/* A three-pass poster. Keep the black plate intact and let the two colored echoes bleed. */
MD.look("press",s=>{
  const {w,h,tall,theme:t,c}=s;
  const {TAU,clamp,mix,ease}=MD;
  const title=s.plan.title.trim();
  const opts={...s.lettering("display",{font:t.display,tracking:-.025,weight:900}),size:tall?323:410,maxWidth:w*.863,wrapAt:tall?.76:.50};
  const set=s.titleLines(title,opts);
  const size=Math.min(set.size,set.lines.length>1?(tall?342:243):opts.size);
  const lead=size*1.02;
  const copies=set.lines.join("  ").toUpperCase();
  const metrics=set.lines.map(line=>s.measure(line,{...opts,size}).metrics);
  const above=Math.max(...metrics.map((m,i)=>m.actualBoundingBoxAscent-i*lead));
  const below=Math.max(...metrics.map((m,i)=>m.actualBoundingBoxDescent+i*lead));
  const baseline=h*.5+(above-below)*.5;
  const block=above+below+(tall?36:44);
  const sweep=s.at(0,46,"glide"), speed=s.at(0,120,"sine"), snap=s.at(60,22,"sine");
  s.fill(t.paper);
  const spin=(x,y,r,a,paint)=>{
    s.scope(()=>{
      c.translate(x,y);
      c.rotate(a);
      for(let i=0;i<6;i++){
        c.rotate(Math.PI/6);
        s.rect(-r,-r*.111,r*2,r*.222,paint);
      }
      s.circle(0,0,r*.26,t.paper);
    });
  };
  const ink=s=>{
    const c=s.c;
    // Complete the paper feed before the central slug lands on the ink sound.
    const sweep=s.at(-2,30,"smooth"), speed=s.at(0,120,"sine"), snap=s.at(60,22,"sine");
    const stripes=(y,step,color)=>{
      const shadow={...opts,align:"center",size:tall?372:443,maxWidth:Infinity,color,audit:false};
      const span=s.measure(copies,shadow).width+110;
      const flow=(1-sweep)*.32+(1-speed)*.16+(1-snap)*.10;
      s.scope(()=>{
        const top=step>0?0:h*.5+block/2+21;
        const bottom=step>0?h*.5-block/2-21:h;
        c.beginPath();c.rect(0,top,w,Math.max(0,bottom-top));c.clip();
        for(let j=0;j<(tall?3:1);j++){
          const bx=w/2+step*w*(flow+.141*j);
          for(let i=-Math.ceil((w+bx)/span)-2;i<Math.ceil((2*w-bx)/span)+2;i++)
            s.text(copies,bx+span*i,y-step*j*shadow.size*.835,shadow);
        }
      });
    };
    s.scope(()=>{
      c.translate(w*.5,h*.5);
      c.rotate(-.049*(1-sweep)-.011*(1-snap));
      c.translate(-w*.5,-h*.5);
      stripes(h*.5-block/2-37,1,t.accent);
      stripes(h*.5+block/2+(tall?305:361),-1,t.second);
    });
    for(const [i,line] of set.lines.entries()){
      const y=baseline+lead*i;
      const distance=(w+metrics[i].width)/2+64;
      const shift=(1-s.at(8+4*i,32,"sine"))*distance*(i%2?-1:1);
      const slip=(1-s.at(44,22,"settle"))*size*.043;
      const opt={...opts,size,align:"center",audit:false};
      s.text(line,w/2+shift-slip,y+slip,{...opt,color:t.second});
      s.text(line,w/2+shift+slip,y-slip,{...opt,color:t.accent});
      s.text(line,w/2+shift,y,{...opt,id:"title-"+i,audit:!shift});
    }
  };
  const exposure=.64*s.at(2,9,"smooth")*(1-s.at(32,11,"smooth"));
  s.use("fx.shutter",{content:ink,exposure,samples:9});
  const r=tall?138:111, center=tall?h*.218:h*.144;
  spin(w-r-(tall?82:125),center,r*(.75+.25*sweep),speed*TAU*.36+sweep*1.2+s.at(78,5,"release")*.14+s.at(88,6,"smooth")*.26,t.ink);
  if(s.plan.subtitle) s.scope(()=>{
    const y=tall?h*.814:h*.865,x=tall?86:135;
    const text={...s.lettering("sans",{font:t.sans,weight:700,tracking:.018}),size:tall?48:47,maxWidth:w*.70};
    const width=s.measure(s.plan.subtitle,text).width+78;
    const cut=s.at(53,16,"release");
    c.translate(x,y);
    c.rotate(-.095+.057*snap);
    c.beginPath();c.rect(0,-60,cut*width,120);c.clip();
    s.rect(0,-56,width,112,t.ink);
    s.text(s.plan.subtitle,39,17,{...text,id:"tag",color:t.paper,audit:cut===1});
  });
  s.use("fx.fiber",{p:1,opacity:.135,scale:1.4,blend:"multiply"});
});

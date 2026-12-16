/* A polar oscillator. Time is one cycle, not an accumulated simulation. */
MD.look("phase",s=>{
  const {w,h,tall,c,theme:t}=s;
  const {TAU,mix}=MD;
  const phase=s.frame/120;
  const t0=s.at(0,67,"sine");
  const squeeze=.5-.5*Math.cos(TAU*(phase+.02));
  const scale=tall?[.842,1.44]:[1.59,.814];
  s.fill("#130e26");
  s.scope(()=>{
    c.translate(w/2,h/2);
    c.scale(...scale);
    const wave=(offset,layers,twist,lobes,radius,color)=>{
      s.scope(()=>{
        c.rotate(offset+phase*TAU/lobes);
        s.use("shape.phase",{p:phase,x:0,y:0,radius,lobes,layers,samples:384,
          twist,spread:.32+.07*squeeze,amplitude:.106+.095*squeeze,inner:tall?412:409,
          width:(i,u)=>i===0?7:2.15+2.4*u,
          color:(i,u)=>{c.globalAlpha=i===0?1:.47+.49*Math.sin(u*3.14);return color;}});
      });
    };
    wave(.83,34,-1.47,5,647+44*t0,t.second);
    wave(.16,31,1.65,3,559-30*t0,t.accent);
  });
  const opts={...s.lettering("display",{font:t.display,weight:600,tracking:-.066}),
    size:tall?158:198,maxWidth:tall?606:1012,align:"center"};
  const title=s.titleLines(s.plan.title,opts);
  const px=Math.min(title.size,title.lines.length>1?(tall?131:117):opts.size);
  const lead=1.057*px;
  const y=h/2+.32*px-(s.plan.subtitle?36:0)-(title.lines.length-1)*lead*.5;
  for(const [i,line] of title.lines.entries()){
    const v=s.at(8+5*i,37,"glide");
    s.scope(()=>{
      c.globalAlpha*=Math.min(v*3,1);
      s.use("type.track",{p:v,x:w/2,y:y+i*lead,text:line,
        ...opts,size:px,from:.12,id:"title-"+i});
    });
  }
  if(s.plan.subtitle)s.use("type.mask",{text:s.plan.subtitle,id:"tag",
    x:w/2,y:y+lead*(title.lines.length-1)+86,align:"center",...s.lettering("sans",{font:t.sans,tracking:.045,weight:500}),
    maxWidth:opts.maxWidth*.88,size:tall?42:41,
    color:t.muted,start:32,frames:24});
  s.scope(()=>{
    const u=mix(.2,1,t0);
    const shift=1.5+phase*TAU;
    for(let i=0;i<13;i++){
      const n=21+21*Math.cos(i*.53+shift);
      const x=w/2+(i-6)*13,top=h/2-(tall?286:209);
      s.rect(x-3,top-n*u*.5,6,8+n*u,t.accent,3);
    }
  });
});

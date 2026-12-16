/* A financial masthead and a growing woodcut. The columns are an unscaled illustration. */
MD.look("ledger",s=>{
  const {w,h,tall,theme:t,c}=s;
  const {clamp,ease,mix}=MD;
  const margin=tall?83:119;
  const right=w-margin;
  const top=tall?156:104,bottom=h-top;
  const set=.24+.76*s.at(0,28,"release"), flip=s.at(71,36,"glide");
  s.fill(t.paper);
  s.line(margin,top,mix(margin,right,set),top,t.ink,6);
  s.line(margin,top+15,mix(margin,right,set),top+15,t.ink,2);
  const y=top+110;
  s.scope(()=>{
    c.globalAlpha*=set;
    c.translate(margin+31,y-20);
    c.rotate(Math.PI*(set-1));
    s.rect(-30,-30,26,60,t.ink);
    s.rect(3,-30,26,26,t.accent);
    s.rect(3,3,26,26,t.ink);
  });
  if(s.plan.subtitle) s.use("type.mask",{text:s.plan.subtitle,id:"section",x:margin+89,
    y,size:tall?47:43,...s.lettering("sans",{tracking:.04,font:t.display,weight:600}),maxWidth:right-margin-100,
    start:5,frames:21});
  const amount=tall?5:7;
  const span=tall?right-margin:w*.404;
  const left=right-span;
  const slot=span/(amount+.28);
  const bw=slot*.73;
  const depth=slot*.255;
  const base=bottom-46, height=tall?810:688;
  const drawing=.10+.90*s.at(0,92);
  const curr=mix(.14,.88,ease.sine(drawing));
  // Deliberately use the same baseline across all perspective front faces.
  for(let i=0;i<amount;i++){
    const u=i/(amount-1),v=ease.glide(clamp((drawing-.42*u)/.58));
    const grow=v*(.23+.715*u**1.66)*height;
    const x=left+slot*i+6;
    const yy=base-grow;
    const active=i===amount-1;
    const key=active?t.accent:t.second;
    const side=active?"#832519":"#0f4036";
    const face=active?"#dc5945":"#277769";
    const shade=(points,color)=>{
      c.beginPath();points.forEach(([a,b],j)=>j ? c.lineTo(a,b):c.moveTo(a,b));
      c.closePath();c.fillStyle=color;c.fill();
    };
    if(grow>0){
      s.rect(x,yy,bw,grow,key);
      const d=depth*clamp(.45+v);
      shade([[x+bw,yy],[x+bw+d,yy-d],[x+bw+d,base-d],[x+bw,base]],side);
      s.scope(()=>{
        c.clip();
        for(let j=0;j<grow+depth;j+=8)s.line(x+bw,base-j,x+bw+depth,base-j-depth,face,2);
      });
    }
    const z=depth*clamp(.45+v);
    shade([[x,yy],[x+bw,yy],[x+bw+z,yy-z],[x+z,yy-z]],grow?face:t.rule);
    if(grow>0) s.scope(()=>{
      c.beginPath();c.rect(x,yy,bw,grow);c.clip();
      const q=clamp(1-Math.abs(u-curr)*3.3);
      c.globalAlpha*=.30+.21*q;
      const pitch=8;
      for(let j=0;j<grow;j+=pitch){
        const offset=2.4*Math.sin(.019*j+u*8+flip*3.1);
        s.line(x,base-j,x+bw,base-j+offset,t.paper,j%(pitch*5)===0?2:1);
      }
    });
  }
  s.line(margin,base+2,right,base+2,t.ink,4);
  s.line(margin,bottom,right,bottom,t.ink,2);
  const rules=s.at(21,63,"smooth");
  for(let i=0;i<=104*rules;i++){
    const x=mix(margin,right,i/104);
    s.line(x,base+3,x,base+(i%13===0?27:14),t.ink,i%13===0?3:1.5);
  }
  const opts={size:tall?206:196,maxWidth:tall?right-margin:left-margin-48,
    ...s.lettering("display",{weight:700,font:t.display,tracking:-.032})};
  const title=s.titleLines(s.plan.title,opts);
  const px=Math.min(title.size,title.lines.length===2?(tall?174:159):opts.size);
  const y0=(tall?604:626)-(title.lines.length-1)*px*.6;
  for(const [i,line] of title.lines.entries()){
    s.use("type.mask",{...opts,id:"name-"+i,x:margin-5,y:y0+i*px*1.16,
      text:line,size:px,start:7+6*i,frames:31});
  }
  const foot=tall?798:832;
  const rule=MD.ease.glide(clamp((drawing-.16)*2));
  s.line(margin,foot,margin+145*rule,foot,t.accent,12);
  s.use("fx.fiber",{p:1,opacity:.102,scale:1.23});
});

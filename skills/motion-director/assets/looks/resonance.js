/* Pull focus from a close, diffuse cloud into a single luminous ridge. */
MD.look("resonance",s=>{
  const {w,h,tall,c,theme:t}=s;
  const k=s.at(0,64,"glide"),turn=s.at(0,120,"sine"),focus=s.at(13,24,"sine");
  const strum=s.peaks.length?s.use("audio.pulse",{attack:3,release:21}):
    Math.exp(-Math.abs(s.frame-36)/10);
  const cx=.08+(tall?.22:.351)*k,cy=-.06-(tall?.38:.24)*k;
  s.use("fx.filaments",{phase:.274+.206*turn,center:[cx,cy],roll:(tall?1.06:.25)+.32*turn,
    aperture:.18-.14*focus,focus:.19+.35*focus+.20*turn,energy:strum,
    pulse:MD.mix(-.75,.48,turn),scale:2.16-.83*k,skew:-.24,spread:1.53,layers:160,
    amber:[.16,1.18,2.16],sky:[.49,.24,1.46],paper:[.00017,.00048,.0018]});
  const shade=c.createLinearGradient(0,0,tall?0:w*.712,tall?h*.68:h*.77);
  shade.addColorStop(0,"#04070e");shade.addColorStop(tall?.47:.55,"rgba(4,7,14,.94)");
  shade.addColorStop(1,"rgba(4,7,14,0)");
  s.scope(()=>{c.globalAlpha=focus;s.fill(shade);});
  const left=tall?94:137,room=tall?w-2*left:899;
  const type={...s.lettering("display",{font:t.display,weight:500,tracking:-.029}),size:tall?204:211,maxWidth:room};
  const set=s.titleLines(s.plan.title,type);
  const size=Math.min(set.size,set.lines.length>1?(tall?175:150):type.size);
  const lead=size*1.15;
  const x=left,y=(tall?424:374)-.4*(set.lines.length-1)*lead;
  for(const [i,text] of set.lines.entries()){
    s.use("type.mask",{...type,size,text,x,y:y+lead*i,start:32+7*i,frames:38,id:"name-"+i});
  }
  if(s.plan.subtitle)s.scope(()=>{
    const slide=s.at(51,32,"release");
    c.globalAlpha*=slide;
    s.text(s.plan.subtitle,x+8,y+lead*(set.lines.length-1)+(tall?124:112)+21*(1-slide),
      {id:"tag",...s.lettering("sans",{font:t.sans,tracking:.189,weight:500}),
        size:tall?50:47,maxWidth:room-36,color:t.muted,audit:slide>.97});
  });
});

/* Viewed from above. The type occupies the still water, the two fish the rim. */
MD.look("current",s=>{
  const {c,w,h,tall,frame:f,theme:t}=s;
  const {sin,cos,PI}=Math;
  const {noise,TAU}=MD;
  const {ink,rule:gold,paper}=t;
  const x=w/2,y=h/2;
  const q=s.at(0,80,"sine"),d=s.at(0,54,"release");
  s.fill(paper);
  // Off-centre lines cut into the block, with three slightly heavier passes.
  s.scope(()=>{
    c.translate(x,y);if(tall)c.rotate(PI*.5);
    for(let i=0;i<65;i++){
      const r=295+13*i+15*cos(.32*i-.024*f)+103*(1-d);
      const sweep=1+.11*(i/65);
      c.globalAlpha=(.351+.184*cos(i*.69))*(1-i/86);
      c.beginPath();c.ellipse(11*sin(.21*i),7*cos(.3*i),r*(1.26+.073*q),r*sweep,.055*sin(.132*i),0,TAU);
      c.lineWidth=i%8===0?3:1.7;c.strokeStyle=i%5===1?ink:gold;c.stroke();
    }
    for(let i=0;i<228;i++){
      const a=TAU*noise(i,71)+f*.0026;
      const radius=384+420*noise(i,82)+53*sin(a*4);
      const r=1+17*noise(i,57)**7;
      c.globalAlpha=(.33+.65*noise(i,53))*(.88-.12*cos(i+a*11));
      c.fillStyle=i%3?"#c29136":"#e8ae3e";
      c.beginPath();c.ellipse(1.48*radius*cos(a),radius*sin(a),r,r*(.26+.72*noise(i,29)),a+i,0,TAU);c.fill();
    }
  });
  const a1=(tall?-2.97:-1.34)+.0128*(f-84)-.46*(1-d);
  for(let j=0;j<2;j++){
    const a=a1+j*PI,dx=tall?427:610,dy=tall?640:409;
    const ha=Math.atan2(dy*cos(a),-dx*sin(a));
    s.use("shape.veiltail",{x:x+dx*cos(a),y:y+dy*sin(a),length:tall?553+97*(1-d):526+124*(1-d),
      heading:ha-.063,phase:f/68+.02+j*.24,bend:-.893+.205*s.at(89,31,"smooth"),seed:j+7,
      color:j?"ink":"cinnabar",stroke:.36+.35*(1-q)});
  }
  const title=s.plan.title.trim();
  const split=tall&&/^\p{Script=Han}{2}$/u.test(title);
  const opts={size:split?205:212,...s.lettering("display",{font:t.display,weight:600}),color:ink,align:"center",
    maxWidth:tall?352:462};
  // A single glyph on each row has a vertical advance. Canvas letterSpacing would move it sideways.
  const advance=split&&opts.tracking!=null ? 1.072+opts.tracking : 1.087;
  if(split)opts.tracking=0;
  const set=s.titleLines(split?[...title].join("\n"):title,opts);
  const size=set.lines.length===1||split?set.size:Math.min(110,set.size);
  const leading=advance*size,sub=!!s.plan.subtitle;
  const centre=y+size*.34-(sub?39:0);
  const y0=centre-(set.lines.length-1)*leading/2;
  for(let i=0;i<set.lines.length;i++)s.scope(()=>{
    const u=s.at(31+8*i,27,"sine");
    c.globalAlpha=u;
    s.text(set.lines[i],x,y0+leading*i+12*(1-u),{...opts,size,id:"name-"+i,audit:u>.9});
  });
  if(sub)s.scope(()=>{
    const u=s.at(54,21,"sine");
    c.globalAlpha=u;
    // Keep the caption on its own baseline, inside the arc swept by the red tail.
    const line=centre+(set.lines.length-1)*1.087*size/2;
    s.text(s.plan.subtitle,x,line+Math.max(78,.15*size+72),{...s.lettering("sans",{
      font:t.display,weight:500,tracking:.16}),align:"center",size:44,maxWidth:split?318:tall?389:474,color:ink,id:"tag",audit:u>.9});
  });
  s.use("fx.fiber",{opacity:.164,p:1});
});

/* Only MD_TAKE carries motion from the study. Change the drawing independently. */
globalThis.drawFrame = s => {
  const {w,h,c}=s, {keys,frames}=MD_TAKE;
  s.fill("#f2ecd9");
  const p=s.at(0,frames);
  // Rubric and a print at each tenth of a second. Time and size both survive retiming.
  for(let i=0;i<=w/90;i++){
    s.line(90*i,0,90*i,h,"#ded7c3",1.4);
  }
  for(let j=0;j<=h/90;j++) s.line(0,90*j,w,90*j,"#ded7c3",1.4);
  for(let i=0;i<frames;i+=Math.max(1,Math.round(s.fps/10))) {
    const q=i/(frames-1);
    s.use("shape.follow",{keys,p:q,content:({d})=>{
      c.beginPath();
      c.arc(0,0,d/2,0,MD.TAU);
      c.strokeStyle=q<=p?"#c44a29":"#b8ae96";
      c.lineWidth=q<=p?3:1.6;
      c.stroke();
      if(q<=p)s.circle(0,0,2.6,"#c44a29");
    }});
  }
  const vane=s.use("shape.follow",{keys,p,content:({d})=>{
    s.circle(0,0,d/2,"#164699");
    c.rotate(p*MD.TAU*1.5);
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2);
      s.rect(.1*d,-.043*d,.32*d,.086*d,"#f2ecd9",.043*d);
    }
    s.circle(0,0,.055*d,"#f2ecd9");
  }});
  s.reserve("vane",vane.x-vane.d/2,vane.y-vane.d/2,vane.d,vane.d);
};

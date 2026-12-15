/* Film leader wipes between a print and its negative. */
globalThis.drawFrame=s=>{
  const {c,w,h}=s;
  function exposure(negative){
    const warm=negative?"#f6ce54":"#f04a2d";
    const ink=negative?"#ffe8c9":"#173439";
    const paper=negative?"#112e39":"#ffebb7";
    const t=s.at(0,90,"sine");
    s.fill(paper);
    c.save();c.translate(w*.5,h*.5);c.rotate(.23*(t-.5));
    s.circle(-75+150*t,-82,301,warm);
    if(negative)s.circle(32+150*t,-177,264,paper);
    for(let j=0;j<12;j++){
      c.beginPath();
      for(let x=-1430;x<1450;x+=14){
        const u=x/391+t*3-j*.23;
        c.lineTo(x,99+58*j+62*Math.sin(u)+55*Math.cos(u*2+1.3));
      }
      c.lineWidth=11+j*1.6;c.strokeStyle=ink;c.stroke();
    }
    c.restore();
    s.use("fx.fiber",{seed:815,opacity:.09,p:1});
  }
  if(s.frame<62)exposure(false);
  s.use("cut.crossing",{start:23,frames:40,angle:.22,width:268,soft:19,
    color:"#110f12",content:()=>exposure(true),
    detail:(stage,{length})=>{
      const offset=stage.at(0,90)*312;
      for(let i=-12;i<12;i++){
        const y=168*i+offset;
        stage.rect(-84,y,168,152,"#713228",3);
        stage.circle(0,y+76,52,"#ffa648");
        stage.circle(20,y+56,41,"#9f3123");
        for(const x of [-119,98])for(const k of [0,42,84,126])
          stage.rect(x,y+k,21,27,"#f9e9c8",4);
      }
    }});
};

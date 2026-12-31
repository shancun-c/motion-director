// An original silent teaching card: same scene, editable brand and content.
globalThis.drawFrame = s => {
  const {w,h,c} = s;
  const {headline,subtitle,accent,level,showGrid,middleFrame,middleProgress,entryEase,exitEase} = s.plan.props;
  s.fill("#111a25");
  const x=w*.085, width=w*.83;
  s.scope(c=>{
    if (showGrid) {
      c.strokeStyle="#273849"; c.lineWidth=1;
      for(let i=0;i<9;i++){
        const y=h*(.15+i*.085);
        c.beginPath();c.moveTo(x,y);c.lineTo(x+width,y);c.stroke();
      }
    }
    c.fillStyle=accent;
    c.fillRect(0,0,w,h*.017);
    c.fillRect(x,h*.10,w*.035,h*.008);
  });
  s.text("MOTION / MARKET CONCEPTS",x,h*.17,{id:"series",size:35,color:"#98a9bc",maxWidth:width});
  s.text(headline,x,h*.36,{id:"headline",size:s.tall?102:138,maxWidth:width,color:"#f6f4eb"});
  s.text(subtitle,x,h*.44,{id:"subtitle",size:s.tall?42:52,maxWidth:width,color:"#b9c8d5"});
  s.scope(c=>{
    c.fillStyle="#34465a";
    c.fillRect(x,h*.58,width,h*.021);
    c.fillStyle=accent;
    c.fillRect(x,h*.58,width*level/100*s.keyframes("bar-reveal", [{frame:0,value:0},{frame:middleFrame,value:middleProgress,curve:entryEase},{frame:29,value:1,curve:exitEase}]),h*.021);
  });
  s.text(String(level)+" / 100",x,h*.72,{id:"illustrative",size:s.tall?82:106,color:accent,maxWidth:width});
  s.text("TEACHING SCALE · SYNTHETIC DATA",x,h*.85,{id:"notice",size:35,color:"#98a9bc",maxWidth:width});
  s.text(s.shot.id==="intro"?"01   INTRO":"02   EXPLAIN",x,h*.92,{id:"chapter",size:30,color:"#98a9bc",maxWidth:width});
};

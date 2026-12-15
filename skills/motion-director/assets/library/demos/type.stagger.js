globalThis.drawFrame = s => {
  const {w,h,tall,theme:t,c}=s;
  const x=w/2,y=h/2+(tall?95:113);
  const opts={font:t.display,weight:900,size:tall?306:425,tracking:-.028,align:"center",maxWidth:w*.86};
  s.scope(()=>{
    c.translate(x,y);c.rotate(-.056);
    const move={...opts,x:0,y:0,text:s.plan.title,twist:-.28,distance:.72,stagger:.52,frames:55};
    s.use("type.stagger",{...move,start:2,color:t.accent,audit:false});
    s.use("type.stagger",{...move,start:7,color:t.second,audit:false});
    s.use("type.stagger",{...move,start:11,id:"name"});
  });
  const p=s.at(0,49,"sine");
  s.circle(w*(.15+.68*p),h/2-325-92*Math.abs(Math.sin(Math.PI*3*p)),44,t.ink);
};

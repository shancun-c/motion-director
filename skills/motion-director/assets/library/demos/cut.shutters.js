globalThis.drawFrame = s => {
  const {w,h,tall,c,theme:t}=s;
  const sign=(word,bg,ink,angle)=>{
    s.fill(bg);
    c.translate(w/2,h/2);
    c.rotate(angle);
    const opt={font:t.display,size:tall?326:520,maxWidth:w*.79,
      color:ink,weight:900,align:"center",tracking:-.027};
    const px=s.measure(word,opt).size;
    s.text(word,0,.365*px,{...opt,id:"plate",audit:s.frame<=10||s.frame>=65});
  };
  if (s.frame<64) s.scope(()=>sign("OPEN",t.paper,t.ink,-.066));
  s.use("cut.shutters",{start:11,frames:54,count:tall?6:9,stagger:.52,slant:190,
    content:()=>sign("CLOSE",t.second,t.paper,.066)});
};

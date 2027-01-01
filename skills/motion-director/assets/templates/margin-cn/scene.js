// Original hypothetical financial lesson; no live quotes or recommendation.
globalThis.drawFrame = s => {
  const {w,h,c,tall}=s, {rate,accent}=s.plan.props;
  const r=rate==="15%"?.15:.10, deposit=100000*r, loss=1000;
  const percent=(loss/deposit*100).toFixed(r===.15?1:0)+"%";
  const cash=n=>n.toLocaleString("en-US");
  const bg="#102622", ink="#F6F3E5", muted="#B7CAC1", red="#F7A79A", outline="#47665C";
  // Installed system fonts only; no bundled or downloaded font assets.
  const zh='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  const m=w*.075, cw=w-2*m;
  const text=(t,x,y,size,color=ink,maxWidth=cw,align="left",weight=600)=>
    s.text(t,x,y,{font:zh,size,color,maxWidth,align,weight});
  const rect=(x,y,ww,hh,col)=>{c.fillStyle=col;c.fillRect(x,y,ww,hh);};
  const line=(x,y,ww,col=outline)=>rect(x,y,ww,3,col);
  const frame=(x,y,ww,hh)=>{c.strokeStyle=outline;c.lineWidth=3;c.strokeRect(x,y,ww,hh);};
  const phase=(event)=>s.keyframes(event,[{frame:0,value:0},{frame:24,value:1,curve:"smooth"}]);
  s.fill(bg);
  const i={notional:0,deposit:1,shock:2}[s.shot.id];
  // Editorial running head, typographic divider, and consistent footer.
  rect(m,h*.05,36,7,accent);
  text("期货小课堂",m,h*.105,tall?39:38,muted);
  text("0"+(i+1)+" / 03",w-m,h*.105,36,accent,cw*.3,"right");
  line(m,h*.135,cw);
  const title=["一手合约，值多少钱？","保证金只占一部分","价格下跌 1%"][i];
  text(title,m,h*.235,tall?83:110,ink,cw,"left",700);
  if(i===0){
    text("假设合约价值",m,h*.345,48,muted);
    text("100,000",m,h*.49,tall?163:190,accent,cw,"left",700);
    text("元",m,h*.58,46,muted);
    line(m,h*.63,cw);
    text("价格 × 合约乘数",m,h*.70,tall?63:80);
    text("这是名义金额，不是保证金。",m,h*.83,tall?48:57,ink);
  }else if(i===1){
    text("合约价值 100,000 元",m,h*.335,tall?54:57,muted);
    const y=h*.39, bh=h*.10, p=phase("allocate");
    frame(m,y,cw,bh);
    rect(m+3,y+3,(cw-6)*r*p,bh-6,accent);
    const marker=m+cw*r;
    rect(marker-2,y-8,4,bh+16,accent);
    text(rate+" 保证金比例",m,h*.585,tall?53:70,accent);
    text(cash(deposit)+" 元",m,h*.705,tall?135:145,ink,cw,"left",700);
    text("并非全额货款，也不是亏损上限。",m,h*.83,tall?46:55,muted);
  }else{
    text("假设多头，价格变化 −1%",m,h*.335,tall?49:56,muted);
    text("−1,000 元",m,h*.48,tall?128:155,red,cw,"left",700);
    const yy=h*.535,bh=h*.085,p=phase("loss");
    frame(m,yy,cw,bh);
    rect(m+3,yy+3,(cw-6)*loss/deposit*p,bh-6,red);
    text("亏损约占初始保证金 "+percent,m,h*.71,tall?54:70,ink);
    text("保证金不等于最大可能亏损。",m,h*.83,tall?49:57,accent);
  }
  line(m,h*.91,cw);
  text("假设示例 · 不含手续费等",m,h*.945,tall?32:34,muted,cw*.85);
};

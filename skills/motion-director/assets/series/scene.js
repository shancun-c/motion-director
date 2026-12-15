/* A pen plotter. The motor crosses between observations while the counter holds a real sample. */
(() => {
  "use strict";
  const {TAU,mix,clamp,ease} = MD;
  const ink="#132633", ember="#ff653c", paper="#fff5d9", red="#bc3025", blue="#145376";
  const move=(f,a,b)=>ease.glide(clamp((f-a)/(b-a)));
  function bar(s,x,y,w,h,vertical=false){
    const g=s.c.createLinearGradient(x,y,vertical?x+w:x,vertical?y:y+h);
    for(const [i,c] of [[0,"#355462"],[.12,"#899ba0"],[.31,"#fffde7"],[.55,"#b0bdbc"],
        [.57,"#73888f"],[.89,"#365362"],[1,"#8a9fa5"]])g.addColorStop(i,c);
    s.rect(x,y,w,h,g);
  }
  function badge(s,x,y,t){
    s.scope(c=>{
      c.lineWidth=8;c.strokeStyle=ink;
      for(let j=0;j<3;j++){
        c.beginPath();
        for(let i=0;i<=92;i++){
          const yy=y+18*j+Math.sin(TAU*i/60-t*1.7)*6;
          if(!i)c.moveTo(x,yy);else c.lineTo(x+i,yy);
        }
        c.stroke();
      }
    });
  }
  function consoleFace(s,d,index){
    const {w,tall,theme:t,frame:f}=s;
    const zh=d.language==="zh", left=tall?75:104, right=tall?w-75:672, span=right-left;
    const top=tall?158:121, stamped=f>=d.stamp, ready=f>=d.start;
    badge(s,left,top-33,s.time);
    s.text(d.status,left+122,top,{id:"basis",font:t.sans,size:38,weight:700,color:ink,maxWidth:tall?302:span-122});
    s.text(d.source,tall?right:left,tall?top:977,{id:"credit",size:34,weight:600,color:ink,
      maxWidth:tall?span-450:span,align:tall?"right":"left"});
    s.use("type.mask",{id:"title",text:s.plan.title,x:left-4,y:tall?337:322,size:tall?144:122,
      font:t.display,weight:800,color:ink,tracking:-.035,maxWidth:span,start:2,frames:27});
    const hr=tall?384:395, labelY=tall?458:491, countY=tall?685:729;
    s.line(left,hr,right,hr,ink,4);
    const [label,raw]=d.rows[index], gap=!raw;
    const mode=stamped ? (d.ties>1?(zh?"记录最高 · 首次":"FIRST MAX"):(zh?"记录最高":"MAXIMUM")) :
      (ready?(zh?"观测":"READING"):(zh?"观测点":"ENTRIES"));
    const caption=ready?label:String(d.rows.length).padStart(2,"0");
    const timingWidth=d.kind==="date"?.565:.456;
    const opts={size:tall?46:40,weight:700,color:ink,maxWidth:span*(1-timingWidth)-28};
    s.text(mode,left,labelY,{...opts,id:"mode"});
    s.text(caption,right,labelY,{...opts,id:"time",size:tall?53:47,font:t.mono,
      maxWidth:span*timingWidth,align:"right"});
    if(ready){
      s.text(raw || (zh?"缺测":"GAP"),left-6,countY,
        {id:"number",color:ink,font:t.display,size:tall?226:189,weight:700,tracking:-.019,
         maxWidth:span*(tall?.78:.75)});
      if(!gap)s.text(d.unit,right,countY-6,{id:"unit",font:t.sans,size:tall?72:59,weight:700,align:"right",
        color:ink,maxWidth:span*(tall?.18:.195)});
    }else{
      // A travelling registration rule as the carriage moves into the first position.
      const n=37;
      for(let i=0;i<n;i++){
        const x=left+i*span/(n-1), center=1-move(f,2,54);
        const height=26+(i%6?0:29)+110*Math.exp(-110*(i/(n-1)-center)**2);
        s.rect(x-2,countY-height,4,height,ink);
      }
    }
    if(tall)return;
    const row=856;
    s.line(left,row+39,right,row+39,ink,2.6);
    s.text(d.kind==="date"?(zh?"日期":"DATE"):(zh?"时刻":"TIME"),left,row,
      {id:"scale",size:34,weight:700,color:ink});
    const n=d.rows.length;
    for(let j=0;j<n;j++){
      const x=left+125+(span-135)*d.times[j]/d.times.at(-1);
      const yy=row-11, r=Math.min(10,(span-125)/(n*3));
      if(!d.rows[j][1]){
        s.line(x-r,yy-r,x+r,yy+r,ink,3);s.line(x+r,yy-r,x-r,yy+r,ink,3);
      }else{
        s.circle(x,yy,r,ink);
        if(f<d.start+j*d.step)s.circle(x,yy,r*.7,ember);
      }
      if(ready && j===index)s.rect(x-r,yy-25,r*2,5,ink);
    }
  }
  function drawPen(s,x,tip,rail,punch){
    const y=tip-106;
    const shadow="#16252f27";
    if(y>rail+5)s.rect(x-19,rail+26,45,y-rail+24,shadow,7);
    if(y>rail+8)bar(s,x-14,rail+6,28,y-rail+6,true);
    s.rect(x-22,y+11,63,81,shadow,14);
    s.rect(x-25,y-6,50,77,ink,7);
    s.rect(x-30,y+7,60,49,ember,4);
    s.rect(x-22,y+9,5,45,"#ff9968");
    for(let j=0;j<3;j++)s.rect(x-10+j*9,y+19,4,26,ink,2);
    bar(s,x-14,y+69,28,14,true);
    s.scope(c=>{
      c.beginPath();c.moveTo(x-14,y+83);c.lineTo(x+14,y+83);c.lineTo(x+4,y+103);
      c.lineTo(x-4,y+103);c.closePath();c.fillStyle=ink;c.fill();
    });
    s.rect(x-3,tip-7,6,10,red);
    // A sprung bearing slides along the horizontal worm gear.
    s.rect(x-67,rail-37,134,84,shadow,12);
    s.rect(x-67,rail-46,134,83,"#192d37",12);
    s.rect(x-60,rail-41,120,69,"#567380",8);
    s.rect(x-54,rail-38,108,57,"#344f5d",7);
    s.circle(x,rail-9,25,ink);
    s.circle(x,rail-9,19,"#b4bfb5");
    const a=x/34;
    s.line(x-12*Math.cos(a),rail-9-12*Math.sin(a),x+12*Math.cos(a),rail-9+12*Math.sin(a),ink,5);
    s.circle(x-40,rail-9,6,punch?"#fff4aa":ember);
    s.circle(x+40,rail-9,6,ink);
  }
  function machine(s,d,index){
    const {w,h,tall,frame:f,theme:t}=s;
    const x=tall?36:747,y=tall?774:38,W=w-x-(tall?36:55),H=h-y-(tall?83:38);
    const rail=y+115, a=x+(tall?218:229), b=x+W-118, top=y+273, bottom=y+H-210;
    const [low,high]=d.domain, n=d.rows.length, last=n-1, end=d.times[last];
    const X=i=>a+(b-a)*(d.times[i]/end),Y=v=>top+(bottom-top)*(high-v)/(high-low);
    const ready=f>=d.start, back=move(f,d.turn,d.stamp), stamped=f>=d.stamp;
    const depart=d.start+index*d.step, gap=d.values[index]===null;
    const next=index<last && f<d.turn?index+1:index;
    const travel=next!==index ? move(f,depart+17,depart+d.step):0;
    const phase=!ready?0:f>=d.turn?1:mix(d.times[index]/end,d.times[next]/end,travel);
    let xx=!ready?mix(b,a,move(f,5,d.start-8)):mix(a+phase*(b-a),X(d.high),back);
    // At the top stop there is almost no vertical travel. Clear the last mark sideways,
    // then return to the selected maximum, even when it is the last mark itself.
    if(d.values[last]!==null && Y(d.values[last])<top+55 && f>=d.turn-16 && !stamped){
      const parked=b-(b-a)*.22;
      xx=f<d.turn?mix(b,parked,move(f,d.turn-16,d.turn)):mix(parked,X(d.high),back);
    }
    const dock=move(f,d.stamp+14,d.stamp+49);
    xx=mix(xx,X(d.high)>a+.65*(b-a)?a:b,dock);
    // Pass left to right from one timestamp to the next. Leave null records open.
    const pos=i=>d.values[i]===null?top-30:Y(d.values[i]);
    let tip=mix(pos(index),pos(next),travel)-19;
    if(!ready)tip=mix(rail+121,pos(0)-1,move(f,35,d.start));
    else if(f>=d.turn){
      tip=rail+124;
      tip=mix(tip,pos(d.high)-78,move(f,d.stamp-9,d.stamp));
    }else if(!gap){
      tip+=18*(1-ease.release(clamp((f-depart)/7)));
      if(index===last)tip=mix(tip,rail+124,move(f,d.turn-16,d.turn));
      else if(d.values[next]!==null)tip+=18*move(f,depart+13,depart+20);
    }
    if(ready && f<d.turn && gap){
      if(d.values[next]!==null)tip+=18*travel;
      if(index===last)tip=mix(tip,rail+124,move(f,d.turn-17,d.turn));
    }
    if(stamped)tip=mix(tip,rail+124,move(f,d.stamp,d.stamp+17));
    s.rect(x+14,y+19,W,H,"#81281975",50);
    s.rect(x,y,W,H,ink,50);
    s.rect(x+9,y+7,W-18,H-22,"#284654",43);
    s.rect(x+25,y+26,W-50,H-61,"#101f2a",32);
    const page=x+49,pw=W-98,py=y+153,ph=H-233;
    s.rect(page-3,py-13,pw+6,ph+25,"#776751",12);
    s.rect(page,py,pw,ph,paper);
    const feed=move(f,0,44);
    for(const side of [page+21,page+pw-21]){
      for(let j=0;j<17;j++){
        const yy=py+12+(j+feed)*(ph-24)/17;
        s.circle(side,yy,9,"#ad9e85");
        s.circle(side,yy+1,8,ink);
      }
    }
    const grid="#c4c6b4";
    for(let j=0;j<=40;j++){
      const yy=mix(top,bottom,j/40);
      s.line(a,yy,b,yy,j%10?"#e3dcca":grid,j%10?1:2.5);
    }
    for(let j=0;j<=36;j++){
      const sx=mix(a,b,j/36);
      s.line(sx,top,sx,bottom,j%6?"#e3dcca":grid,j%6?1:2.5);
    }
    if(low<0 && high>0){
      s.line(a,Y(0),b,Y(0),"#808a84",2.8);
      if(Math.min(Y(0)-top,bottom-Y(0))>58)s.text("0",a-29,Y(0)+12,
        {id:"zero",size:34,color:ink,font:t.mono,align:"right"});
    }
    for(const i of [0,1]){
      const opts={size:36,font:t.mono,weight:600,color:ink};
      const width=a-page-62;
      if(s.measure(d.bounds[i],{...opts,maxWidth:width}).size>=31){
        s.text(d.bounds[i],a-22,(i?top:bottom)+13,{...opts,id:"edge-"+i,align:"right",maxWidth:width});
      }else s.scope(c=>{
        // Keep the whole decimal visible along the margin when the horizontal label cannot fit.
        c.translate(a-68,i?top-44:bottom+44);
        c.rotate(-Math.PI/2);
        s.text(d.bounds[i],0,0,{...opts,id:"edge-"+i,font:t.sans,align:i?"right":"left",
          maxWidth:(bottom-top)/2+30});
      });
      s.text(d.rows[i?last:0][0],i?b:a,bottom+89,
        {...opts,id:"end-"+i,align:i?"right":"left",maxWidth:(b-a)*.44});
    }
    for(let i=0;i<n;i++){
      const xi=X(i);
      s.rect(xi-1.5,bottom+13,3,19,ink);
      if(f>=d.start+i*d.step && d.values[i]===null){
        const fill=move(f,d.start+i*d.step,d.start+i*d.step+22);
        const bottomEdge=mix(top,bottom,fill);
        s.rect(xi-9,top,18,bottomEdge-top,"#df925345");
        for(let j=top;j+5<bottomEdge;j+=14)s.line(xi-9,j+6,xi+9,j,red,2.5);
        if(fill<1)s.rect(xi-15,bottomEdge-3,30,6,red,2);
        const yy=bottom+20;
        s.line(xi-11,yy-11,xi+11,yy+11,red,6);s.line(xi+11,yy-11,xi-11,yy+11,red,6);
      }
    }
    if(ready){
      s.use("chart.trace",{x:a,y:top,w:b-a,h:bottom-top,values:d.values,times:d.times,
        p:phase,domain:d.domain,width:8,color:blue,dot:11,mark:blue});
      for(let i=0;i<=Math.min(last,Math.floor((f-d.start)/d.step));i++){
        if(d.values[i]!==null)s.circle(X(i),pos(i),4,paper);
      }
      if(!gap && f<d.turn){
        const pulse=clamp((f-depart)/15);
        s.scope(c=>{
          c.beginPath();c.arc(X(index),pos(index),13+38*ease.release(pulse),0,TAU);
          c.lineWidth=4;c.globalAlpha=1-pulse;c.strokeStyle=red;c.stroke();
        });
      }
      if(stamped){
        const r=30+6*(1-move(f,d.stamp,d.stamp+9));
        s.scope(c=>{
          c.beginPath();c.arc(X(d.high),pos(d.high),r,0,TAU);
          c.lineWidth=7;c.strokeStyle=red;c.stroke();
        });
      }
    }
    bar(s,page,rail-22,pw,27);
    s.rect(page,rail+8,pw,10,"#98a6a2",5);
    for(let xx=page+5;xx<page+pw;xx+=14)s.line(xx,rail+9,xx-3,rail+16,ink,3);
    bar(s,page,y+H-81,pw,20);
    drawPen(s,xx,tip,rail,ready&&f-depart<6);
    for(const u of [x+38,x+W-38])for(const v of [y+42,y+H-46]){
      s.circle(u,v,11,ink);s.circle(u,v,8,"#98a6a2");s.line(u-4,v+4,u+4,v-4,ink,3);
    }
  }
  globalThis.drawFrame=s=>{
    const d=s.plan.series;
    const index=s.frame>=d.stamp?d.high:
      clamp(Math.floor((s.frame-d.start)/d.step),0,d.rows.length-1);
    s.fill(ember);
    consoleFace(s,d,index);
    machine(s,d,index);
  };
})();

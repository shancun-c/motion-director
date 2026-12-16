/* Keep the display and the large waveform in register through the change of scale. */
(() => {
  "use strict";
  const {mix,clamp}=MD;
  const light="#f9f8f5", ember="#ff571c", wall="#0a0b0d";
  function read(frames){return "00:0"+(frames/30).toFixed(2);}
  function handle(s,x,y,h,dir,move){
    const size=mix(1,1.24,move),d=s.tall?5:4;
    s.rect(x-d/2,y-h,d,h*2,light);
    s.scope(c=>{
      c.translate(x,y);c.scale(size,size);
      const w=s.tall?44:42;
      s.rect(-w*.5,-58,w,116,light,w*.45);
      s.rect(-3,-21,6,42,wall,3);
    });
    s.line(x-d/2*dir,y-h,x+dir*34,y-h,light,d);
    s.line(x-d/2*dir,y+h,x+dir*34,y+h,light,d);
  }
  function icon(s,x,y,r,done){
    s.scope(c=>{
      c.translate(x,y);c.scale(r/52,r/52);
      c.strokeStyle=done?ember:light;c.lineWidth=9;
      c.lineJoin="round";c.lineCap="round";
      c.beginPath();
      if(done){c.moveTo(-41,-1);c.lineTo(-12,29);c.lineTo(44,-31);}
      else{
        c.moveTo(-15,-49);c.lineTo(-15,22);c.lineTo(49,22);
        c.moveTo(-49,-23);c.lineTo(16,-23);c.lineTo(16,49);
      }
      c.stroke();
    });
  }
  function bed(s,take,head,tail,fibers){
    const {w,h,c,tall,frame:f}=s;
    const y=h*.5,screen=w*(tall?.87:.88),mm=screen/55.2;
    const box={x:(w-screen)/2,y:y-mm*10.25,w:screen,h:mm*20.5};
    const expand=s.at(210,20,"glide"),from=s.at(212,12,"sine");
    const inPoint=s.at(229,18,"glide"),outPoint=s.at(247,18,"glide");
    const cut=s.at(282,15,"glide"),fall=s.at(282,11,"sine");
    const change=s.at(297,14,"sine"),last=f>=282;
    const fade=s.at(224,10,"smooth")-s.at(298,10,"smooth");
    const guides=s.at(222,12,"release")-s.at(282,6,"smooth");
    const width=mix(screen*1464/1656,w-(tall?154:266),expand);
    const step=width/mix(take.length,tail-head,cut);
    const start=(w-width)*.5-head*step*cut;
    const a=step*head*inPoint+start;
    const b=step*mix(take.length,tail,outPoint)+start;
    const lower=tall?435:231;
    s.scope(()=>{
      if(expand<1){
        c.beginPath();
        const left=mix(box.x,-15,expand),top=mix(box.y,-15,expand);
        c.roundRect(left,top,w-2*left,h-2*top,mm*3.25*(1-expand));
        c.clip();
      }
      if(f>=298)fibers(s,0);
      c.globalAlpha=(1-change)*s.at(210,6,"smooth");s.fill(wall);
      if(from<1)s.scope(()=>{
        c.globalAlpha*=1-from;
        c.drawImage(screenLabels(s,take),box.x,box.y,box.w,box.h);
      });
      c.globalAlpha=1-change;
      if(guides>0)s.scope(()=>{
        c.globalAlpha*=guides;
        s.rect(a,y-lower,b-a,lower*2,"#191a1c",4);
        for(let i=0;i<take.length;i++){
          const x=start+step*i,height=i%30===0?31:i%5===0?18:8;
          const col=i%30===0?"#dadee1":"#686e74";
          s.rect(x-1,y-lower-41-height,2,height,col);
        }
      });
      const size=mix(box.h*279/615,lower*1.35,expand)*(1-change);
      for(const [i,j,sign] of [[0,head,-1],[head,tail,0],[tail,take.length,1]]){
        if(sign && fall===1)continue;
        s.scope(()=>{
          if(sign){
            c.globalAlpha*=1-fall;c.translate(sign*fall*121,fall*103);
          }
          for(let n=i;n<j;n++){
            const x=start+step*(n+.5),v=take[n];
            const on=x>=a && x<b,bar=step*mix(.64,.71,expand);
            const height=size*v+mix(box.h*5/615,8,expand);
            const glint=clamp(1-Math.abs((n-head)/(tail-head)-mix(-.24,1.24,s.at(277,25)))*5);
            const color=on?"rgb(255,"+Math.round(92+119*glint)+","+Math.round(29+131*glint)+")":"#65534c";
            s.rect(x-bar*.5,y-height*.5,bar,height,color,bar*.5);
          }
        });
      }
      if(guides>0)s.scope(()=>{
        c.globalAlpha*=guides;
        handle(s,a,y,lower,1,Math.sin(inPoint*Math.PI));
        handle(s,b,y,lower,-1,Math.sin(outPoint*Math.PI));
      });
    });

    if(fade<=0)return;
    s.scope(()=>{
      c.globalAlpha=fade;
      const x=tall?84:136,base=tall?334:196;
      const shift=s.at(280,5,"sine")-s.at(284,8,"glide");
      icon(s,x+41,base-41,tall?43:45,last);
      s.text(last?"Cut 01":"Trim",x+111,base,{id:"mode",size:tall?112:123,
        font:s.theme.display,tracking:-.037,color:light,weight:700});
      s.text(read(last?tail-head:take.length),w-x,base-shift*16,
        {id:"span",size:tall?79:98,align:"right",color:last?ember:light,font:s.theme.mono,
          tracking:-.02,weight:400});
      if(last)return;
      for(const [left,n] of [[true,Math.round(inPoint*head)],[false,Math.round(mix(take.length,tail,outPoint))]]){
        const offset=left?x:w-x,align=left?"left":"right";
        const yy=tall?h-260:h-118;
        s.text((left?"IN  ":"OUT  ")+read(n),offset,yy,{id:left?"left":"right",
          color:"#cacbca",size:tall?46:42,align,font:s.theme.mono,weight:400,tracking:-.02});
      }
    });
  }
  globalThis.splice=bed;
})();

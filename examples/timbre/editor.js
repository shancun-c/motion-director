/* The OLED, the editor and the final saved clip all use the same samples. */
(() => {
  "use strict";
  const {mix,clamp,TAU}=MD;
  const ORANGE="#ff642c", DARK="#141617", CHALK="#f5f4ef", GREY="#a7adaf";
  const clock=frames=>recorderTime(frames);
  function bracket(s,x,y,sign,color,width=5) {
    const c=s.c;
    c.beginPath();c.moveTo(x+sign*13,y-17);c.lineTo(x,y-17);
    c.lineTo(x,y+17);c.lineTo(x+sign*13,y+17);
    c.lineWidth=width;c.strokeStyle=color;c.lineJoin="round";c.stroke();
  }

  function action(s,pressed,play) {
    s.scope(c=>{
      c.translate(s.w/2,s.tall?1562:901);
      const scale=(1-pressed*.074)*(s.tall?1.42:1);
      c.scale(scale,scale);
      s.rect(-149,-64,298,128,CHALK,64);
      if(play){
        c.beginPath();c.moveTo(-80,-23);c.lineTo(-43,0);c.lineTo(-80,23);c.closePath();
        c.fillStyle=DARK;c.fill();
      }else{
        bracket(s,-86,0,1,DARK,6);
        bracket(s,-45,0,-1,DARK,6);
      }
      s.text(play?"Play":"Trim",-13,17,{size:51,weight:600,tracking:-.033,color:DARK,id:"command"});
    });
  }

  // The press releases the handle. Keep each endpoint under the pointer through the drag.
  function cursor(s,x,w,left,right) {
    const f=s.frame;
    const tap=k=>s.at(k-4,5,"smooth")-s.at(k,8,"sine");
    const ring=k=>f<k || f>k+14?0:s.at(k,15);
    const settings={size:67,accent:ORANGE};
    const move=(from,to,via,p)=>s.use("ui.cursor",{...settings,from,to,via,p});
    const L=[x+left*w,550],R=[x+right*w,550],C=[1061,917];
    if(f>=267 && f<315){
      settings.press=s.at(288,5,"smooth");
      move([6,890],L,[86,590],s.at(267,22,"glide"));
    }else if(f>=315 && f<360){
      settings.press=tap(315)+s.at(340,5,"smooth");
      settings.ring=ring(315);
      move(L,R,[1130,225],s.at(319,23,"glide"));
    }else if(f>=360 && f<420){
      settings.press=tap(360)+tap(420);
      settings.ring=ring(360);
      move(R,C,[1615,900],s.at(369,44,"glide"));
    }else if(f>=420 && f<530) {
      settings.press=tap(420)+tap(510);
      settings.ring=ring(420)+ring(510);
      const park=[1176,1002],play=[1067,916];
      if(f<468) move(C,park,[1168,960],s.at(423,24,"smooth"));
      else if(f<510) move(park,play,[1134,996],s.at(478,29,"glide"));
      else move(play,[1394,1190],[1202,1088],s.at(514,15,"glide"));
    }
  }

  function touch(s,x,w,y,left,right) {
    const contacts=[[285,315,x+w*left,y],[337,360,x+w*right,y],
                    [412,420,s.w/2+163,1619],[502,510,s.w/2+163,1619]];
    for (const [begin,end,cx,cy] of contacts) {
      if(s.frame<begin || s.frame>end+16)continue;
      s.use("ui.gesture",{from:[[cx,cy]],p:1,radius:begin>=412?28:65,accent:ORANGE,
         pressure:s.at(begin,7,"release")-s.at(end,6,"smooth"),release:s.at(end,16),
         ink:begin>=412?ORANGE:CHALK,fill:"rgba(255,245,224,.23)"});
    }
  }

  function edit(s,take,head,tail,mark) {
    const f=s.frame, c=s.c, length=take.length, count=tail-head;
    const begin=s.at(255,28,"glide"), end=s.at(625,31,"glide");
    const {tall}=s, {screen}=recorderView(s), unit=screen.w/1104;
    const panel=begin*(1-end), inset=tall?84:158;
    const x=mix(screen.x+65*unit,inset,panel), w=mix(970*unit,s.w-2*inset,panel);
    const y=mix(screen.y+203*unit,tall?880:542,panel);
    const h=mix(151*unit,tall?464:345,panel), floor=mix(4*unit,6,panel);
    const height=tall?586:444, top=y-height/2, base=tall?1314:919;
    const left=s.at(292,24,"glide")*head/length;
    const right=mix(1,tail/length,s.at(344,17,"glide"));
    const close=s.at(420,31,"glide");
    const step=w/mix(length,count,close);
    const start=x-head*step*close;
    const trimmed=take.slice(head,tail);
    const flying=layer=>layer.at(514,43,"glide")-layer.at(607,37,"glide");
    const boxPaint=()=>{
      s.fill(DARK);
      if(f<282 || f>621){
        const saved=f>=620;
        const display=recorderDisplay(saved?660:254,saved?trimmed:take,false);
        s.scope(()=>{
          c.globalAlpha*=1-s.at(255,16,"sine")+s.at(632,24,"sine");
          c.drawImage(display,screen.x,screen.y,screen.w,screen.h);
        });
      }
      s.scope(()=>{
        if(f<540 || f>618) {
          s.scope(()=>{
            c.globalAlpha*=s.at(264,14,"smooth")*(1-s.at(511,19,"smooth"));
            s.line(x,y,x+w,y,"#35393b",2);
          });
        }
        // Push the two trimmings down and away before opening the remaining phrase.
        if(f<450) {
          const depart=s.at(420,21,"smooth");
          const paint=i=>{
            if(i+.5<left*length || i+.5>right*length) return "#665a54";
            if(tall && f>=365 && f<403 && i>=head && i<tail) {
              // A pair of light fronts run in from the grips as the mobile ruler closes.
              const u=(i-head+.5)/count, q=Math.min(u,1-u);
              const a=Math.exp(-(((q-mix(-.12,.74,s.at(365,38,"sine")))/.078)**2));
              return "rgb(255,"+Math.round(100+109*a)+","+Math.round(44+120*a)+")";
            }
            return ORANGE;
          };
          for (const [a,b,dir] of [[0,head,-1],[head,tail,0],[tail,length,1]]) {
            s.scope(()=>{
              if(dir) {
                c.translate(depart*dir*100,depart*140);
                c.globalAlpha*=1-depart;
              }
              s.use("ui.waveform",{p:1,peaks:take,first:a,last:b,
                x:start+a*step,y,w:(b-a)*step,h,gap:.38,color:paint,floor});
            });
          }
        }else{
          const energy=s.peaks.length ? s.use("audio.pulse",{release:8}) : 0;
          // The portrait score rolls onto its long axis before the reprise.
          const play=layer=>{
            const open=flying(layer);
            const span=tall?mix(w,1628,open):w, phase=(layer.frame-538)/100;
            layer.c.translate(x+w/2,y);
            if(tall)layer.c.rotate(-Math.PI*.5*open);
            layer.use("audio.reeds",{x:-span/2,y:0,w:span,h:tall?mix(h,367,open):h,
                peaks:trimmed,color:ORANGE,open,floor,p:clamp(phase),phase,energy});
          };
          if(tall && ((f>=518 && f<554)||(f>=611 && f<641)))
            s.use("fx.shutter",{samples:9,exposure:.38,content:play});
          else play(s);
        }
      });
      if (f>535) return;
      const ui=s.at(tall?274:272,tall?12:14,"sine")*(1-s.at(509,25,"smooth"));
      s.scope(()=>{
        c.globalAlpha*=ui;
        c.translate(0,-54*(1-ui));
        const titleY=tall?214:159, titleX=tall?s.w/2-80:x+87;
        mark(s,titleX-82,titleY-20,1.27,ORANGE);
        s.scope(()=>{
          c.globalAlpha*=1-s.at(424,11,"smooth");
          s.text("Take 01",titleX,titleY,{id:"take",size:67,color:CHALK,weight:500,tracking:-.035});
        });
        s.use("type.mask",{start:437,frames:23,id:"clip",text:"Cut 01",
          x:titleX,y:titleY,size:67,color:CHALK,weight:500,tracking:-.035});
        const time=clock(Math.round(mix(length,count,close)));
        s.text(time,tall?s.w/2:x+w,tall?385:157,{id:"duration",size:tall?126:57,
               color:CHALK,font:s.theme.mono,align:tall?"center":"right",tracking:-.048});
        s.scope(()=>{
          c.globalAlpha*=1-s.at(418,11,"smooth")+s.at(441,12,"smooth");
          const n=f<436?length:count;
          for(let i=0;i<=n;i+=3) {
            const sec=i%30===0;
            const u=x+w*i/n;
            s.line(u,top-8,u,top-(sec?32:i%15===0?26:20),sec?GREY:"#535759",sec?3:2);
            if(sec)s.text("0"+i/30,u,top-57,{id:"sec-"+i,align:"center",
              size:tall?42:34,color:GREY,font:s.theme.mono});
          }
        });
      });
      const select=s.at(275,11,"release")*(1-s.at(420,19,"glide"));
      s.scope(()=>{
        c.globalAlpha*=select;
        // After the second release, measure the retained time before committing to Trim.
        if(tall && f>=365) s.scope(()=>{
          const reach=s.at(365,28,"sine"), n=s.at(380,20,"sine");
          const start=x+w*left, stop=x+w*right, y=top+height+37, mid=(start+stop)/2;
          c.globalAlpha*=s.at(365,8,"sine");
          for(const [edge,dir] of [[start,1],[stop,-1]]) {
            s.line(edge,y-14,edge,y+14,ORANGE,4);
            s.line(edge,y,mix(edge,mid-dir*109,reach),y,ORANGE,4);
          }
          c.globalAlpha*=n;
          s.text((count/s.plan.fps).toFixed(2)+" s",mid,y+16-20*(1-n),
            {size:46,font:s.theme.mono,align:"center",tracking:-.045,color:ORANGE,id:"span"});
        });
        const selection=[left,right];
        s.use("ui.trim",{p:1,x,y:top,w,h:height,to:selection,
          color:CHALK,handle:tall?42:29,line:3,tint:.045,grip:DARK});
        for(const [i,q] of selection.entries()){
          const edge=x+i*w;
          bracket(s,edge+(i?-16:16),base-(tall?20:14),i?-1:1,CHALK,4);
          s.text(clock(Math.round(length*q)),edge+(i?-51:51),base,{
            size:tall?57:42,font:s.theme.mono,color:CHALK,align:i?"right":"left",id:i?"out":"in"});
        }
      });
      s.scope(()=>{
        c.globalAlpha*=ui*(1-s.at(425,11,"sine")+s.at(450,16,"sine"));
        c.translate(0,(1-ui)*72);
        const press=[420,510].reduce((sum,t)=>sum+s.at(t-4,5,"smooth")-s.at(t,8,"sine"),0);
        action(s,press,f>=440);
      });
      if(f>=443) s.scope(()=>{
        c.globalAlpha*=s.at(469,12,"smooth")*(1-s.at(510,11,"smooth"));
        c.strokeStyle=ORANGE;c.lineCap="round";c.lineJoin="round";c.lineWidth=7;
        c.translate(tall?s.w/2-112:x,base-20);
        c.beginPath();c.moveTo(0,0);c.lineTo(17,16);c.lineTo(50,-18);c.stroke();
        s.text("Saved",75,19,{size:48,weight:500,color:CHALK,id:"saved"});
      });
      s.scope(()=>{
        c.globalAlpha*=s.at(267,15,"smooth");
        if(tall)touch(s,x,w,y,left,right);
        else cursor(s,x,w,left,right);
      });
    };
    s.use("cut.match",{from:screen,p:panel,content:boxPaint});
  }
  globalThis.editTake=edit;
})();

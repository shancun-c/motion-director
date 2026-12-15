/* 《日织》视觉手记 / 1920 × 1080 / 30 fps
   所有素材由 plan.assets 解码。画面箭头以原片球心和绿色像素重心为准。
   全部时间均为绝对帧号，位置以 1920 × 1080 为设计坐标。 */
(() => {
  'use strict';
  const {mix,TAU} = MD;
  const {PI,cos,sin,hypot} = Math;
  const black='#0c0f11', white='#f6f5ee', red='#ff492f';
  const sans='"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  const pictureHeight=882;
  const lenses = Object.fromEntries(Object.entries(FIELD_TRACKS).map(([id,rows])=>
    [id,rows.map(r=>r.slice(0,4))]));
  const letter=(id,text,x,y,size,opts={})=>({id,text,x,y,size,font:sans,weight:600,color:white,...opts});
  const alpha=(s,a,draw)=>{if(a>0)s.scope(c=>{c.globalAlpha*=a; draw(c);});};
  function oval(c,x,y,rx,ry,turn,ink,width=2){
    c.beginPath();c.ellipse(x,y,rx,ry,turn,0,TAU);
    c.strokeStyle=ink;c.lineWidth=width;c.stroke();
  }
  function logo(s,x,base,word){
    s.scope(c=>{
      c.translate(x+34,base-16);
      for(let n=-1;n<=1;n++)oval(c,n*14,0,13.5,23,.38,n===-1?red:white,3.6);
    });
    s.reserve('imprint',x,base-43,70,55);
    const opts=letter('imprint-name',word,x+102,base,38,{tracking:.07,weight:500});
    s.text(word,opts.x,opts.y,opts);
  }
  // A small independent line drawing on the title page. It is not a measurement.
  function emblem(s,x,y,side,t){
    const c=s.c;
    s.scope(()=>{
      c.translate(x,y);
      for(let i=0;i<16;i++){
        const q=i/15-.5;
        const a=q*2.6+(1-side)*t*.55;
        const rx=mix(67,34,side);
        const ry=90+15*sin(q*TAU+t);
        const px=q*477*side;
        const py=sin(q*TAU+t)*13*side;
        const theta=mix(a,.15*cos(q*PI+t),side);
        oval(c,px,py,rx,ry,theta,i===0?red:white,i===0?5.5:2.1);
      }
      s.circle(-239*side,0,12,red);
    });
  }
  function cover(s){
    const part=s.at(0,32,'glide');
    const divider=mix(858,750,part);
    s.image('cover',{x:divider,y:0,w:1920-divider,h:1080,focus:[.45,.5]});
    const blade=5+29*sin(PI*part);
    s.rect(divider-blade,0,blade,1080,red);
    logo(s,121,127,'观察手记');
    s.use('type.track',{...letter('cover-title',s.plan.title,357,478,300,{weight:800,align:'center',maxWidth:613}),
      start:0,frames:32,from:.064,tracking:-.058});
    s.use('type.mask',{...letter('cover-deck',s.plan.subtitle,127,615,67,{weight:500,tracking:.09}),start:7,frames:17});
    emblem(s,376,859,.21+.79*s.at(0,66,'sine'),s.time*1.75);
  }
  function direction(s,id,rect){
    const n=s.frame-72;
    const u=s.at(79,14,'smooth')*(1-s.at(159,15,'smooth'));
    if(u<=0)return;
    const p=s.at(92,21,'glide');
    const [,bx,by,,gx,gy]=FIELD_TRACKS[id][n];
    // The visible viewport clips the source. Follow the uncropped source rectangle.
    const start=rect.project(0,0), end=rect.project(1,1);
    const full={x:start.x,y:start.y,w:end.x-start.x,h:end.y-start.y};
    const target=rect.project(gx,gy,20);
    s.use('shape.follow',{keys:lenses[id],...full,p:n/119,content:ball=>{
      const a=target.x-ball.x,b=target.y-ball.y,span=hypot(a,b);
      const radius=ball.d*.5+12;
      const center=rect.project(bx,by,radius+4);
      if(!center.visible || !target.visible)throw Error('Clipped tracking guide at '+s.frame);
      if(hypot(center.x-ball.x,center.y-ball.y)>.001)throw Error('Incorrect guide pose');
      s.reserve('ball-'+id,-radius,-radius,2*radius,2*radius);
      alpha(s,u,c=>{
        c.rotate(Math.atan2(b,a));
        for(const tone of [0,1]){
          const ink=tone?white:'#1e1e19b0';
          c.beginPath();c.arc(0,0,radius,.19,.19+u*(TAU-.38));
          c.lineWidth=tone?3:6;c.strokeStyle=ink;c.stroke();
          if(!p||span<radius+22)continue;
          s.use('shape.pen',{p,points:[[radius+4,0],[span,0]],width:tone?4:8,color:ink,
            nib:tip=>{
              c.beginPath();c.moveTo(tip.x-16,-12);c.lineTo(tip.x,0);c.lineTo(tip.x-16,12);
              c.lineWidth=tone?4:8;c.strokeStyle=ink;c.stroke();
            }});
        }
      });
    }});
  }
  function views(s){
    const left=s.image('landscape',{x:0,y:0,w:1288,h:pictureHeight,focus:[.5,.5]});
    const right=s.image('portrait',{x:1296,y:0,w:624,h:pictureHeight,focus:[.5,.55]});
    direction(s,'landscape',left);direction(s,'portrait',right);
    for(const [id,str,x] of [['side-heading','侧看',100],['top-heading','俯看',1368]]){
      s.use('type.mask',{...letter(id,str,x,117,49,{tracking:.05}),start:72,frames:12});
    }
  }
  // The projection detail reuses this very frame. The red rectangle and the
  // destination image refer to the same 312 × 441 source pixels.
  function shadow(s){
    const spread=s.at(209,30,'glide');
    const on=s.at(200,12,'sine')*(1-s.at(287,8,'sine'));
    const crop={x:820,y:605,w:312,h:441};
    const side={x:0,y:0,w:1288,h:pictureHeight};
    s.use('cut.match',{p:spread,from:{x:0,y:0,w:1920,h:pictureHeight},to:side,content:box=>{
      const b=s.image('light',{...box,focus:[.43,.87]});
      const top=b.project(crop.x/1920,crop.y/1080,2);
      const bottom=b.project((crop.x+crop.w)/1920,(crop.y+crop.h)/1080,2);
      if(!top.visible || !bottom.visible)throw Error('Clipped shadow detail at '+s.frame);
      const {x,y}=top,w=bottom.x-x,h=bottom.y-y;
      alpha(s,on,c=>{
        c.lineWidth=4;c.strokeStyle=red;
        c.strokeRect(x,y,w,h);
        s.line(x+w,y+h*.5,x+w+spread*(box.w-x-w),y+h*.5,red,3);
      });
    }});
    if(spread>0){
      const source=s.asset('light');
      const x=mix(1920,1296,spread);
      s.scope(c=>{
        c.beginPath();c.rect(x,0,1920-x,pictureHeight);c.clip();
        c.drawImage(source,crop.x,crop.y,crop.w,crop.h,x,0,624,882);
      });
      s.rect(x-8,0,8,pictureHeight,red);
    }
  }
  function axis(s){
    if(s.frame<305)shadow(s);
    const p=s.at(294,12,'glide');
    const h=mix(pictureHeight,1080,s.at(380,21,'sine'));
    s.scope(c=>{
      c.beginPath();c.rect(0,0,1920,h);c.clip();
      s.use('cut.iris',{x:960,y:pictureHeight/2,p,rim:6,color:red,content:()=>{
        s.image('axis',{x:0,y:0,w:1920,h,focus:[.5,.5]});
      }});
    });
  }
  function eye(s){
    const x=mix(1090,1152,s.at(402,26,'glide'));
    s.image('eye',{x:0,y:0,w:x,h:1080,focus:[.5,.5]});
    s.rect(x,0,6,1080,red);
    logo(s,1250,129,'日织');
    s.use('type.mask',{...letter('end-a','一排环，',1240,430,151,{weight:800,tracking:-.035}),start:402,frames:14});
    s.use('type.mask',{...letter('end-b','一只眼。',1240,630,151,{weight:800,tracking:-.035}),start:406,frames:14});
    emblem(s,1532,854,1-s.at(402,55,'sine'),(s.frame-402)*.036);
  }
  const shots={cover,views,light:shadow,axis,eye};
  globalThis.drawFrame=s=>{
    s.fill(black);
    s.c.lineJoin='round';s.c.lineCap='round';
    shots[s.shot.id](s);
  };
})();

/* 芽历 · 窗边。画面设计坐标 840 × 980，(0,0) 在照片中心。
   g 是从第一天 0 到第四天 3 的连续展叶进度。每根叶柄都锚定在茎节上。
   相册沿用同一棵植物和同一个光源，给每一张照片锁定拍摄时刻。 */
(() => {
  'use strict';
  const {mix:M,clamp:C,ease,noise:N,TAU} = MD;
  const {PI,cos,sin} = Math;
  const green = '#123f2d';
  const smooth = t => ease.smooth(C(t));
  function layer(c, paint) { c.save(); paint(); c.restore(); c.beginPath(); }
  function brush(c,p,fill,stroke,width=1) {
    const path=typeof p==='string'?new Path2D(p):p;
    if(fill) { c.fillStyle=fill; c.fill(path); }
    if(stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(path); }
    return path;
  }
  function gradient(c, x,y,X,Y, ...colors) {
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function ellipse(c,x,y,a,b,col,angle=0){
    if(a<=0||b<=0)return;
    c.beginPath(); c.ellipse(x,y,a,b,angle,0,TAU); c.fillStyle=col; c.fill();
  }
  function star(c,x,y,r,col) {
    if(r<.1)return;
    layer(c,()=>{
      c.translate(x,y); c.scale(r,r);
      brush(c,'M0 -1 C.09 -.23 .22 -.09 .8 0 Q.08 .08 0 1 Q-.08 .08 -.8 0 Q-.08 -.08 0 -1',col);
    });
  }
  let grain;
  function print(c,alpha=.092) {
    if(!grain){
      const tile=document.createElement('canvas');
      tile.width=tile.height=313;
      const ct=tile.getContext('2d'),im=ct.createImageData(313,313);
      for(let i=0;i<313*313;i++){
        const l=(N(i,42)+N(i,712))*126; im.data.set([l,l,l,255],4*i);
      }
      ct.putImageData(im,0,0); grain=c.createPattern(tile,'repeat');
    }
    layer(c,()=>{
      c.globalAlpha*=alpha;
      c.globalCompositeOperation='overlay';
      c.fillStyle=grain; c.fillRect(-900,-1500,3000,3700);
    });
  }
  function dew(c,x,y,r,glow){
    layer(c,()=>{
      c.translate(x,y); c.scale(r/18,r/18);
      ellipse(c,3,6,17,15,'#002b204d');
      ellipse(c,0,0,18,17,gradient(c,0,-14,5,16,'#f7ffe2aa','#c4e77a54','#284e3444','#f3ffbf'));
      ellipse(c,-6,-8,7,3.4,'#ffffea',-.62);
      ellipse(c,6,7,2.6,2.2,'#f6ffc2');
      star(c,-11,-11,glow*25,'#fffddd');
    });
  }
  // Both faces are filled separately along a single curved midrib.
  const tones=[
    ['#0b5639','#219454','#94c83f','#103e32','#157042','#74aa38'],
    ['#19743f','#6eb62e','#c0da44','#065637','#36923b','#99bd31'],
    ['#468e31','#b3d837','#e7ec6a','#0f693b','#77b830','#c2d637']
  ];
  function leaf(c,{x,y,side=1,len,w,angle,bend,tone=0,open=1,drop=0,glow=0,seed=3}){
    if(open<.003)return;
    layer(c,()=>{
      c.translate(x,y); c.scale(side,1); c.rotate(angle);
      c.scale(open,open*(.45+.55*open));
      const col=tones[tone];
      const mid=t=>bend*sin(PI*t)-w*.07*sin(2*PI*t);
      const width=t=>w*Math.pow(Math.max(0,sin(PI*t)),.72)*(1.17-.38*t)*(1+.018*sin(13*PI*t));
      const point=(t,v)=>[len*t,mid(t)+width(t)*v];
      for(const sign of [1,-1]){
        const p=new Path2D();
        p.moveTo(0,0);
        for(let i=1;i<=52;i++){
          const t=i/52;
          p.lineTo(...point(t,sign*(sign===1?.82:1)));
        }
        for(let i=52;i>=0;i--)p.lineTo(...point(i/52,0));
        p.closePath();
        const j=sign===1?3:0;
        brush(c,p,gradient(c,0,w,len,-w,col[j],col[j+1],col[j+2]));
        layer(c,()=>{
          c.clip(p);
          for(let k=0;k<8;k++) {
            const a=.045+k*.103+(sign===1?.022:0);
            const b=Math.min(1,a+.25-.1*a);
            const vein=new Path2D();
            vein.moveTo(...point(a,0));
            vein.bezierCurveTo(...point(a+.075,sign*.04),...point(b-.08,sign*.67),...point(b,sign*.96));
            brush(c,vein,null,sign===1?'#a9e88461':'#e8f89a88',Math.max(.8,2.6-1.5*a));
          }
          for(let k=0;k<20;k++){
            const t=N(k,seed+15),v=sign*(.15+N(k,seed+21)*.9);
            const [X,Y]=point(t,v);
            ellipse(c,X,Y,1+N(k,seed)*1.5,1.3,'#fffec327');
          }
        });
      }
      const rib=new Path2D(); rib.moveTo(0,0);
      for(let i=1;i<51;i++) rib.lineTo(...point(i/51,-.033*(1-i/51)));
      for(let i=50;i>=0;i--) rib.lineTo(...point(i/51,.044*(1-i/51)+.011));
      brush(c,rib,'#e4ec8c');
      if(drop>0) dew(c,...point(.67,-.38),drop,glow);
    });
  }
  function stem(c,d,w){
    brush(c,d,null,'#176239',w);
    layer(c,()=>{ c.translate(-w*.21,0); brush(c,d,null,'#6fac2e',w*.44); });
    layer(c,()=>{ c.translate(-w*.32,0); brush(c,d,null,'#c0db57',w*.09); });
  }
  function sprout(c,g,f){
    const wave=sin(f*.071),wind=sin(f*.057+.47);
    const b=smooth(g/1.05),d=smooth(g-1),e=smooth(g-2);
    const pulse=phase=>Math.pow(Math.max(0,cos((f-phase)*.12)),8);
    const x=-14+3*wind-14*b, y=72-42*b-19*d-10*e;
    const X=x+(72+5*wind)*b, Y=y-(127+17*d+12*e)*b;
    const u=X-(90-6*wave)*d,v=Y-(93+15*e)*d;
    const tipX=u+(40+10*wind)*e,tipY=v-80*e;
    c.lineCap='round'; c.lineJoin='round';
    stem(c,'M0 205 C 25 151 -36 '+(y+64)+' '+x+' '+y,19+g*2);
    if(b)stem(c,'M'+x+' '+y+' C '+x+' '+(y-55*b)+' '+(X+4*b)+' '+(Y+68*b)+' '+X+' '+Y,16+2*g);
    if(d)stem(c,'M'+X+' '+Y+' C '+X+' '+(Y-54*d)+' '+(u-5*d)+' '+(v+42*d)+' '+u+' '+v,15);
    if(e)stem(c,'M'+u+' '+v+' Q '+u+' '+(v-52*e)+' '+tipX+' '+tipY,10);
    // The first cotyledons unfold horizontally as true leaves lift above them.
    leaf(c,{x:x+3,y:y-1,side:1,len:215+56*b+22*d,w:70+12*b,angle:-.65+.74*b+.16*d+.029*wave,
      bend:-35-16*b,tone:1,drop:14,glow:pulse(8)});
    leaf(c,{x,y,side:-1,len:218+51*b+10*d,w:67+13*b,angle:-.40+.37*b+.1*e-.025*wind,
      bend:-37-9*b,tone:0,seed:22});
    leaf(c,{x:X,y:Y,side:-1,len:247+90*d,w:61+12*d,angle:-1.33+.64*b+.74*d-.04*wave,bend:-23-12*d,
      open:b,tone:1,seed:66,drop:15,glow:pulse(34)});
    leaf(c,{x:X,y:Y,side:1,len:237+36*d,w:68+13*d,angle:-1.4+1.17*b+.21*d+.025*wave,bend:-32-8*d,
      open:b,tone:0,seed:43});
    leaf(c,{x:u,y:v,side:1,len:209+28*e,w:62+5*e,angle:-1.43+.83*d+.49*e+.045*wind,bend:-28,
      open:d*(.72+.28*e),tone:1,seed:32,drop:11,glow:pulse(89)});
    leaf(c,{x:u,y:v,side:-1,len:197+35*e,w:56+5*e,angle:-1.31+.86*d+.16*e-.04*wave,bend:-35,
      open:d*(.78+.22*e),tone:2,seed:75});
    leaf(c,{x:tipX,y:tipY,side:1,len:110,w:33,angle:-1.19+.36*e+.07*wave,bend:-19,open:e,tone:2,seed:17});
    leaf(c,{x:tipX,y:tipY,side:-1,len:79,w:24,angle:-1.11+.42*e-.06*wind,bend:-8,open:e,tone:1,seed:17});
  }
  function soil(c){
    ellipse(c,0,203,194,45,'#102b65');
    ellipse(c,0,203,181,36,'#593328');
    ellipse(c,-13,200,168,29,'#7a4530');
    for(let i=0;i<83;i++){
      const r=Math.sqrt(N(i,78)),a=TAU*N(i,114);
      ellipse(c,167*r*cos(a)-2,200+27*r*sin(a),3+9*N(i,87),2+5*N(i,18),
        ['#60351e','#ac6939','#4a2722','#90532c','#d59a52'][i%5],.5-N(i,11));
    }
  }
  function pot(c){
    // A cobalt glaze with curved, hand-painted sunbursts.
    const body=brush(c,'M-177 230 L-145 368 Q-135 406 0 407 Q135 406 145 368 L177 230 Z',
      gradient(c,-170,0,173,6,'#4d8ddc','#376dd0','#254eb2','#17378a','#101f59'));
    layer(c,()=>{
      c.clip(body);
      for(let i=-2;i<=2;i++){
        const a=i*.61;
        layer(c,()=>{
          c.translate(163*sin(a),330-25*(1-cos(a))); c.scale(cos(a),1); c.rotate(-a*.14);
          for(let k=0;k<10;k++){
            c.rotate(TAU/10);
            ellipse(c,0,-23,5,11,'#fff4ce');
          }
          ellipse(c,0,0,10,10,'#ffbc48');
        });
      }
      brush(c,'M-168 246 Q0 305 168 246',null,'#0d22587d',15);
      brush(c,'M-153 359 C-134 410 134 410 153 359',null,'#0b235884',8);
      brush(c,'M-151 269 L-136 341',null,'#a3ddfd53',6);
    });
    brush(c,'M-194 201 C-177 249 177 249 194 201 L191 239 C174 285 -174 285 -191 239 Z',
      gradient(c,-194,0,194,0,'#437dd9','#729ee4','#2453b8','#17348e','#102568'));
    brush(c,'M-194 201 C-177 249 177 249 194 201',null,'#acc6e7',5.5);
    brush(c,'M-183 207 C-176 227 -109 233 -75 234',null,'#e3eff8',3.5);
  }
  // The window projection and leaf shadows drift more slowly than the plant.
  function sunlight(c,f,g,open){
    const shift=16*sin(.029*f)+g*8;
    const horizon=245;
    c.fillStyle=gradient(c,-200,-780,300,350,'#fff4b9','#ffe98a','#ffc152','#e99439');
    c.fillRect(-720,-1100,1440,1500);
    layer(c,()=>{
      c.translate(shift,0);
      c.transform(1,0,.48,1,0,0); c.fillStyle='#fff5ad4a';
      c.fillRect(-720,-1100,387,1400); c.fillRect(-283,-1100,521,1400);
      c.fillRect(277,-1100,452,1400);
      c.fillStyle='#dc823121'; c.fillRect(-750,-216,1500,45);
    });
    // A warm halo is part of the illustration, under the foliage.
    const halo=c.createRadialGradient(-165,-228,85,-165,-228,470);
    halo.addColorStop(0,'#ffffae6b'); halo.addColorStop(1,'#ffef9200');
    ellipse(c,-165,-228,472,472,halo);
    layer(c,()=>{
      c.translate(500+shift*.6,-430); c.rotate(.035*sin(f*.034));
      const shadow='#92622c20';
      brush(c,'M0 0 Q-51 240 -254 610',null,shadow,12);
      for(let j=0;j<5;j++){
        const x=-24-42*j,y=103+119*j;
        ellipse(c,x-31,y-50,88,25,shadow,.95);
        ellipse(c,x+50,y-11,96,26,shadow,-.32);
      }
    });
    c.fillStyle=gradient(c,-250,242,0,672,'#fff5bd','#ffd66a','#f1ab49');
    c.fillRect(-750,horizon,1500,790);
    const hard='#a2542c4a';
    brush(c,'M-105 382 Q-92 352 50 338 L622 245 L730 308 L77 405 Q-72 414 -105 382',hard);
    ellipse(c,16,389,160,24,'#82412677');
    ellipse(c,-5,389,125,21,'#532c3266');
    for(let i=0;i<24;i++){
      const x=-450+N(i,91)*900+9*sin(f*.05+i),y=-495+N(i,61)*638+12*cos(f*.04+i);
      ellipse(c,x,y,1+N(i,36)*3,1+N(i,36)*3,'#fffbd2a6');
    }
  }
  function garden(c,g,time,open=0){
    layer(c,()=>{
      sunlight(c,time,g,open);
      soil(c); sprout(c,g,time); pot(c);
    });
  }
  globalThis.Yali = Object.freeze({garden,star,ellipse,brush,gradient,print,layer,green});
})();

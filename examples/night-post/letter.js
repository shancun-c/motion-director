/* Paper coordinates. The 528 × 297 landscape on the postage stamp is centered at zero. */
(() => {
  "use strict";
  const {mix,noise,TAU,clamp,PI,sin,cos,range,tween,inks,box,oval,disk,path,poly,line,ring,
         grad,down,halo,sheet,plate,ridge,wing}=Post;
  const ink="#163052",scarlet="#c02b20",warm="#fff1c8",red="#d33625",coal="#291827";
  const left=-1280,top=-314,width=1660,height=920;
  function perf(){
    const shape=new Path2D();
    const x=-294,y=-179,w=588,h=399,r=5.75,n=28,m=19;
    shape.moveTo(x,y);
    for(let i=0;i<n;i++)shape.arc(x+(i+.5)*21,y,r,PI,0,true);
    shape.lineTo(x+w,y);
    for(let i=0;i<m;i++)shape.arc(x+w,y+(i+.5)*21,r,-PI/2,-PI*1.5,true);
    shape.lineTo(x+w,y+h);
    for(let i=0;i<n;i++)shape.arc(x+w-(i+.5)*21,y+h,r,0,-PI,true);
    shape.lineTo(x,y+h);
    for(let i=0;i<m;i++)shape.arc(x,y+h-(i+.5)*21,r,PI/2,-PI/2,true);
    shape.closePath();return shape;
  }
  const edge=perf();
  function print(c,text,x,y,size,color=ink,align="left",tracking=0){
    c.save();c.font='400 '+size+'px "MD_local_post"';c.textAlign=align;
    c.letterSpacing=tracking+"px";c.textBaseline="alphabetic";c.fillStyle=color;c.fillText(text,x,y);
    c.restore();
  }
  function stamp(c,picture){
    c.save();
    c.fillStyle="#fff9df";
    c.shadowColor="#3e161199";c.shadowBlur=7;c.shadowOffsetX=2;c.shadowOffsetY=5;
    c.fill(edge);c.restore();
    box(c,-275,-159,550,360,ink);
    box(c,-272,-156,544,354,"#f9f4d3");
    box(c,-266,-150.5,532,301,ink);
    c.drawImage(picture,-264,-148.5,528,297);
    print(c,"NIGHT POST",-245,188,31,ink,"left",4.03);
    print(c,"夜邮",55,188,32,ink,"center",6);
    line(c,140,154,140,194,ink,2.4);
    print(c,"24",254,190,42,ink,"right",2);
    wing(c,-15,175,.29,ink,warm);
  }
  function strike(c,k=1){
    c.save();c.rotate(.071);
    c.globalCompositeOperation="multiply";c.globalAlpha*=k*.924;
    c.lineJoin="round";
    for(const [r,w] of [[154,7],[141,2],[106,4]])ring(c,0,0,r,scarlet,w);
    for(let i=0;i<36;i++){
      if(i%9===0)continue;
      c.save();c.rotate(TAU*i/36);
      const w=i%3===0?5.4:2.6;
      line(c,0,-113,0,i%3===0?-135:-124,scarlet,w);c.restore();
    }
    for(let i=0;i<4;i++){
      c.save();c.rotate(PI/2*i);
      poly(c,[0,-138,4,-128,14,-123,4,-119,0,-110,-4,-119,-14,-123,-4,-128],scarlet);
      c.restore();
    }
    line(c,-99,-35,99,-35,scarlet,5);
    line(c,-97,44,97,44,scarlet,5);
    print(c,"夜邮",2,-45,48,scarlet,"center",7);
    print(c,"24",2,34,83,scarlet,"center",7);
    print(c,"NIGHT POST",1,76,21,scarlet,"center",1.85);
    for(const x of [-76,76]){
      disk(c,x,4,6,scarlet);
      line(c,x-12,4,x+12,4,scarlet,3);line(c,x,-7,x,15,scarlet,3);
    }
    c.lineWidth=6;c.strokeStyle=scarlet;
    for(let i=0;i<4;i++){
      const y=-58+i*38;
      c.beginPath();c.moveTo(-566,y);
      for(let j=0;j<4;j++){
        const x=-566+j*101;
        c.bezierCurveTo(x+42,y-31,x+69,y+29,x+101,y-2);
      }
      c.stroke();
    }
    c.restore();
  }
  function stripes(c,length){
    for(let i=-1;i<length/72+1;i++){
      const x=i*72;
      poly(c,[x-19,0,x+24,0,x+6,33,x-37,33],i%2?"#c92d20":"#183968");
    }
  }

  // A fountain pen salutation. Curves and crossings are drawn here in full.
  function address(c){
    c.save();c.translate(-830,431);c.rotate(-.038);
    c.strokeStyle=ink;c.lineCap="round";c.lineJoin="round";
    path(c,"M-10 -64C-6 -148 115 -109 181 -121C230 -130 222 -166 173 -145 M110 -112C98 -82 28 66 54 71C71 73 95 1 99 -43 M94 -16C136 -70 178 -68 162 -26C150 4 103 16 113 -20C126 -57 154 -60 154 -44C151 -19 211 -44 227 -56",null,ink,5);
    path(c,"M212 -82C245 -133 386 -184 353 -117C325 -60 261 70 267 28C270 7 329 -117 362 -143C375 -155 346 -4 359 9C366 16 440 -165 501 -173C536 -178 493 -122 458 -119 M412 -32C446 -65 477 -87 465 -61C446 -23 417 24 461 -5C512 -39 526 -72 519 -54L493 -2C511 -31 551 -79 565 -70C578 -61 532 12 569 -8C599 -25 632 -84 663 -74C692 -64 625 18 610 -2C594 -26 669 -102 679 -69C650 -8 663 -5 711 -30C739 -43 772 -61 798 -38",null,ink,6);
    oval(c,483,-105,5,10,ink,.56);
    path(c,"M178 103C336 52 615 34 833 29C876 28 916 34 885 47C861 57 781 55 716 49",null,ink,3.5);
    c.restore();
  }
  function stationery(c){
    box(c,left,top,width,height,grad(c,-1020,-315,168,631,"#f4cc90","#ffeac0","#efb973"),5);
    c.save();c.clip();
    for(const [x,y,a] of [[left,top,0],[380,top,PI/2],[380,606,PI],[left,606,-PI/2]]){
      const l=a===0||a===PI?width:height;
      c.save();c.translate(x,y);c.rotate(a);stripes(c,l);
      line(c,0,42,l,42,"#a9683980",1.4);c.restore();
    }
    // Paper fibers and occasional pinholes stay attached to the stock.
    for(let i=0;i<12510;i++){
      const x=range(left,380,i,24),y=range(top,606,i,73),k=noise(i,72)**3;
      line(c,x,y,x+5*k,y+range(-3,3,i,84),i%3?"#71381120":"#fff9cc66",range(.35,1.25,i,68));
    }
    for(let i=0;i<600;i++){
      const x=range(left,380,i,778),y=range(top,606,i,668);
      disk(c,x,y,noise(i,55)*1.41,"#8b4f204f");
    }
    c.restore();
    wing(c,-1119,-198,.83,ink,warm);
    print(c,"夜邮",-1065,-172,65,ink,"left",5);
    print(c,"NIGHT POST",-1192,-135,27,ink,"left",6.95);
    line(c,-1194,-112,-912,-112,ink,3);
    c.save();c.translate(-1175,349);
    for(let i=0;i<6;i++){
      box(c,0,i*18,109-i*8,4,"#aa643d");
    }
    c.restore();
    address(c);
  }
  function letter(c,picture,marked=true){
    c.save();
    c.shadowColor="#160b19b0";c.shadowBlur=44;c.shadowOffsetY=26;c.shadowOffsetX=17;
    box(c,left,top,width,height,"#b9773c",6);
    c.restore();
    c.drawImage(plate("paper",width,height,g=>{g.translate(-left,-top);stationery(g);}),left,top);
    stamp(c,picture);
    if(marked){
      c.save();c.translate(-377,77);strike(c);c.restore();
    }
  }
  Object.assign(Post,{letter,stamp,strike,print,edge});
})();

(() => {
  "use strict";
  const {mix,noise,TAU,clamp,PI,sin,cos,range,tween,inks,box,oval,disk,path,poly,line,ring,
         grad,down,halo,sheet,plate,ridge,wing,letter}=Post;
  function table(c){
    box(c,0,0,2170,1310,grad(c,104,101,1550,1075,"#763126","#451519","#843323","#562024"));
    for(let j=0;j<10;j++){
      const y=j*152;
      box(c,0,y,2180,152,down(c,y,y+152,"#fa993929","#61231700","#380d194c"));
      line(c,0,y,2180,y,"#2c1120",6);
      line(c,0,y+5,2180,y+5,"#bc5321",2);
      oval(c,range(160,2035,j,17),y+89,152,16,"#3d0c1819");
    }
    for(let i=0;i<1406;i++){
      const y=range(0,1300,i,421),x=range(-552,2180,i,48);
      const w=range(9,682,i,50),a=range(-22,22,i,27);
      oval(c,x,y,w,range(.34,2.2,i,57),i%3?"#39172243":"#f98d4032",a*.00034);
    }
    box(c,0,0,2170,1310,grad(c,366,81,1716,742,"#fff38b25","#ff7d1c22","#82161400"));
  }
  function seal(c){
    // Turned brass ferrule and a red enamel handle, seen almost end-on.
    c.save();c.rotate(.071);
    box(c,-584,-89,524,179,"#291126",19);
    box(c,-585,-95,500,171,"#9c491e",18);
    box(c,-591,-114,527,177,down(c,-115,60,"#ffe99a","#c56828","#864220","#dc902f","#67211b"),18);
    box(c,-573,-95,481,136,"#6b2218",15);
    box(c,-566,-91,478,129,down(c,-90,37,"#89351a","#9e4219","#883019"),13);
    for(const x of [-538,-204])for(const y of [-67,12]){
      disk(c,x,y,17,"#5f251c");disk(c,x-3,y-3,14,"#e09044");line(c,x-9,y+4,x+6,y-10,"#6d281b",4);
    }
    box(c,-498,-46,480,43,down(c,-47,-2,"#e79632","#ffd578","#bd5821","#7c3017"),10);
    c.restore();
    disk(c,0,0,186,"#32151b");
    disk(c,-3,-6,183,grad(c,-148,-131,157,127,"#572620","#e38a3d","#683021","#37122a","#a7632c"));
    disk(c,-5,-13,166,grad(c,-136,0,149,41,"#913e21","#ffe597","#dc873e","#69311e","#31152a","#e7813e"));
    disk(c,-5,-13,151,halo(c,-5,-10,155,"#30142c","#6a231d","#f49843"));
    disk(c,-5,-13,141,"#6a291c");ring(c,-5,-13,132,"#a14f2a",3);
    disk(c,-5,-13,116,halo(c,9,27,161,"#1b0b22","#512119","#a75829"));
    disk(c,-17,-56,109,grad(c,-75,0,91,9,"#f7af54","#7b301c","#34121e","#7c321c"));
    disk(c,-27,-98,150,halo(c,-77,-170,250,"#fa7130","#bd2a16","#800e19","#310a21","#7f111f"));
    oval(c,-85,-187,53,17,"#ffc47f6b",-.55);
    oval(c,-102,-174,22,7,"#ffe3afaa",-.61);
  }
  let fixedFrame;
  function portrait(s,crossing,f,frozen=false){
    if(frozen && fixedFrame===f)return plate("stamp-fixed");
    const face=plate(frozen?"stamp-fixed":"stamp-live",1920,1080,()=>{});
    const ctx=face.getContext("2d");
    const proxy=Object.assign(Object.create(s),{canvas:face,c:ctx,scale:1,frame:f,time:f/s.fps,
      w:1920,h:1080,boxes:[]});
    ctx.save();crossing(proxy,f);ctx.restore();
    if(frozen)fixedFrame=f;
    return face;
  }
  function opening(s,crossing){
    const {c,frame:f}=s;
    const slide=tween(f,0,23,"release"),enter=tween(f,52,98,"sine");
    const impact=f>=36?Math.exp(-(f-36)*.293)*cos((f-36)*1.15):0;
    const zoom=.935+.143*tween(f,0,68,"sine");
    const k=mix(zoom,1920/528,enter)*(1+.014*impact);
    const x=mix(1550-108*slide-24*tween(f,0,68),960,enter)+4*impact;
    const y=mix(709-300*slide+35*tween(f,0,68),540,enter)+8*impact;
    const a=mix(-.239+.141*slide,0,enter)+.003*impact;
    c.save();c.translate(-41,-120);c.rotate(.061);
    c.drawImage(plate("wood",2170,1310,table),0,0);
    c.restore();
    const picture=portrait(s,crossing,Math.max(72,f));
    c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);
    letter(c,picture,f>=36);
    c.restore();
    if(f>22 && f<51){
      const contact=({c,frame:t})=>{
        const lift=1-tween(t,23,36,"gather")+tween(t,39,51,"smooth");
        const ox=x+k*(-377*cos(a)-77*sin(a)),oy=y+k*(-377*sin(a)+77*cos(a));
        const u=ox+427*lift,v=oy-1045*lift;
        c.save();c.translate(u,v);c.scale(k*(1+.64*lift),k*(1+.64*lift));
        c.rotate(a+lift*.24);
        c.shadowColor="#210b18cc";c.shadowOffsetX=(26+139*lift)*s.scale;
        c.shadowOffsetY=(17+154*lift)*s.scale;c.shadowBlur=(14+lift*78)*s.scale;
        disk(c,0,0,186,"#23152b");c.shadowColor="transparent";
        seal(c);c.restore();
      };
      if((f>=29 && f<36) || (f>39 && f<49)){
        s.use("fx.shutter",{samples:7,exposure:.38,content:contact});
      }else contact(s);
    }
    if(enter<1){
      c.save();c.globalAlpha=1-enter;
      const x=614+f*1.7;
      box(c,0,0,1920,1080,grad(c,x-625,0,x+402,653,"#18081646",
        [.34,"#21102c44"],[.42,"#4e0f130a"],[.9,"#ffe2a01f"],"#ffae5519"));
      c.restore();
    }
  }
  Object.assign(Post,{table,opening,portrait});
})();

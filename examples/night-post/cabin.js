/* The sorting car. Keep the desk, glass and distant ridge on separate planes. */
(() => {
  "use strict";
  const {mix,noise,TAU,clamp,PI,sin,cos,range,tween,inks,box,oval,disk,path,poly,line,ring,
         grad,down,halo,sheet,plate,ridge,fir,cottage,table,letter,portrait,wing,light}=Post;
  const wine="#441923",dark="#1f0f20",mahogany="#76301e",honey="#df772e",brass="#f4bd59",
        gold="#ffdc79",bone="#ffeeb5",ink="#0c152b",sky="#142d63";
  function metal(c,x,u){
    return grad(c,x,0,u,0,"#602418","#cd6321","#ffe196","#d8651e","#732124","#371424","#a14d1e");
  }
  function screw(c,x,y,r){
    disk(c,x+1.5,y+3,r*1.14,dark);
    disk(c,x,y,r,down(c,y-r,y+r,"#ffe98c","#8a371b"));
    line(c,x-r*.65,y+r*.5,x+r*.65,y-r*.5,"#49201b",r*.33);
  }
  function lamp(c,t){
    // A brass oil lamp fixed to the shelf. Only its flame leans with the car.
    c.save();c.translate(284,782);
    oval(c,54,15,201,34,"#2c1221a1");
    path(c,"M-107 -74L-134 -19Q-144 18 0 23Q144 18 134 -19L107 -74Z",
      metal(c,-137,137),dark,4);
    oval(c,0,-15,134,22,mahogany);oval(c,0,-21,135,22,brass);
    path(c,"M-119 -24L-93 -127L91 -127L119 -24Q0 7 -119 -24Z",metal(c,-120,118),wine,3);
    for(let j=0;j<3;j++)oval(c,0,-82+6*j,108,15,j===1?"#ae5121":"#511820");
    oval(c,0,-100,101,19,dark);oval(c,0,-107,102,19,gold);
    for(const i of [-1,1]){
      c.save();c.scale(i,1);
      path(c,"M111 -66L140 -90L131 -303Q127 -333 97 -370L66 -412",null,dark,25);
      path(c,"M107 -63L136 -94L127 -300Q123 -330 93 -367L62 -409",null,honey,14);
      path(c,"M103 -67L132 -94L123 -300Q119 -329 89 -365L58 -409",null,gold,3.4);
      screw(c,129,-183,12);
      c.restore();
    }
    const fireX=6*sin(t*.29)+2*sin(t*.53),strength=.91+.04*sin(t*.48)+.05*cos(t*.76);
    const d="M-69 -433Q-46 -321 -81 -264C-129 -180 -84 -129 -54 -111Q-2 -99 54 -111C84 -129 129 -180 81 -264Q46 -321 69 -433Z";
    path(c,d,grad(c,-99,0,99,0,"#ef6c17","#ffc33e","#fff3b3","#ffbb28","#f77728"),wine,5);
    path(c,"M-44 -395Q-29 -321 -70 -234L-64 -215Q-16 -306 -32 -395Z","#fff8c5bb");
    c.save();c.globalCompositeOperation="screen";c.globalAlpha=strength;
    disk(c,fireX,-223,396,halo(c,fireX,-223,396,"#ffe85fd6",[.18,"#ffae298f"],[.56,"#ff641927"],"#ff6b1000"));
    c.restore();
    c.save();c.translate(0,-151);c.scale(1,strength);
    c.beginPath();c.moveTo(-24,-3);
    c.bezierCurveTo(-56,-71,fireX+9,-112,fireX-1,-186);
    c.bezierCurveTo(fireX+38,-107,49,-34,22,-2);
    c.fillStyle="#fffed0";c.fill();
    c.restore();
    box(c,-43,-149,86,21,"#ec6117",10);box(c,-28,-135,56,29,dark,6);
    oval(c,0,-115,75,13,mahogany);
    oval(c,0,-121,77,12,gold);
    for(const i of [-1,1]){
      path(c,i>0?"M-96 -304L98 -137":"M96 -304L-98 -137",null,"#7e311cf2",6);
      path(c,i>0?"M-97 -307L97 -140":"M95 -307L-99 -140",null,"#ffcd57",1.9);
    }
    // Burner cover and wire loop.
    path(c,"M-131 -257Q-174 -355 -127 -486C-66 -619 64 -619 129 -486Q169 -374 141 -255",null,dark,10);
    path(c,"M-133 -258Q-176 -353 -130 -486C-66 -619 61 -619 127 -486Q167 -374 139 -255",null,"#f59a40",3);
    box(c,-87,-419,174,47,metal(c,-94,102),12);
    for(let i=-3;i<=3;i++)box(c,i*21-5,-409,10,23,wine,5);
    path(c,"M-109 -412Q-104 -442 -63 -462L-52 -489L48 -489L58 -462Q100 -446 109 -411Q-4 -398 -109 -412Z",metal(c,-110,110),wine,4);
    box(c,-110,-413,220,8,gold,4);
    ring(c,0,-502,19,mahogany,10);ring(c,-2,-504,19,gold,2);
    box(c,-49,-491,98,12,metal(c,-48,54),8);
    light(c,0,-231,206);
    c.restore();
  }
  function cup(c,t){
    c.save();c.translate(1568,796);
    oval(c,32,18,189,32,"#210d1aad");
    oval(c,1,6,131,23,mahogany);
    path(c,"M97 -179C250 -213 250 -58 102 -47",null,dark,41);
    path(c,"M97 -179C250 -213 250 -58 102 -47",null,"#b46a42",28);
    path(c,"M97 -179C250 -213 250 -58 102 -47",null,"#ffe5a7",12);
    path(c,"M-134 -211L-116 -22Q-111 12 0 12Q111 12 116 -22L134 -211Z",
      grad(c,-132,0,135,0,"#e69a45","#fff2bb","#f1c080","#aa6447","#67283a"),wine,3);
    for(const y of [-171,-46]){
      c.beginPath();c.moveTo(-117,y);c.quadraticCurveTo(0,y+42,117,y);
      c.lineWidth=7;c.strokeStyle="#993225";c.stroke();
    }
    oval(c,0,-207,139,34,ink);oval(c,0,-211,132,26,bone);
    oval(c,0,-209,122,21,"#492024");oval(c,0,-206,118,17,"#311528");
    oval(c,-38,-211,55,3,"#d46327");
    wing(c,-14,-98,.91,"#9e2a1d",bone);
    c.restore();
    // Follow warm air as it lifts from the tea and bends toward the glass.
    c.save();c.globalCompositeOperation="screen";
    for(let i=0;i<3;i++){
      const x=1551+i*29,y=593;
      for(let j=1;j<=7;j++){
        c.beginPath();
        for(let h=0;h<226;h+=3){
          const q=h/226,a=sin(q*7-t*.038+i*.8),b=sin(q*11-t*.061);
          c.lineTo(x+(14+q*24)*a-63*q+9*b,y-h);
        }
        c.lineWidth=2+1.15*j*j;
        c.strokeStyle=down(c,593,367,"#fff4c000","#fff0b459","#fff5c400");
        c.globalAlpha=.223*(1+.27*cos(t*.085+i*5));
        c.stroke();
      }
    }
    c.restore();
  }
  function pen(c){
    c.save();c.translate(1561,910);c.rotate(-.169);
    box(c,-195,12,427,31,"#28112588",15);
    box(c,-184,-20,412,40,down(c,-20,20,"#823234","#140d22","#74453e","#250e1c"),21);
    box(c,81,-22,16,44,down(c,-23,22,gold,honey,wine),4);
    box(c,-110,-19,17,38,down(c,-19,20,gold,honey,wine),4);
    line(c,107,-7,217,-7,brass,6);disk(c,116,-7,6,gold);
    poly(c,[-179,-11,-217,-15,-263,0,-219,15,-179,11],down(c,-18,15,brass,"#fff0a0","#924122"));
    disk(c,-220,0,4,dark);line(c,-219,0,-263,0,dark,2);
    c.restore();
  }
  function joinery(c){
    box(c,0,0,1920,1080,down(c,0,741,wine,"#963e22",wine));
    for(let i=0;i<16;i++){
      const x=i*129;
      box(c,x,0,129,720,grad(c,x,0,x+129,0,"#26102486","#ffe86c0d","#62211864"));
      line(c,x,0,x,720,dark,5);line(c,x+6,0,x+6,720,honey,2);
    }
    for(let i=0;i<1250;i++){
      const y=range(0,800,i,332),x=range(0,1920,i,113);
      oval(c,x,y,range(.35,1.65,i,803),range(11,228,i,901),i%3?"#22091b3a":"#ffaa5239");
    }
    box(c,292,-131,1428,826,dark,131);
    box(c,297,-121,1410,800,grad(c,390,210,1620,541,"#ce7a35","#813121","#481626"),129);
    box(c,308,-103,1385,765,down(c,1,704,"#83231d","#b85f2d","#641c24"),125);
    box(c,320,-96,1361,737,dark,119);
    box(c,332,-75,1337,706,grad(c,329,0,1650,694,"#8d3519","#ffd279","#9d511d","#ffc252"),114);
    box(c,341,-67,1319,687,"#602323",111);
    box(c,349,-59,1303,673,"#1a1122",104);
    for(let i=0;i<6;i++)for(const x of [314,1682])screw(c,x,26+95*i,7);
  }
  Object.assign(Post,{lamp,cup,pen,joinery,screw});
})();

(() => {
  "use strict";
  const {mix,noise,TAU,clamp,PI,sin,cos,range,tween,inks,box,oval,disk,path,poly,line,ring,
         grad,down,halo,sheet,plate,ridge,fir,cottage,table,letter,portrait,wing,light,lamp,cup,
         pen,joinery,screw}=Post;
  const wine="#441923",dark="#1f0f20",mahogany="#76301e",honey="#df772e",brass="#f4bd59",
        gold="#ffdc79",bone="#ffeeb5",ink="#0c152b",sky="#142d63";
  function platformLight(c,x,y){
    c.save();c.translate(x,y);
    box(c,-15,54,30,671,ink);
    box(c,9,67,4,712,"#a98248");
    box(c,-39,61,78,23,ink);
    poly(c,[-58,-49,58,-49,30,69,-30,69],ink);
    poly(c,[-49,-43,49,-43,24,58,-24,58],"#ffc044");
    poly(c,[-27,-43,25,-43,13,58,-15,58],"#fff9b6");
    poly(c,[-70,-54,0,-129,70,-54],ink);
    box(c,-72,-61,144,17,ink);disk(c,0,-128,9,ink);
    light(c,0,0,323);light(c,0,0,166);
    c.restore();
  }
  function outside(s,f){
    const c=s.c,t=f-345;
    const x=973-(f-420)*67.2;
    c.save();
    c.beginPath();c.roundRect(365,-46,1272,641,93);c.clip();
    c.save();
    c.translate(265-.81*t,-37+5*sin(t*.147));c.scale(.836,.814);
    Post.valley(c,155+t*1.05);c.restore();
    const woods=plate("frost",2485,667,g=>{
      for(let i=0;i<225;i++){
        const x=range(144,2380,i,1902);
        const h=(.47+.18*cos(x*.0054)+.34*sin(x*.016))*range(126,496,i,708)+41;
        fir(g,x,666,h,ink,"#2a5f96",i);
      }
    });
    for(let j=0;j<2;j++)c.drawImage(woods,2133*j-(t*17)%2133-120,0);
    // Four passing line poles describe the speed of the carriage.
    for(const m of [355,389,454,474]){
      const u=935-(f-m)*74;
      if(u<215||u>1821)continue;
      box(c,u-56,-33,112,747,grad(c,u-56,0,u+56,0,"#0b1b3700",ink,ink,ink,"#0b1b3700"));
      box(c,u-21,-33,42,744,ink);
      box(c,u-9,-33,6,747,"#244874");
      box(c,u-18,410,35,44,"#cb752e");
      box(c,u-16,410,5,44,"#fef091");
    }
    // Approach a station lamp. Its reflected pool reaches the letter at 14 s.
    if(f>397 && f<444)platformLight(c,x,345+3*sin(t*.3));
    s.use("fx.snow",{seed:342,count:422,fall:137,radius:2.1,opacity:.66,
      wind:-1693,exposure:.61,gust:42});
    // A second frame within the glass gives the passing forest a tactile border.
    box(c,351,0,1300,619,down(c,0,625,"#0315306e","#14438023","#1c508737","#051126bb"));
    const tunnel=2010-137*(f-475);
    if(tunnel<1760){
      box(c,tunnel,-220,2110-tunnel,926,ink);
      box(c,tunnel,-180,79,884,"#1e2845");
      box(c,tunnel+12,-180,13,883,"#582e2b");
      for(let j=0;j<6;j++){
        const u=tunnel+480+j*889;
        if(u<266||u>1718)continue;
        box(c,u-70,-192,190,900,"#0e1c35");
        box(c,u,246,95,31,"#df813b",11);box(c,u+3,250,89,19,gold,7);
        light(c,u,256,192);
      }
    }
    // Reflection of the interior lantern. All clipped highlights stay in glass.
    const dim=tween(f,477,492);
    c.save();c.globalAlpha=(.145+.351*dim)*(1-tween(f,491,506));c.globalCompositeOperation="screen";
    const a=542+8*sin(t*.04);
    oval(c,a,409,187,318,halo(c,a,410,292,"#ffae3c","#fc732975","#fa803c00"));
    oval(c,a,409,37,88,halo(c,a,410,96,"#ffec79","#ffb42800"));
    for(const [q,u] of [[556,36],[625,151],[1220,76],[1320,16]]){
      const z=q+t*.42;
      poly(c,[z,-12,z+u,-12,z+u-272,630,z-272,630],"#e1f4ff61");
    }
    c.restore();c.restore();
  }

  function ledge(c){
    box(c,0,705,1920,376,"#552122");
    c.drawImage(plate("wood",2170,1310,table),-27,689);
    box(c,0,685,1920,85,down(c,685,770,"#230b1edf","#1e0d1800"));
    box(c,0,650,1920,58,down(c,650,708,honey,mahogany,dark,"#28111c"));
    box(c,0,646,1920,7,"#f29941");
    box(c,0,670,1920,6,"#923d19");
    for(let i=0;i<7;i++)screw(c,76+i*321,685,6);
    for(const x of [532,1263]){
      box(c,x,609,203,37,dark,6);
      box(c,x+4,609,195,26,down(c,609,636,"#ffc24a",mahogany,"#762325"),6);
      for(const dx of [20,179])screw(c,x+dx,624,8);
      box(c,x+56,589,88,38,down(c,589,628,honey,gold,wine,mahogany),9);
    }
    box(c,0,689,1920,391,grad(c,-30,0,1950,0,"#e87f2361","#fdb33247","#1a113567","#0c051975"));
    oval(c,349,795,768,233,halo(c,394,770,565,"#ffaa3459","#f5751700"));
    for(let i=0;i<91;i++){
      const x=range(129,482,i,609),y=range(797,1074,i,511);
      oval(c,x,y,range(16,70,i,619),range(.1,1.55,i,996),"#ffba571e");
    }
  }
  function letters(c,picture,t){
    const p=tween(t,12,28,"release");
    // The upper letter slides to rest against the bundle.
    c.save();c.translate(917,794);
    c.shadowOffsetX=32;c.shadowOffsetY=27;c.shadowBlur=44;c.shadowColor="#19081eac";
    box(c,-413,-173,855,367,"#653428",7);c.restore();
    for(let i=0;i<9;i++){
      c.save();c.translate(926,789-i*2.3);
      c.transform(1,.017-4*noise(i,736)*.019,.11,.95,0,0);
      c.rotate(.128*sin(20*i));
      box(c,-389,-186,788,378,"#56221b",5);box(c,-391,-191,788,378,i%2?"#c89659":"#fad18b",4);
      line(c,-381,-186,397,-186,bone,3);line(c,-382,178,386,178,dark,2);
      if(i===8){
        for(const x of [-140,222]){
          box(c,x-4,-196,22,381,mahogany,3);
          box(c,x-4,-197,18,381,honey,3);
          for(let j=0;j<44;j++)line(c,x-4,j*8.55-191,x+14,j*8.55-196,brass,3);
        }
      }
      c.restore();
    }
    c.save();
    c.translate(1144+49*(1-p),686-46*(1-p)+2*sin(t*.29));
    c.transform(.432,-.049,.079,.361,0,0);c.rotate(.064*(1-p));
    letter(c,picture,true);
    c.restore();
  }
  function cabin(s,f,picture){
    const {c}=s,t=f-345;
    const x=965-(f-420)*67.2;
    const u=tween(f,345,481,"sine"),push=tween(f,472,509,"glide");
    const shake=sin(t*.292)*1.52+sin(t*.83)*.79;
    c.save();
    const zoom=1.041+u*.045+push*1.29;
    c.translate(960+27-41*u+.55*shake,540+shake);
    c.rotate(.0033*cos(t*.12)-.01+.011*u);c.scale(zoom,zoom);c.translate(-960,-538+push*245);
    c.drawImage(plate("joinery",1920,1080,joinery),0,0);
    outside(s,f);
    c.save();
    c.translate(0,shake*.29);
    ledge(c);
    lamp(c,t);
    letters(c,picture,t);
    pen(c);
    cup(c,t);
    c.restore();
    // The same warm lamp is visible outside and rakes across the mail inside.
    const lampPass=tween(f,403,419)*tween(f,436,421);
    if(lampPass>0){
      c.save();c.globalAlpha=.83*lampPass;c.globalCompositeOperation="screen";
      box(c,0,0,1920,1080,halo(c,x,614,715,"#ffcf568a","#ff951441","#ff882000"));
      poly(c,[x-75,521,x+122,521,x+491,1080,x-172,1080],
        grad(c,x-111,646,x+465,899,"#ffba3500","#ffc45947","#ffcd6a00"));
      c.restore();
    }
    box(c,0,0,1920,1080,halo(c,614,520,1250,"#16092700","#37112a09","#04072645"));
    c.restore();
    const shadow=tween(f,490,509,"sine");
    if(shadow>0){
      c.save();c.globalAlpha=shadow;
      box(c,0,0,1920,1080,halo(c,960,540,1032,"#1a203c","#0b132d","#090e27"));
      c.restore();
    }
  }
  Object.assign(Post,{cabin});
})();

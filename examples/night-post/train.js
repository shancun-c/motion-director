/* Eastbound. Local origin is the tip of the rounded cab at the running rail.
 * The upper contact strip rides 511 units above the wheel tangent. */
(() => {
  "use strict";
  const {mix,noise,TAU,clamp,PI,sin,cos,range,tween,inks,box,oval,disk,path,poly,line,ring,
         grad,down,halo,sheet,plate,ridge,RAIL,LAKE}=Post;
  const red="#d02724",dusk="#750e28",cherry="#9a1232",orange="#fa5630",ink="#0a1632",
        coal="#080d22",cream="#ffe8a7",steel="#3c5980",shale="#26385e",glint="#a7d9ec";
  const length=1056,car=1469,SCALE=.239;
  function wing(c,x,y,k=1,color=cream,inside=red){
    c.save();c.translate(x,y);c.scale(k,k);
    for(let i=0;i<3;i++){
      const u=-97+i*16;
      box(c,u,-19+i*13,-u-41,7,color);
    }
    box(c,-35,-20,75,47,color,3);
    poly(c,[-33,-18,2,5,38,-18,38,-10,2,13,-33,-10],inside);
    line(c,-34,25,-10,3,inside,3);line(c,40,24,16,3,inside,3);
    c.restore();
  }
  function bolt(c,x,y,r=2.75){
    disk(c,x+.9,y+1,r*1.31,"#36092798");
    disk(c,x,y,r,"#ffa961ae");
    disk(c,x,y+.46*r,r*.91,"#a9161c");
  }
  function flag(c,x,y,k=1){
    c.save();c.translate(x,y);c.scale(k,k);
    box(c,-45,-24,90,48,dusk,5);
    box(c,-44,-25,88,46,cream,4);
    box(c,-40,-21,80,38,ink,2);
    c.fillStyle=cream;c.font='400 39px "MD_local_post"';c.textAlign="center";
    c.fillText("24",.8,13);c.restore();
  }
  function pane(c,x,y,w,h,seed,cab=false){
    c.save();c.translate(x,y);
    box(c,-6,-4,w+12,h+13,"#ed542f",13);
    box(c,-6,-6,w+12,h+11,dusk,13);
    box(c,-4,-5,w+8,h+8,"#212441",11);
    box(c,0,0,w,h,down(c,0,h,"#ff8c27","#ffdf6e","#fff2b0","#fb923c"),9);
    c.clip();
    // Cool glass with an amber shoulder. Preserve the window ribbon from a distance.
    if(cab){
      box(c,0,h*.82,w,h*.18,dusk);
      box(c,0,h*.7,w*.31,h,"#7c1926",5);
      box(c,4,h*.61,w*.14,h,"#7c1926",5);
      if(seed===1){
        const x=w*.54,y=h*.51;
        poly(c,[x-23,h,x-15,y+10,x+13,y+10,x+27,h],"#702035");
        oval(c,x,y,13,15,"#702035");
        poly(c,[x+10,y-3,x+17,y+4,x+10,y+4],"#702035");
        box(c,x-13,y-15,34,6,"#702035",2);
        oval(c,x-3,y-18,16,6,"#702035");
        line(c,x+5,y+16,x+37,h-19,"#702035",12);
      }
    }else{
      // Mailbags tied at the neck, parcels with string and high sorting shelves.
      function sack(x,y,k){
        c.save();c.translate(x,y);c.scale(k,k);
        path(c,"M-14 -3 Q-19 -17 -3 -31 L-7 -38 L7 -38 L4 -31 Q18 -19 16 -4 Q2 2 -14 -3Z",
          seed%2?"#ab3817":"#b44822");
        line(c,-5,-31,6,-31,"#f4b343",2.2);
        line(c,-2,-26,-5,-18,"#8a2816",1.4);
        oval(c,0,-12,8,6,"#ffb94899");
        c.restore();
      }
      const pkg=(x,y,w,h)=>{
        box(c,x,y,w,h,"#ae401e",1);
        box(c,x+w*.31,y,2,h,"#efad54");
        box(c,x,y+h*.53,w,2,"#efad54");
        box(c,x+w*.65,y+2,w*.24,h*.28,"#fff49a");
      };
      if(seed%3===1){
        box(c,20,19,w-22,36,"#ab4820");
        for(let i=0;i<5;i++)for(let j=0;j<2;j++){
          const x=23+i*17,y=22+17*j;
          box(c,x,y,14,12,"#682028");
          box(c,x+1,y+noise(i,seed+j)*4+7,13,3,"#ffc066");
        }
        sack(44,h,1.05);sack(81,h,.92);
      }else if(seed%3===0){
        pkg(24,h-23,36,23);pkg(48,h-46,37,23);pkg(64,h-27,39,27);
        sack(17,h,1.17);
      }else{
        sack(35,h,1.38);sack(74,h,1.53);sack(86,h,.85);
        pkg(29,h-19,37,19);
      }
      box(c,0,0,w,12,"#f48923");
      disk(c,w*.52,6,13,"#fffcd3");
      box(c,0,h-8,w,5,"#8d3422a1");
      if(seed%3===2){
        poly(c,[0,0,w*.43,0,w*.22,h*.42,w*.11,h*.57,w*.23,h,0,h],"#a4311ac6");
        box(c,0,h*.53,w*.15,6,cream);
      }
    }
    poly(c,[w*.6,0,w*.89,0,w*.34,h,w*.05,h],"#fffedc49");
    box(c,0,h-5,w,5,"#da631f");
    c.restore();
    box(c,x+1,y+h+5,w-2,3,"#f5a35a",2);
  }
  function roof(c,front,back){
    box(c,back,-400,front-back,47,down(c,-400,-348,"#92cce7","#608ab7","#1e3153","#0c1f40"),23);
    box(c,back+26,-409,front-back-60,13,"#b5e4f2",7);
    for(let i=0;i<9;i++){
      const x=back+47+(front-back-98)*noise(i,61);
      oval(c,x,-407,range(18,56,i,67),range(1.5,7,i,897),"#d8f3ec");
    }
    for(let i=back+38;i<front-47;i+=88){
      line(c,i,-395,i-10,-371,"#133255aa",3);
      line(c,i+1,-395,i-9,-371,"#d9ffff80",1);
    }
  }
  function pantograph(c,x){
    c.save();c.translate(x,-407);
    box(c,-164,-11,309,20,shale,5);
    for(const dx of [-104,111]){
      line(c,dx,-22,dx,1,ink,11);
      for(let i=0;i<3;i++)box(c,dx-13,-11-i*6,26,4,steel,1);
    }
    box(c,-127,-26,258,6,ink);
    for(const dir of [-1,1]){
      const u=dir*142;
      poly(c,[dir*37,-24,u,-65,dir*44,-99],null,ink,7);
      poly(c,[dir*37,-27,u,-68,dir*44,-102],null,"#8eb7cd",2);
      disk(c,u,-65,7,ink);disk(c,u,-65,3,glint);
    }
    poly(c,[-127,-86,-104,-102,101,-102,126,-85],null,ink,5);c.restore();
  }
  function chassis(c,total){
    box(c,-total+18,-155,total-57,65,coal,8);
    box(c,-total+25,-119,total-64,17,steel,7);
    box(c,-total,-96,total-16,21,ink);
    box(c,-total+110,-96,total-256,9,shale);
    box(c,-total*.5-113,-100,226,74,ink,12);
    box(c,-total*.5-99,-84,122,44,shale,3);
    for(let i=0;i<6;i++)box(c,-total*.5-88+i*17,-79,5,35,ink);
    for(let i=0;i<2;i++){
      const x=-total*.5+34+i*38;
      box(c,x,-81,26,50,"#223459",7);
      box(c,x,-74,26,4,steel);
    }
    for(const y of [-125,-115,-104])line(c,-total+37,y,-75,y,shale,2);
  }
  function engine(c){
    chassis(c,length-22);
    roof(c,-126,-1008);
    pantograph(c,-634);
    for(let i=0;i<4;i++){
      const x=-398+i*69;
      box(c,x,-426,44,19,ink,5);
      box(c,x+5,-429,35,7,steel,2);
    }
    // The shell curves over the windscreen and returns below the buffer.
    const d="M-1025 -131V-333Q-1025 -375 -982 -379L-222 -391Q-122 -392 -85 -358Q-58 -334 -41 -252L-16 -231Q-2 -217 -2 -196L-9 -143Q-15 -108 -52 -108H-1001Q-1025 -108 -1025 -131Z";
    c.save();
    c.clip(path(c,d,down(c,-393,-113,"#ff6a3a","#ec3820","#da2a26","#c82029","#950d22")));
    box(c,-1040,-231,1050,32,"#ffd994");
    box(c,-1040,-194,1050,5,"#ffdf8b");
    box(c,-1040,-128,1050,18,dusk);
    path(c,"M-182 -390 Q-62 -355 -51 -242L-22 -219L-30 -100H6V-402Z","#a51424");
    path(c,"M-1040 -353L-133 -365Q-84 -364 -38 -269L-12 -391L-1040 -404Z","#ff6740");
    path(c,"M-1040 -367L-133 -370Q-84 -370 -62 -328L-89 -381L-1040 -392Z","#ffd4a2");
    path(c,"M-674 -118L-528 -371H-456L-588 -118Z","#ffc99414");
    for(let i=0;i<12;i++){
      const x=-1012+i*82;
      box(c,x,-361,2,241,"#58102a49");
      box(c,x+2,-361,1,241,"#ffc39a59");
      for(const y of [-343,-247,-181,-137])bolt(c,x+8,y,2.2);
    }
    // Recessed cooling louvers and inspection plates.
    for(const x of [-795,-641,-487]){
      box(c,x,-341,129,94,dusk,7);
      for(let i=0;i<9;i++){
        box(c,x+3,-334+i*9,123,4,"#e1492c",1);
        box(c,x+4,-330+i*9,121,3,"#4a1331");
      }
    }
    box(c,-928,-360,106,226,dusk,3);
    box(c,-925,-357,100,220,red,2);
    pane(c,-911,-331,71,78,3,true);
    box(c,-919,-214,7,39,cream,3);
    pane(c,-262,-343,96,90,1,true);
    path(c,"M-134 -346H-110Q-85 -346 -73 -317L-55 -258Q-55 -251 -69 -251H-130Q-142 -251 -142 -264V-333Q-142 -346 -134 -346Z",
      down(c,-346,-250,"#ff942d","#ffe280","#fff5c2"),ink,8);
    path(c,"M-122 -337L-98 -274L-70 -255L-89 -333Z","#fffbea7a");
    box(c,-320,-335,7,181,dusk,3);
    box(c,-316,-335,3,181,"#ff9962",2);
    box(c,-291,-176,104,6,dusk,2);
    flag(c,-609,-160,.85);wing(c,-171,-156,.83);
    c.restore();
    path(c,d,null,ink,3);
    // Stainless rail, buffer and the snowplow.
    poly(c,[-57,-106,-40,-58,-6,-37,-6,-19,-85,-24,-104,-105],shale);
    poly(c,[-60,-104,-41,-58,-6,-39,-6,-25,-24,-27,-70,-61],steel);
    line(c,-59,-104,-38,-58,glint,5);
    box(c,-101,-118,102,19,coal,5);
    box(c,-20,-130,13,45,steel,4);
    box(c,-27,-211,24,58,ink,7);box(c,-18,-209,14,53,cream,6);
    box(c,-99,-364,26,22,ink,6);box(c,-82,-362,11,18,cream,4);
    for(const x of [-921,-331]){
      box(c,x,-126,74,9,ink);box(c,x+4,-121,65,3,glint);
    }
  }

  function coach(c,variant){
    chassis(c,car);
    roof(c,-27,-car+22);
    box(c,-car+4,-320,42,198,ink,10);
    for(let i=0;i<5;i++)box(c,-car+8+i*7,-311,2.9,175,steel);
    box(c,-car+34,-377,car-60,258,down(c,-375,-108,orange,red,variant?red:"#b71628",dusk),13);
    box(c,-car+31,-375,car-56,12,"#ffbd87",6);
    box(c,-car+32,-230,car-57,28,"#ffdf95");
    box(c,-car+32,-197,car-57,5,cream);
    box(c,-car+32,-143,car-57,7,cherry);
    for(let i=0;i<14;i++){
      const x=-car+43+i*98;
      line(c,x,-355,x,-146,"#9b1223",1.4);line(c,x+2,-355,x+2,-146,"#ff945133",1);
      for(const y of [-350,-243,-157])bolt(c,x+5,y,2);
    }
    for(const x of [-1412,-157]){
      box(c,x,-357,109,221,dusk,4);
      box(c,x+4,-354,101,212,red,4);
      pane(c,x+20,-327,70,78,3,true);
      box(c,x+92,-218,5,34,cream,3);
      for(const u of [x-4,x+110]){
        box(c,u,-309,4,135,"#fed68b",2);
        bolt(c,u+1,-310);bolt(c,u+1,-173);
      }
      box(c,x,-119,109,8,steel);
      box(c,x+3,-119,104,3,glint);
    }
    for(let i=0;i<8;i++){
      if(!variant && (i===3||i===4))continue;
      pane(c,-1264+i*137,-333,110,86,i+variant);
    }
    if(!variant){
      box(c,-859,-353,270,217,dusk,3);
      box(c,-855,-350,262,210,"#c62120",3);
      for(let i=0;i<7;i++)line(c,-824+i*33,-347,-824+i*33,-143,"#821933",2);
      box(c,-853,-346,257,5,"#ffad6e");
      wing(c,-699,-245,1.35);
      box(c,-612,-257,9,67,cream,3);box(c,-610,-252,3,55,dusk);
      for(const x of [-840,-612])for(const y of [-325,-164])bolt(c,x,y);
      flag(c,-302,-162,.71);
    }
    box(c,-55,-355,4,188,cream,2);
    for(let i=0;i<6;i++){
      const x=-1020+i*10;
      box(c,x,-176,4,20,cherry,2);
      box(c,x+4,-174,1,19,"#ffbf7c");
    }
  }

  const railFrames=[128,154,179,202,225,247,268,289,310,330,350,370,390,410,430,
                    450,470,490,510,530,551,572,593,614,636,658,680,702,724];
  const pitch=1440,axle=106;
  function distance(f){
    let i=0;
    while(i<railFrames.length-2 && f>=railFrames[i+1])i++;
    const dt=railFrames[i+1]-railFrames[i],u=(f-railFrames[i])/dt;
    return pitch*(i+u);
  }
  const nose=f=>185+axle*SCALE+distance(f)*SCALE-(f-128)*1.53;
  // Integrate only a wheel-sized region at a 138° shutter. In this shot an axle
  // advances almost two spoke intervals per frame at 30 fps.
  function spinningWheel(f){
    const tire=plate("wheel",240,240,g=>{
      g.translate(120,120);g.scale(2,2);
      disk(g,0,0,55,coal);
      ring(g,0,0,52,steel,6);
      g.strokeStyle=glint;g.lineWidth=2.3;
      g.beginPath();g.arc(0,0,54,0,2.6);g.stroke();
      poly(g,[-8,7,8,7,25,33,0,44,-25,33],"#213660");
      for(let j=0;j<10;j++){
        g.rotate(.1*TAU);
        line(g,0,42,0,11,"#354e72",5);
        disk(g,1,46,1.6,"#94c6df");
      }
      ring(g,0,0,42,"#344971",5);
      disk(g,6,-24,9,steel);disk(g,6,-24,5,glint);
    });
    const accum=plate("rotor",240,240,()=>{}),g=accum.getContext("2d");
    g.clearRect(0,0,240,240);
    g.save();
    g.globalCompositeOperation="lighter";g.translate(120,120);
    const samples=11;
    for(let j=0;j<samples;j++){
      const d=((j+.5)/samples-.5)*138/360;
      g.save();
      g.rotate(distance(f+d)/55);
      g.globalAlpha=(Math.round(255*(j+1)/samples)-Math.round(255*j/samples))/255;
      g.drawImage(tire,-120,-120);
      g.restore();
    }
    g.restore();
    return accum;
  }
  function wheel(c,x,rotor){
    if(rotor){
      c.save();c.translate(x,-55);c.rotate(range(0,TAU,x,87));
      c.drawImage(rotor,-60,-60,120,120);c.restore();
    }else{
      disk(c,x,-55,55,coal);ring(c,x,-55,52,steel,6);
    }
    disk(c,x,-55,17,steel);
    disk(c,x,-55,10,"#90b5d1");
    disk(c,x,-55,5,ink);
  }
  function wheels(c,n,rotor){
    const end=n===0?length:car;
    for(const x of [-axle-135,-end+241]){
      wheel(c,x-135,rotor);
      wheel(c,x+135,rotor);
      if(!rotor){
        box(c,x-162,-83,324,31,ink,12);
        continue;
      }
      line(c,x-145,-55,x+145,-55,coal,24);
      line(c,x-107,-59,x+107,-59,steel,7);
      box(c,x-79,-81,158,52,shale,14);
      box(c,x-68,-76,136,41,coal,11);
      for(let j=0;j<5;j++)box(c,x-59,-74+j*8,117,3,steel);
      for(const sign of [-1,1]){
        const a=x+sign*135;
        disk(c,a,-55,21,ink);disk(c,a,-55,15,steel);disk(c,a,-55,6,glint);
        box(c,a-36,-103,72,14,shale,3);
        for(let i=0;i<4;i++)box(c,a-24,-90+i*6,48,3,steel);
      }
    }
  }
  function body(n){
    const engineCar=n===0,variant=+(n%3!==1),w=engineCar?length:car;
    return plate(engineCar?"motor":"coach-"+variant,w+16,536,ctx=>{
      ctx.translate(w+4,530);
      if(engineCar)engine(ctx);else coach(ctx,variant);
    });
  }
  const light=(c,x,y,r)=>{
    c.save();
    c.globalCompositeOperation="screen";
    disk(c,x,y,r,halo(c,x,y,r,"#ffc253f1","#ffa2144a","#fba33500"));
    c.restore();
  };
  function headlights(c){
    c.save();c.translate(-8,-184);
    c.globalCompositeOperation="screen";
    const g=grad(c,0,0,1190,0,"#fff6cd9f",[.2,"#ffe97b54"],[.59,"#ffe49823"],"#ffc45400");
    for(let i=0;i<13;i++){
      c.globalAlpha=.105;
      const half=333-i*14;
      poly(c,[0,-22,1170,-half+80,1170,half+130,0,22],g);
    }
    c.restore();light(c,-8,-184,236);
    oval(c,-11,-184,10,25,"#fffcca");light(c,-82,-347,79);
  }
  function train(c,f,x,y,k,n=5){
    const rotor=k>=.6?spinningWheel(f):null;
    c.save();c.translate(x,y);c.scale(k,k);
    for(let i=0;i<=n;i++){
      const offset=i===0?0:length+(i-1)*car;
      const w=i===0?length:car;
      if(x-(offset+w)*k>2150)continue;
      if(x-offset*k< -100)break;
      c.save();c.translate(-offset,0);
      if(i){
        box(c,-68,-126,124,22,coal,4);
        box(c,-68,-122,124,4,steel);
        path(c,"M-39 -114 C-51 -11 46 -15 43 -119",null,ink,12);
        path(c,"M-37 -114 C-49 -11 48 -15 45 -119",null,steel,2.6);
      }
      wheels(c,i,rotor);
      c.translate(0,1.15*sin(.34*f+3.2*i)+.61*sin(.99*f+i));
      c.drawImage(body(i),-w-4,-530);
      if(i===0)headlights(c);
      else if(i===n){
        disk(c,-car+29,-185,10,"#ffcc57");light(c,-car+29,-185,115);
      }
      c.restore();
    }
    c.restore();
  }
  Object.assign(Post,{train,distance,nose,wing,flag,light,railFrames,pitch,axle,SCALE});
})();

(() => {
  "use strict";
  const {mix,noise,TAU,clamp,PI,sin,cos,range,tween,inks,box,oval,disk,path,poly,line,ring,
         grad,down,halo,sheet,plate,ridge,RAIL,LAKE,SCALE,fir}=Post;
  const coal="#09132d",shadow="#101940",navy="#152e5e",blue="#234886",
        white="#d0f9ff",rim="#578cc7",stone="#1e3d7a";
  function bridge(c,f){
    const pier=plate("arches",301,216,g=>{
      const cx=150,cy=166,r=126;
      // Shadow under the soffit.
      g.beginPath();g.moveTo(0,0);g.lineTo(301,0);g.lineTo(301,193);
      g.lineTo(259,193);g.lineTo(259,cy);g.arc(cx-9,cy,r-8,0,-PI,true);
      g.lineTo(24,193);g.lineTo(0,193);
      g.fillStyle=down(g,45,177,coal,"#0a204c");g.fill();
      g.beginPath();g.moveTo(0,0);g.lineTo(301,0);g.lineTo(301,193);
      g.lineTo(276,193);g.lineTo(276,cy);g.arc(cx,cy,r,0,-PI,true);
      g.lineTo(24,193);g.lineTo(0,193);
      g.fillStyle=down(g,0,171,blue,navy,"#0f2450");g.fill();g.clip();
      for(let y=18;y<193;y+=8){
        line(g,0,y,301,y,"#5aa5c524",.9);
        for(let x=(y%16)*2;x<305;x+=33){
          line(g,x,y,x,y+8,"#5aa5c530",1);
          if(noise(x,y)>.7)box(g,x+1,y+1,31,7,"#020b2853");
        }
      }
      for(let i=0;i<25;i++){
        const a=PI+i*PI/25,b=a+PI/25-.011;
        const ir=i===12?151:141;
        poly(g,[cx+125*cos(a),cy+125*sin(a),cx+ir*cos(a),cy+ir*sin(a),
                cx+ir*cos(b),cy+ir*sin(b),cx+125*cos(b),cy+125*sin(b)],i%3?shadow:stone);
      }
      g.beginPath();g.arc(cx,cy,r+15,PI,TAU);g.lineWidth=2;g.strokeStyle=rim;g.stroke();
      g.beginPath();g.arc(cx,cy,r+1,PI,TAU);g.lineWidth=3;g.strokeStyle="#080f2a";g.stroke();
      box(g,0,0,301,15,coal);
      box(g,0,12,301,4,navy);
      box(g,0,16,301,2,rim);
      box(g,0,19,301,1,coal);
      box(g,0,168,301,22,shadow);
      box(g,0,169,301,2,rim);
      for(let x=0;x<301;x+=300){
        box(g,x-9,13,18,149,blue);box(g,x-7,13,2,148,rim);
        box(g,x-13,160,27,9,navy);box(g,x-13,159,27,3,rim);
      }
    });
    const move=(f-128)*1.53;
    const x0=185-move-Math.ceil((185-move)/300)*300;
    for(let x=x0-300;x<1920;x+=300)c.drawImage(pier,x,RAIL);
    box(c,-1,RAIL,1922,4,down(c,RAIL,RAIL+4,white,rim));
    box(c,-1,RAIL+5,1922,2,navy);
    const joint=185-move;
    box(c,joint-3,RAIL,6,11,coal);
    box(c,joint-9,RAIL+10,18,6,"#b76035");
    disk(c,joint-5,RAIL+13,1.7,"#ffebad");disk(c,joint+5,RAIL+13,1.7,"#ffebad");
    for(let x=x0;x<1920;x+=25)box(c,x,RAIL-10,1.5,10,coal);
    line(c,0,RAIL-10,1920,RAIL-10,coal,1.4);
    const hz=RAIL-511*SCALE;
    for(let i=-1;i<6;i++){
      const x=112+i*508-move;
      poly(c,[x-4,RAIL,x-2,hz-38,x+2,hz-38,x+4,RAIL],coal);
      box(c,x+2,hz-32,1.6,114,rim);
      line(c,x-8,hz-24,x+27,hz-24,coal,4);
      line(c,x,hz+8,x+25,hz-24,coal,2);
      line(c,x+21,hz-26,x+21,hz-1,coal,2);
      c.beginPath();c.moveTo(x+21,hz-21);c.quadraticCurveTo(x+275,hz+6,x+529,hz-21);
      c.strokeStyle="#12234bcc";c.lineWidth=1.37;c.stroke();
      for(let j=0;j<9;j++){
        const u=j/9;
        line(c,x+21+508*u,hz-21+54*u*(1-u),x+21+508*u,hz,"#14224585",.85);
      }
    }
    line(c,-1,hz,1921,hz,shadow,1.6);
    // A little wind catches on the dark stones at the leading edge.
    for(let i=0;i<82;i++){
      const x=range(-250,2140,i,109)-move;
      oval(c,x,RAIL+8,range(6,34,i,43),range(.49,1.85,i,875),"#b9e6f5");
    }
  }
  function trees(c,f){
    const shift=(f-128);
    const fore=plate("ledge",2650,1080,g=>{
      poly(g,ridge([0,453,223,493,307,533,374,577,422,584,454,705,443,729,500,764,
        588,782,717,800,777,847,0,853],14,8,.28),down(g,479,848,"#2455a0","#102751","#091534"));
      poly(g,ridge([0,480,256,501,317,531,390,570,425,578,419,610,382,595,
        392,609,335,579,331,582,262,553,0,561],16),white);
      poly(g,ridge([329,642,428,666,451,703,419,698,392,689,406,694,321,676],24,5,.4),rim);
      for(let i=0;i<41;i++){
        const x=range(0,434,i,169),y=540+x*.46;
        fir(g,x,y,range(48,164,i,812)-x*.11,navy,rim,i);
      }
      for(const [x,y,h] of [[61,642,566],[187,672,521],[272,673,296],[351,659,292],[405,641,76]]){
        fir(g,x,y,h,"#081837","#4076ac",x);
      }
      // Opposite bank, clear of the lamp until the tracking cut.
      poly(g,ridge([1927,877,2061,804,2140,779,2209,705,2290,682,2653,488,2653,902],376),navy);
      poly(g,ridge([1937,870,2061,810,2140,774,2201,706,2278,712,2520,659,2585,826,2384,789,
        2221,754,2117,821],764,4,.66),glaze());
      function glaze(){return down(g,705,840,white,"#6599d0");}
      for(let i=0;i<89;i++){
        const x=range(2077,2650,i,517),y=819-.27*(x-2071);
        fir(g,x,y,range(38,151,i,356),i%3?navy:coal,i%3?rim:white,i);
      }
      for(let i=0;i<121;i++){
        const x=range(0,612,i,14),y=801+.068*(x-342);
        fir(g,x,y,range(8,119,i,753),coal,i%3?navy:blue,i);
      }
      for(const x of [359,2137]){
        const u=x>1000?1:-1;
        for(let j=0;j<46;j++){
          const a=x+u*range(-207,521,j,519),y=range(826,887,j,581);
          oval(g,a,y,range(7,81,j,912),range(.9,3,j,572),j%4?rim:white);
        }
      }
    });
    c.drawImage(fore,-256-shift*2.33,0);
    c.drawImage(plate("frame",2800,1080,g=>{
      poly(g,ridge([0,638,325,819,474,918,551,965,781,1019,913,1097,0,1097],77),coal);
      poly(g,ridge([0,655,328,811,480,911,503,942,634,975,761,1014,855,1077,
        724,1040,553,995,468,985,452,964,390,950,332,902,0,858],780),down(g,790,1060,"#8bd7f0","#3d7fd3"));
      for(const [x,y,h] of [[196,904,691],[348,1001,483],[434,1010,262],
        [526,1058,194],[626,1045,95],[2590,989,460],[2646,1060,431],[2777,1033,691]]){
        fir(g,x,y,h,"#060d27",x>2500?"#244b8b":"#31619b",x);
      }
      poly(g,ridge([2021,1080,2202,996,2430,966,2885,674,2886,1081],123),coal);
      poly(g,ridge([2022,1081,2195,993,2430,966,2531,919,2682,858,2821,803,2631,915,
         2392,1017,2346,1004,2309,1031,2197,1032],764),"#2963b7");
      for(let i=0;i<49;i++){
        const x=range(2267,2812,i,617),y=1006-.23*(x-2267);
        fir(g,x,y,range(28,134,i,337),coal,i%4?navy:blue,i);
      }
    }),-385-shift*3.91,0);
  }
  Object.assign(Post,{bridge,trees});
})();

/* Camera car. Passing hardware slides left in proportion to our travel.
 * The visible wheel spins by distance / radius even while the lens zooms. */
(() => {
  "use strict";
  const {mix,noise,TAU,clamp,PI,sin,cos,range,tween,inks,box,oval,disk,path,poly,line,ring,
         grad,down,halo,sheet,plate,ridge,fir,valley,train,distance,railFrames,pitch,axle,light}=Post;
  const ink="#07122d",coal="#070d22",blue="#233b6c",steel="#406aa2",ice="#8ec1de";
  function rig(f){
    const t=f-210;
    const k=1.366+.19*tween(f,210,277,"sine")+.73*tween(f,253,338)+.37*tween(f,326,362);
    const pan=187+1547*tween(f,235,338,"glide")+1.09*t;
    const center=1169-207*tween(f,241,344,"sine");
    const x=center+k*pan;
    const y=929+(k-1.366)*270-42*tween(f,210,285)+14*sin(t*.049)+1.7*sin(t*.375);
    return {x,y,k,t,l:distance(f),travel:distance(f)-distance(210)-(pan-187)};
  }
  function track(c,o){
    const {x,y,k,l,travel}=o;
    if(y>1100)return;
    c.save();
    c.translate(x,y);c.scale(k,k);c.translate(-l-axle,0);
    const left=(l+axle)-x/k;
    box(c,left-1,0,1920/k+2,450,down(c,0,170,steel,blue,"#0b1332"));
    box(c,left-1,0,1920/k+2,35,down(c,0,35,ice,steel,ink,ink,"#101d42"));
    box(c,left-1,0,1920/k+2,3,"#cff8ff");
    for(let j=Math.floor(left/120)-1;j<=Math.ceil((left+1920/k)/120);j++){
      const u=j*120+52;
      box(c,u-18,24,36,14,ink);
      box(c,u-21,24,42,5,blue);
      box(c,u-9,19,18,4,steel);
      box(c,u-68,37,136,9,ink);
      box(c,u-64,46,125,6,steel);
      for(const a of [-47,47]){
        disk(c,u+a,78,5,coal);disk(c,u+a,76,4,"#5077a4");
      }
      const r=range(52,119,j,51);
      box(c,u-r*.5,37,r,8,grad(c,u-r*.5,37,u+r*.5,37,"#c9eaff00",ice,"#c9eaff00"));
      if(!(j%3)){
        box(c,u,112,265,3,"#102446");
        box(c,u+269,115,4,49,"#071538");
      }
    }
    for(let j=Math.floor(left/pitch);j<=Math.ceil((left+1920/k)/pitch);j++){
      const u=pitch*j;
      box(c,u-6,0,12,36,coal);
      box(c,u-5,1,2,9,ice);
      box(c,u-55,10,110,24,"#150e2b",4);
      box(c,u-52,11,104,19,"#b4482c",4);
      box(c,u-49,11,98,3,"#ffac54");
      for(const a of [-36,-14,14,36]){
        disk(c,u+a,21,6,coal);disk(c,u+a,20,4,"#e5873e");
        disk(c,u+a,19,2,"#ffdc82");
      }
    }
    c.restore();
    box(c,0,y+86*k,1920,4*k,ink);
    box(c,0,y+91*k,1920,3*k,steel);
    for(let i=0;i<4;i++){
      const u=i*711-travel*2.21%711;
      poly(c,[u-24,y+89*k,u+7,y+89*k,u+238,1117,u+190,1117],ink);
    }
  }
  function poles(c,o){
    const {x,y,k,l}=o;
    c.save();c.translate(x,y);c.scale(k,k);c.translate(-l,0);
    const a=l-x/k,b=a+1920/k;
    line(c,a,-511,b,-511,"#040e23",5);
    for(let j=Math.floor(a/1400)-1;j<Math.ceil(b/1400)+1;j++){
      const u=j*1400+660;
      c.beginPath();c.moveTo(u,-607);c.quadraticCurveTo(u+700,-464,u+1400,-607);
      c.lineWidth=2.8;c.strokeStyle=ink;c.stroke();
      for(let n=0;n<7;n++){
        const v=n/7;
        line(c,u+v*1400,-607+286*v*(1-v),u+v*1400,-511,ink,2.7);
      }
      const gradient=grad(c,u-96,0,u-29,0,ink+"00",ink,ink,ink+"00");
      box(c,u-96,-699,67,705,gradient);
      box(c,u-76,-699,31,700,ink);
      line(c,u-91,-613,u+23,-613,ink,14);
      line(c,u-74,-490,u+10,-613,ink,8);
      line(c,u-63,-511,u,-511,ink,8);
      line(c,u-50,-710,u-50,-376,blue,5);
      box(c,u-76,-701,33,7,ice);
      for(let n=0;n<4;n++)box(c,u-16,-636+n*6,33,4,ink);
    }
    c.restore();
  }
  function woods(c,o){
    const {t,travel}=o;
    c.save();
    c.translate(-129-t*.43,-88+10*sin(t*.04));
    c.scale(1.23,1.189);valley(c,207+t*.59);c.restore();
    const bank=plate("sleeper-firs",2190,640,g=>{
      for(let i=0;i<103;i++){
        const x=range(99,2089,i,957),u=range(0,1,i,143);
        const h=90+u*330*(.68+.32*sin(x*.008));
        fir(g,x,589,h,ink,steel,i);
      }
      for(let i=0;i<33;i++){
        const x=range(99,2089,i,167);
        fir(g,x,639,range(48,321,i,500),coal,blue,i+327);
      }
    });
    box(c,0,826,1920,266,down(c,826,1057,"#2159ab","#11275e","#13224a"));
    for(let i=-1;i<=1;i++){
      const x=i*1890-(travel*.33)%1890;
      c.drawImage(bank,x-109,368);
    }
    for(let i=0;i<87;i++){
      const y=range(762,854,i,59),x=range(0,2240,i,741)-(travel*.46)%2240;
      const pos=x< -142?x+2240:x;
      oval(c,pos,y,21,2.7,i%2?"#fcd68986":"#ff713c82");
    }
  }
  function side(s,f){
    const {c}=s,o=rig(f);
    woods(c,o);
    s.use("fx.snow",{count:288,seed:57,fall:124,wind:-899,gust:23,radius:2.25,opacity:.58});
    poles(c,o);
    track(c,o);
    train(c,f,o.x,o.y,o.k);
    // A passing pool of sodium light picks out the ribs of the engine.
    const pass=clamp(1-Math.abs(f-226)/15);
    if(pass>0){
      c.save();c.globalAlpha=.55*pass;c.globalCompositeOperation="screen";
      const x=o.x+o.k*(4*pitch-o.l-axle);
      disk(c,x,o.y,494,halo(c,x,o.y,494,"#ffa24257","#fa311c00"));
      c.restore();
    }
    s.use("fx.snow",{count:147,seed:359,wind:-1641,fall:151,gust:84,radius:3.48,exposure:.65,opacity:.59});
  }
  Object.assign(Post,{rig,side});
})();

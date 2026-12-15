/* Dawn. The same postal photograph becomes a second, sunlit impression. */
(() => {
  "use strict";
  const {mix,noise,TAU,clamp,PI,sin,cos,range,tween,inks,box,oval,disk,path,poly,line,ring,
         grad,down,halo,sheet,plate,ridge,fir,cottage,train,summit,sky,hill,day,light}=Post;
  const glow="#ffda85",haze="#ff9848",red="#c83e30",rose="#b43842",
        wood="#843044",plum="#582043",auburn="#722540",ink="#271437",deep="#1c1330";
  function vault(c,r){
    c.beginPath();c.moveTo(-r,r*.58);
    c.arc(0,-r*.09,r,PI,TAU);
    c.lineTo(r,r*.58);
  }
  function tunnel(s,f){
    const c=s.c;
    const u=tween(f,505,555,"sine");
    const r=33*Math.pow(38.3,u);
    if(r>1170)return false;
    c.save();c.translate(960,534);
    box(c,-970,-550,1940,1100,halo(c,0,-12,1091,"#46304c","#151c36","#0d1533","#080c24"));
    const edge=clamp((r-42)/638);
    // Spandrels, brackets and lights pass at inverse distance.
    const arcs=[];
    for(let j=0;j<38;j++){
      const d=(j*4.22+3.23-(f-501)*.74);
      if(d<=.01)continue;
      const rad=2004/d;
      if(rad<r*.87||rad>2600)continue;
      arcs.push(rad);
    }
    for(const a of arcs.reverse()){
      vault(c,a);c.lineWidth=a*.068;c.strokeStyle="#060e27";c.stroke();
      vault(c,a*.974);c.lineWidth=a*.009;c.strokeStyle="#343354";c.stroke();
      vault(c,a*.966);c.lineWidth=a*.007;c.strokeStyle="#c66943";c.stroke();
      for(const sign of [-1,1]){
        const x=sign*a*.93,y=a*.066;
        box(c,x-a*.085,y-a*.053,a*.171,a*.106,"#131329");
        box(c,x-a*.065,y-a*.027,a*.13,a*.054,"#e6672f");
        box(c,x-a*.043,y-a*.022,a*.086,a*.043,"#ffe3a2");
        light(c,x,y,a*.315);
        if(a>220)box(c,sign*a*.96,-a*.17,a*.043,a*.014,"#ffc063");
      }
    }
    // A cold strip of track running under the ribs.
    poly(c,[-970,461,0,0,970,461,970,562,-970,562],down(c,0,562,plum,"#090e25"));
    for(const a of arcs){
      const y=a*.49;
      poly(c,[-a*.88,y,a*.88,y,a*.928,y+a*.038,-a*.928,y+a*.038],"#241935");
    }
    for(const d of [-1,1]){
      const x=d*506;
      poly(c,[0,0,x-34,550,x+34,550],"#07132b");
      poly(c,[0,0,x-16,550,x+16,550],down(c,0,554,glow,"#a06d62","#3e3959"));
      line(c,0,0,x+14,548,"#e2ad75",1.7);
    }
    c.save();
    c.scale(1,.937);
    vault(c,r*1.19);c.lineWidth=r*.16;c.strokeStyle=deep;c.stroke();
    vault(c,r*1.072);c.lineWidth=r*.048;c.strokeStyle="#913e2c";c.stroke();
    vault(c,r*1.023);c.lineWidth=r*.049;c.strokeStyle="#ff9145";c.stroke();
    vault(c,r);c.clip();
    c.scale(1,1/.937);c.translate(-960,-534);
    dawn(c,f);
    c.restore();
    c.globalCompositeOperation="screen";
    c.globalAlpha*=(.4+.36*edge)*(1-tween(f,535,551));
    disk(c,0,-r*.23,r*2.2,halo(c,0,-r*.26,r*2.2,"#fff0a6","#ff982b65","#ff731000"));
    c.restore();
    return true;
  }

  function alps(c){
    for(const [x,y,w,h] of [[108,240,491,456],[393,230,460,387],[708,315,509,320],
      [1516,297,411,389],[1663,218,401,547],[2112,142,670,629]]){
      hill(c,day,x,y,w,h,x,down(c,y,y+h,"#e97759","#fbaf64"),"#ffda98");
    }
    const sharp=(pts,col,seed)=>poly(c,ridge(pts,seed,8,.58),col);
    c.save();c.translate(2320,-27);c.scale(-1.06,1.15);summit(c,day);c.restore();
    sharp([0,520,252,399,311,384,437,433,539,441,608,451,768,466,918,534,1017,532,
        1154,483,1204,499,1442,388,1477,337,1594,371,1681,424,1737,459,1810,421,2036,381,2241,294,
        2403,259,2385,846,0,846],down(c,281,705,"#b23a43","#fa7250","#ff9b51"),74);
    sharp([1281,479,1418,377,1477,333,1458,373,1485,359,1446,395,1458,401,1348,451],"#ffb774",23);
    // One stepped face on the west side catches the last of the blue hour.
    sharp([0,203,94,220,182,186,259,135,297,147,382,84,438,144,462,150,532,259,
        619,279,689,340,785,378,937,524,1118,598,0,689],
      down(c,81,642,plum,"#782446",rose),411);
    sharp([379,89,437,145,458,155,531,256,622,286,690,334,732,361,638,344,584,311,596,354,
        512,282,483,281,451,194,433,192,409,157,439,259,448,309,385,213,391,191,348,227],glow,427);
    sharp([379,91,363,172,324,231,349,150,277,230,324,126],"#ff9650",117);
    sharp([191,198,263,133,299,146,313,161,244,213,265,179,218,189,156,282],haze,96);
    sharp([617,327,750,374,886,499,795,442,847,512,674,398,702,394],haze,11);
    sharp([424,148,464,210,458,222,492,314,537,340,491,275,527,267],auburn,23);
    sharp([82,367,160,320,253,257,274,245,317,282,361,281,459,395,494,401,586,420,
        762,534,916,582,542,665,0,677],down(c,260,619,plum,rose),316);
    sharp([279,252,331,296,311,273,355,308,404,418,343,342,326,349,289,315,263,290],"#e05a40",498);
    box(c,0,255,2400,505,down(c,308,694,"#ffae5300","#ffb95274","#ffbd7581"));
  }

  function township(c){
    // In the last bend of the pass, sunlight catches the roofs first.
    for(let row=0;row<3;row++){
      const y=x=>477+row*37+18*cos(x*.013+row*2)-97*Math.pow(Math.abs((x-1072)/1060),2);
      const edge=[0,764];
      for(let x=0;x<2273;x+=4)edge.push(x,y(x));
      poly(c,[...edge,2273,764],down(c,395+row*43,569+row*43,...[
        ["#b34246","#eb6b49"],["#ffdf82","#b04042"],["#ffe295","#f88e5b"]][row]));
      for(let i=0;i<342;i++){
        const x=range(0,2273,i,74+row);
        if(row>0 && sin(x*.017+.5*row)<-.42)continue;
        const h=range(24,83,i,16+row)*(1.36-.57*cos(x*.035+row));
        poly(c,[x-h*.188,y(x)+7,x,y(x)-h*.66,x+h*.181,y(x)+8],
          row===2?auburn:row===1?"#9d3b47":"#ca5246");
      }
      if(row===1){
        for(let i=0;i<24;i++){
          const x=i*103+36*sin(i*3.1);
          if(Math.abs(x-1323)<88)continue;
          cottage(c,x,Math.min(y(x)+46,529),range(.48,1.17,i,285),day,false,3+i%3);
        }
        cottage(c,1337,521,1.18,day,true,3);
      }
    }
    box(c,0,362,2273,234,down(c,389,591,"#f7863900","#ffa5508a","#ffbc59"));
    for(let i=0;i<31;i++){
      const x=i*81;
      cottage(c,x,541+8*sin(i*8),range(.28,.77,i,926),day,false,2+i%2);
    }
    box(c,0,417,2273,157,down(c,463,568,"#ffa54e00","#ffb354a1"));
  }

  // Along-track distance. Integrate a smooth change in speed, ending at rest.
  function position(f){
    const r=clamp((f-588)/60);
    return .040*(Math.min(f,588)-537+60*(r-r*r*r+.5*r**4));
  }
  function way(c,z){
    const scale=q=>3.25/(q-z);
    const brick=(x,a,u,b,fill)=>poly(c,[x*a,a*550,u*a,a*550,u*b,b*550,x*b,b*550],fill);
    box(c,-970,0,1940,555,down(c,0,552,"#ffcd77","#fff1c2","#ffcca8","#d05856"));
    // Downhill banks are in shade except for the cut nearest the platform.
    brick(-870,.002,834,1.033,down(c,0,560,rose,"#5d1c40",ink));
    brick(-798,.002,844,1.033,down(c,0,560,"#f78a4b",wood,plum));
    for(let i=0;i<104;i++){
      const dist=3.05+i*.243;
      if(dist-z<2.94)continue;
      const a=scale(dist),b=scale(dist+.161);
      brick(-776,b,776,a,down(c,0,550,"#df6240","#5a2142",ink));
      brick(-772,b,774,scale(dist+.135),"#f5935099");
      brick(-772,b,774,scale(dist+.15),"#ffd68699");
      for(const d of [-1,1]){
        brick(421*d,a,591*d,scale(dist+.15),deep);
        const u=range(669,780,i,d+6)*d;
        oval(c,u*a,a*550,range(4,62,i,d+17)*a,a*6.2,"#ffb86d");
        oval(c,u*a,a*549,range(3,54,i,d+17)*a,a*4.1,"#ffe59e");
      }
    }
    // The tie spacing falls below two pixels near the horizon. Let the
    // light and dark bands converge to their local average before that point.
    brick(-792,0,812,.68,down(c,0,375,"#ff9a51",[.34,"#b54d40"],
      [.55,"#903342aa"],[.77,"#5820444b"],"#41183500"));
    for(const d of [-1,1]){
      const x=d*506;
      brick(x-49,0,x+49,1.03,ink);
      brick(x-23,0,x+23,1.03,down(c,0,552,"#fffece","#fff6b8","#ff9c4b","#a14358"));
      brick(x-17,0,x-12,1.03,"#fff3b6");
      brick(x+12,0,x+29,1.03,"#acf2ff4d");
    }
    poly(c,[-30,9,-1005,345,-1010,656,-25,16],down(c,9,454,rose,ink));
    poly(c,[-28,9,-1014,366,-1016,-5],down(c,0,385,"#ffe292","#ffb55b","#f8804d","#a14152"));
    poly(c,[-41,13,-1010,390,-1011,356],day.face);
    poly(c,[-16,5,-989,308,-993,292],glow);
    // Fresh snow, a few narrow slashes of gold and long shadows.
    for(let i=0;i<244;i++){
      const dist=range(3,22,i,68);
      if(dist-z<2.1)continue;
      const a=scale(dist);
      const x=range(863,3093,i,371)*a;
      const size=range(10,156,i,176)*a;
      oval(c,x,a*550,size,range(.76,6,i,825)*a,i%4?"#ffefd2c2":"#dd6e546a",.042);
      oval(c,-x,a*274,size*.85,range(.55,5,i,807)*a,i%3?"#fff5c7b4":"#a734475e");
    }
  }

  // The gable is perpendicular to travel. Return walls, fascia and beams
  // converge on the same point as the rail, so the side stays in perspective.
  function terminus(c,z,f){
    const k=3.25/(10.44-z),back=3.25/(16.9-z);
    c.save();c.scale(k,k);c.translate(-1605,307);
    const depth=back/k;
    const side=(x,y,h,fill,t=1,b=depth)=>{
      const X=u=>1605+(x-1605)*u,Y=(u,d=0)=>-307+(307+y+d)*u;
      poly(c,[X(t),Y(t),X(b),Y(b),X(b),Y(b,h),X(t),Y(t,h)],fill);
    };
    poly(c,[-1549,158,-495,-57,714,-111,482,58,-1481,304],plum);
    poly(c,[-1881,108,0,-111,784,-105,475,9,-470,211],auburn);
    // Storage wing and illuminated return wall.
    side(475,-602,602,"#e35332");
    side(475,-626,214,"#a32133");
    side(475,-152,140,"#ad3130");
    for(let j=0;j<6;j++){
      const t=1-(j+.15)*(1-depth)/6,b=t-.062*(1-depth),end=t-.091*(1-depth);
      side(478,-420,262,auburn,t,end);
      side(481,-410,225,glow,t-.012*(1-depth),b);
      side(481,-394,134,day.face,t-.012*(1-depth),b);
      side(482,-318,13,auburn,t,end);
      side(480,-181,42,plum,t,end);
      side(481,-584,584,plum,t,t-.012*(1-depth));
    }
    side(477,-73,70,ink);
    side(586,-607,65,"#83203a");
    side(586,-622,26,glow);
    // Morning light picks up the folds in the snow.
    const X=(x,q)=>1605+(x-1605)*q,Y=(y,q)=>-307+(307+y)*q;
    const roof=(x,y,u,v,fill)=>poly(c,[x,y,X(x,depth),Y(y,depth),X(u,depth),Y(v,depth),u,v],fill);
    roof(0,-1144,586,-604,day.face);
    roof(12,-1099,557,-601,"#ffc266");
    for(let i=0;i<8;i++){
      const a=.07*i+.36;
      const px=X(0,a),py=Y(-1127,a);
      if(a>=depth)poly(c,[px,py,X(16,a+.022),Y(-1107,a+.022),
        X(580,a-.063),Y(-604,a-.063)],"#fff7d5");
    }
    // Chimney, hood and a ribbon of steam slipping sideways into the cold.
    box(c,-317,-1070,113,373,plum);
    box(c,-227,-1069,23,361,haze);
    box(c,-331,-1097,138,39,ink);
    box(c,-333,-1113,138,23,day.face,10);
    for(let i=0;i<24;i++){
      const t=((f*.009+i/24)%1+1)%1;
      const x=-268-351*t*t-23*sin(9*t-.019*f),y=-1119-237*t+26*t*t;
      c.save();c.globalAlpha*=.3*(1-t)*tween(t,0,.13);
      oval(c,x,y,44+125*t,19+68*t,day.face);
      c.restore();
    }
    // Cross braces and clapboard siding.
    poly(c,[-476,0,-476,-653,0,-1114,476,-653,476,0],down(c,-1034,-35,"#a41f2f",red,rose));
    for(let y=-633;y<0;y+=21){
      box(c,-476,y,951,4,"#7c1c3557");
      box(c,-476,y+7,951,3,"#ff914242");
    }
    poly(c,[-476,-650,1,-1115,477,-650,477,-510,3,-826,-476,-488],plum);
    for(let i=-4;i<=4;i++){
      let y=-870+Math.abs(i)*75;
      box(c,i*104-6,y,13,-y-516,wood);
    }
    box(c,-467,-547,932,50,auburn);
    box(c,-484,-534,965,7,glow);
    box(c,-466,-500,932,27,plum);
    for(const x of [-477,-397,-159,159,392,448]){
      box(c,x,-516,26,514,plum);
      box(c,x+20,-516,10,510,haze);
    }
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      poly(c,[-47,-1118,57,-1098,580,-576,549,-541,-66,-1030],ink);
      poly(c,[-9,-1125,16,-1112,587,-591,571,-569,-13,-1081],glow);
      poly(c,[-37,-1127,4,-1153,604,-607,576,-588,-23,-1106],day.face);
      box(c,463,-661,34,449,plum);
      line(c,354,-718,495,-564,plum,30);
      line(c,354,-721,495,-571,haze,7);
      line(c,455,-572,527,-662,ink,16);
      oval(c,540,-626,94,18,day.face,.28);
      for(let i=0;i<4;i++){
        const x=480+i*26,y=-664+18*i;
        poly(c,[x,y,x+8,y,x+5,y+47+23*sin(2*i)],day.face);
      }
      c.restore();
    }
    box(c,-476,-83,952,83,ink);
    // A pair of arched windows and a double door.
    for(const u of [-263,0,263]){
      c.save();c.translate(u,-292);
      const door=u===0,h=door?282:149;
      disk(c,0,0,108,plum);
      box(c,-108,-10,216,h+24,plum);
      disk(c,0,0,89,"#ffb149");box(c,-89,0,178,h,"#ffb149");
      disk(c,0,0,73,ink);box(c,-72,-5,144,h+5,ink);
      const lit=down(c,-50,133,"#fffce1","#ffd66e","#ff923c");
      disk(c,0,0,63,lit);box(c,-63,-7,126,133,lit);
      for(let i=0;i<3;i++){
        const y=-1+i*57;
        box(c,-67,y,134,9,plum);
      }
      for(const sign of [-1,1]){
        line(c,0,0,sign*46,-44,plum,8);
        if(!door)box(c,sign*25-5,0,10,138,plum);
        else{
          box(c,sign*36-22,148,43,103,wood,3);
          disk(c,sign*16,127,7,glow);
        }
      }
      box(c,-7,-4,14,h+4,ink);
      box(c,-121,h+6,242,19,ink);
      box(c,-117,h+1,243,13,day.crystal,5);
      light(c,0,37,213);
      c.restore();
    }
    // Pale enamel clock, approaching seven.
    c.save();c.translate(0,-724);
    for(const [r,color] of [[179,ink],[167,glow],[159,wood],[146,ink],[134,day.face]])disk(c,0,0,r,color);
    for(let i=0;i<60;i++){
      c.rotate(TAU/60);
      line(c,0,-126,0,i%5===4?-98:-118,plum,i%5===4?10:3);
    }
    line(c,0,0,-31,69,ink,16);line(c,0,0,-12,-103,ink,11);
    c.save();c.rotate(f*.0035);
    line(c,0,19,0,-118,red,4);c.restore();
    disk(c,0,0,14,ink);disk(c,0,0,7,glow);c.restore();
    box(c,-125,-528,250,88,ink,7);
    box(c,-121,-523,242,78,glow,6);
    box(c,-114,-517,228,66,auburn,5);
    Post.wing(c,38,-484,1.18,day.face,auburn);
    for(let j=0;j<3;j++){
      box(c,-199-j*23,-18+j*16,398+46*j,34,ink,5);
      box(c,-194-j*23,-18+j*16,395+46*j,13,glow,5);
    }
    oval(c,315,0,141,22,day.face);
    oval(c,360,-19,53,16,day.face);
    oval(c,-366,38,182,17,"#e15e46");
    c.restore();
  }

  function lamp(c){
    // Crossed wrought iron under a glass lantern.
    poly(c,[-46,-16,-36,-134,-14,-181,-11,-726,11,-726,14,-181,36,-134,46,-16],ink);
    box(c,-9,-711,5,610,haze);
    for(const [y,w,h] of [[-18,57,21],[-47,49,23],[-152,42,23],[-183,22,11],
      [-647,24,15],[-673,35,12],[-693,61,23],[-723,78,16],[-846,86,32]]){
      box(c,-w,y,w*2,h,ink,5);
      box(c,-w,y,w*1.38,4,haze);
    }
    poly(c,[-75,-822,75,-822,51,-703,-51,-703],ink);
    poly(c,[-57,-821,57,-821,37,-718,-37,-718],down(c,-817,-733,glow,"#fffee6"));
    line(c,-28,-822,-15,-718,plum,5);
    line(c,28,-822,15,-718,plum,5);
    poly(c,[-98,-838,0,-944,98,-838],ink);
    poly(c,[-98,-836,-3,-937,-41,-838],haze);
    poly(c,[-105,-837,-10,-949,0,-925,-77,-842],day.face);
    disk(c,0,-943,12,ink);box(c,-3,-991,6,46,plum);
    light(c,0,-771,218);
    oval(c,-47,-2,80,19,day.face);
    oval(c,37,9,76,14,day.face);
  }
  function postbox(c){
    // Cast-iron pillar with the same sign as the train and the letter.
    oval(c,2,-457,120,75,red);
    box(c,-121,-450,241,444,grad(c,-121,0,120,0,haze,red,rose,wood,plum));
    for(let i=0;i<9;i++){
      box(c,-107+26*i,-169,7,113,"#751e2f6e",4);
    }
    box(c,-136,-58,270,61,plum,8);
    box(c,-128,-61,252,5,haze);
    box(c,-148,-462,293,37,wood,9);
    box(c,-148,-462,175,7,haze);
    path(c,"M-155 -462Q-129 -501 -93 -514Q-57 -554 -22 -548Q37 -561 90 -521Q135 -517 154 -463C92 -447 81 -473 52 -455S-41 -442 -57 -439Q-127 -449 -155 -462",day.face);
    poly(c,[-148,-466,-41,-522,10,-545,37,-542,87,-522,115,-508,148,-464],
      grad(c,-90,0,144,0,day.face,glow,"#f99154"));
    box(c,-94,-373,181,55,glow,8);box(c,-88,-366,169,43,ink,5);
    box(c,-99,-382,192,17,wood,3);
    box(c,-99,-382,170,6,glow);
    Post.wing(c,28,-242,1.27,glow,rose);
    box(c,-92,-199,182,6,haze);
    oval(c,-113,-17,89,22,day.face);oval(c,-144,1,117,17,"#ffdf96");
    oval(c,67,2,84,17,day.face);
  }
  function yard(c,z){
    const q=dist=>3.25/(dist-z);
    const shadow=(x,y,h,w=90)=>{
      poly(c,[x-w,y,x+w,y,x+.78*h+w,y+.26*h,x+.86*h-w,y+.26*h],wood+"bf");
      poly(c,[x,y,x+31,y,x+.87*h,y+.28*h],ink);
    };
    for(let i=0;i<38;i++){
      const d=36-i*.648,k=q(d);
      const x=range(1354,4313,i,679)*k;
      const h=range(412,1252,i,522)*k;
      const y=538*k;
      shadow(x,y,h,h*.11);
      if(i%4!==1)fir(c,x,y,h,i<18?auburn:plum,haze,i);
      if(i%5===0)oval(c,x,y,h*.26,h*.028,glow);
    }
    for(let i=0;i<19;i++){
      const d=35-i*.83,k=q(d);
      let x=-range(1271,5212,i,318)*k;
      fir(c,x,247*k,range(621,1334,i,65)*k,wood,haze,i);
    }
    // A rail fence arcs past the nearest tree.
    for(let i=0;i<20;i++){
      const a=q(28-1.12*i),b=q(28-1.12*(i+1));
      const xa=a*1437,xb=b*1437;
      for(const h of [358,445]){
        poly(c,[xa,h*a,xb,h*b,xb,(h+34)*b,xa,(h+34)*a],ink);
        poly(c,[xa,h*a,xb,h*b,xb,(h+8)*b,xa,(h+8)*a],glow);
      }
      poly(c,[xa-10*a,a*533,xa+12*a,a*528,xa+541*a,a*702,xa+498*a,a*702],wood);
      box(c,xa-25*a,284*a,50*a,255*a,plum);
      box(c,xa-25*a,284*a,12*a,255*a,haze);
      oval(c,xa-2*a,288*a,36*a,22*a,day.face);
    }
    for(let i=0;i<6;i++){
      const k=q(26-i*3.52),x=k*1116,y=k*541;
      shadow(x,y,k*902,57*k);
      c.save();c.translate(x,y);c.scale(k,k);lamp(c);c.restore();
    }
    for(const [d,x,h] of [[12.2,1935,1334],[10,1808,1536],[9.9,2182,1995],[8.4,2044,1293]]){
      const k=q(d);
      shadow(x*k,k*549,h*k,139*k);
      c.save();c.scale(-1,1);
      fir(c,-x*k,549*k,h*k,ink,red,x);
      c.restore();
      oval(c,x*k,k*539,243*k,33*k,day.face);
    }
    c.save();
    const m=q(9.87);
    c.scale(m,m);c.translate(993,544);
    shadow(0,0,748,184);postbox(c);
    c.restore();
  }
  function swifts(c,f){
    const t=f-537;
    for(const [x,y,k,p] of [[0,0,1,0],[-72,-36,.82,.64],[-52,38,.7,.25],[-121,56,.52,.2]]){
      c.save();c.translate(801+t*3.8+x,290-t*.68+y+12*sin(t*.035+p));
      const wing=Math.cos(.267*t+p*5);
      c.rotate(-.08+sin(t*.069+p)*.083);c.scale(k,k);
      poly(c,[-24,-16*wing,-10,-10*wing-2,0,0,13,-13*wing-3,27,-20*wing,
        13,-8*wing+1,0,6,-12,-6*wing],auburn);
      poly(c,[-9,7,-2,1,9,-1,-2,6],plum);
      c.restore();
    }
  }
  function dawn(c,f){
    const z=position(f);
    sky(c,f,true,1124,362-.14*(f-537),253);
    c.drawImage(plate("apricot",2400,965,alps),-157,0);
    c.save();c.translate(960,534);
    c.scale(1+z*.009,1+z*.009);
    c.drawImage(plate("township",2273,765,township),-1072,-534);
    c.restore();
    c.save();c.translate(960,534);
    way(c,z);
    yard(c,z);
    terminus(c,z,f);
    c.restore();
    swifts(c,f);
  }

  const navy="#132b50",carmine="#ba2827";
  function leaf(c){
    box(c,0,0,1920,1080,grad(c,-140,51,1400,991,"#ffedbc","#fff0c9","#f5ce91"));
    for(let i=0;i<16250;i++){
      const x=range(0,1920,i,249),y=range(0,1080,i,419),k=noise(i,72)**3;
      line(c,x,y,x+5*k,y+range(-3,3,i,94),i%3?"#7138111f":"#fff9cc70",range(.39,1.7,i,38));
    }
    for(const y of [0,1038]){
      for(let i=-1;i<26;i++){
        const x=i*84;
        poly(c,[x,y,x+54,y,x+31,y+42,x-23,y+42],i%2?navy:carmine);
      }
      const h=y>0?y-16:y+56;
      box(c,0,h,1920,2,"#b07654");
    }
    const x=466;
    Post.wing(c,x+37,259,1.42,carmine,"#ffefbf");
    for(const d of [-1,1]){
      for(const y of [254,265]){
        line(c,x+132*d,y,x+274*d,y,navy,y===254?4:2);
      }
      const u=x+115*d;
      poly(c,[u-8,259,u,247,u+8,259,u,271],carmine);
    }
  }
  function delivery(s,f){
    const c=s.c;
    const p=tween(f,606,662,"glide"),a=-.073*p;
    const x=mix(960,1341,p),y=mix(540,497,p),k=mix(1920/528,1.574,p);
    const stock=plate("final-paper",1920,1080,leaf);
    const face=plate("station",1920,1080,()=>{});
    dawn(face.getContext("2d"),f);
    c.drawImage(stock,0,0);
    const read=tween(f,652,669,"release");
    if(read>0){
      s.scope(ctx=>{
        ctx.globalAlpha=read;
        const style={font:s.font("post"),weight:400,align:"center",color:navy};
        const l=tween(f,655,669,"release");
        s.text("夜邮",474,562+21*(1-read),{...style,id:"title",size:277,tracking:.067,audit:f>=669});
        ctx.globalAlpha=l;
        s.text("NIGHT POST",472,698+17*(1-l),{...style,id:"translation",size:72,
          tracking:.168,color:carmine,audit:f>=669});
      });
    }
    // The picture itself continues to play inside the perforated white frame.
    c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);
    c.save();
    c.shadowColor="#63241978";c.shadowBlur=16*p*s.scale;
    c.shadowOffsetX=7*p*s.scale;c.shadowOffsetY=13*p*s.scale;
    c.fillStyle="#fffae7";c.fill(Post.edge);c.restore();
    box(c,-275,-160,550,361,navy);
    box(c,-272,-157,544,355,"#fff1c5");
    box(c,-267,-151,534,302,navy);
    c.drawImage(face,-264,-148.5,528,297);
    Post.print(c,"24",1,190,45,navy,"center",1.6);
    for(const d of [-1,1]){
      for(const y of [171,178])line(c,d*58,y,d*260,y,navy,1.7);
      const u=43*d;
      poly(c,[u-5,174,u,166,u+5,174,u,182],red);
    }
    c.restore();
    if(f>=660){
      const t=f-660,v=.789+.097*Math.exp(-t*.39)*cos(t*.81);
      c.save();c.translate(945,827);c.scale(v,v);c.rotate(-.27);
      Post.strike(c);c.restore();
    }
  }
  function arrive(s,f){
    if(f<553 && tunnel(s,f))return;
    if(f<607)dawn(s.c,f);
    else delivery(s,f);
  }
  Object.assign(Post,{tunnel,arrive});
})();

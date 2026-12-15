/* Two passes through the same valley, before midnight and at first light. */
(() => {
  "use strict";
  const {mix,noise,TAU,clamp,PI,sin,cos,range,tween,inks,box,oval,disk,path,poly,line,ring,
         grad,down,halo,sheet,plate,ridge}=Post;
  const LAKE=788,RAIL=609;
  const night={
    sky:["#030f33","#0c2866","#1b56aa","#76bbdf","#b3e3ef"],
    crystal:"#e2f5ee",lit:"#90d8ef",ice:"#4e9adc",edge:"#2867c4",
    face:"#f0f6df",cool:"#a8e8fd",step:"#5aaee7",
    base:"#11418c",wall:"#163778",shadow:"#102655",deep:"#0d1c4a",
    foot:"#2369ac",mist:"#6bb2da",pines:"#0a234f"
  };
  const day={
    sky:["#473b76","#ae5773","#e8684d","#ffac54","#ffde7d"],
    crystal:"#ffedb9",lit:"#ffc478",ice:"#f58e54",edge:"#e56040",
    face:"#fff5d2",cool:"#ffd59b",step:"#ffa953",
    base:"#a33d46",wall:"#853049",shadow:"#602044",deep:"#402047",
    foot:"#ba4640",mist:"#ffa862",pines:"#522448"
  };

  // Hand-cut planes follow the grain of the snow instead of a regular triangle mesh.
  function summit(c,m) {
    const flank=[-140,372,-7,321,39,333,117,256,138,265,181,238,215,198,242,216,280,207,
      305,168,334,177,404,100,429,80,472,119,491,145,525,180,563,172,644,250,687,266,704,280,
      768,294,795,331,838,360,916,379,967,425,1031,452,1064,479,1197,586,1240,752,-140,752];
    poly(c,ridge(flank,30,7,.46),down(c,75,690,m.face,m.cool,m.ice));
    // The mountain's spine. The light comes from the right.
    const cut=(p,color,id=79,grain=8)=>poly(c,ridge(p,id,grain,.49),color);
    cut([-140,372,-7,321,39,333,117,256,138,265,181,238,215,198,242,216,280,207,
      305,168,334,177,404,100,429,80,409,127,393,156,402,160,362,207,349,257,311,302,315,316,
      300,340,325,323,345,327,304,397,238,486,252,481,174,610,-140,695],
      down(c,73,610,m.ice,m.base,m.wall),30,7);
    cut([-100,368,35,340,121,261,89,318,128,305,1,434,-100,480],m.step,35);
    cut([100,328,212,205,157,287,150,303,118,353,145,337,69,446,-25,523],m.wall,1);
    cut([133,411,236,228,298,189,247,273,225,328,248,288,260,288,222,393,155,463,92,533],
      down(c,210,509,m.edge,m.shadow));
    cut([218,382,296,241,301,211,350,176,410,100,348,200,313,225,298,267,287,268],
      m.wall,31);
    cut([313,396,376,286,388,263,405,253,398,235,412,198,392,219,423,125,451,118,446,179,
      424,249,428,272,402,304,377,367,308,446],m.step);
    cut([272,478,384,309,408,291,393,338,369,352,355,400,389,367,430,297,441,299,397,438,
      267,586,165,635],m.base,14);
    cut([118,284,138,269,118,318,69,358],m.crystal,18,4);
    cut([215,199,244,215,282,205,223,250,231,239,201,252,163,298],m.cool,13,5);
    cut([309,168,328,175,251,258,278,214],m.crystal,48,5);
    cut([332,189,354,150,414,93,398,120,372,143],m.cool,11,5);
    cut([404,164,448,101,476,140,466,129,471,160,445,130,432,135],m.crystal,61,4);
    cut([465,124,525,183,554,183,608,240,576,229,583,247,538,221,530,231,509,202,515,223,484,182],
      m.step,65);
    cut([479,182,496,228,528,281,497,254,484,271,479,237,460,227,462,196,446,235,451,166],m.ice,30,6);
    cut([425,402,467,271,485,290,482,325,493,310,517,280,509,336,499,338,461,397,410,493,
      369,531],m.edge,34);
    cut([622,238,690,269,746,298,693,294,702,307,655,276,636,282],m.step,65);
    cut([571,223,699,353,678,360,728,438,680,412,646,356,631,357,628,332,600,309,605,290,
      546,238,581,258],m.edge,46);
    cut([628,410,617,369,560,287,564,334,529,312,576,421,589,492,639,545,643,468],
      down(c,320,538,m.step,m.edge));
    cut([748,314,776,341,820,358,877,396,864,397,926,430,938,449,983,469,928,458,947,479,864,423,
      821,420,805,383,738,354,769,352],m.ice,36);
    cut([680,333,768,439,773,425,843,493,867,483,934,512,899,514,1040,613,732,614],m.step,172);
    cut([333,643,501,390,510,365,528,350,524,406,500,458,481,540,444,577],
      down(c,309,622,m.step,m.base));
    cut([446,556,583,466,642,399,678,458,711,484,719,500,788,541,841,570,1026,647,579,716],m.wall,541);
    cut([609,448,642,400,671,433,708,505,664,462,646,439,641,457,626,435,601,487,573,487],m.cool,184);
    cut([96,615,187,493,335,449,297,490,289,523,332,503,200,608],m.deep,186);
    // Thin cuts in the ink run downhill and stop at the next fold.
    for(const [x,y,u,v,n,fill] of [[418,102,304,301,69,m.cool],[359,194,192,432,60,m.lit],
       [391,290,304,423,54,m.step],[461,147,563,349,68,m.face],[564,181,712,313,62,m.crystal],
       [423,297,348,509,31,m.cool],[682,293,852,452,69,m.crystal],[291,227,239,359,42,m.ice]]){
      for(let i=0;i<n;i++){
        const k=noise(i,x),r=range(-23,23,i,x+2),a=mix(x,u,k)+r,b=mix(y,v,k);
        const l=range(.02,.28,i,x+4);
        poly(c,[a,b,a+(u-x)*l,b+(v-y)*l,a+range(1,5,i,y),b+5],fill+"87");
      }
    }
  }

  function hill(c,m,x,y,w,h,seed,shade,lite) {
    const side=range(.72,1.18,seed,277);
    const rim=ridge([x-w,y+h,x-w*.47,y+h*.42,x-w*.41,y+h*.45,x-w*.23,y+h*.21,
      x-w*.195,y+h*.24,x-w*.13,y+h*.09,x-w*.08,y+h*.101,x,y,
      x+w*.21,y+h*.34*side,x+w*.27,y+h*.3*side,x+w*.45,y+h*.55,x+w,y+h],seed,7,.57);
    poly(c,rim,shade);
    poly(c,ridge([x,y,x+w*.21,y+h*.34*side,x+w*.27,y+h*.3*side,x+w*.45,y+h*.55,x+w,y+h,
      x+w*.27,y+h*.64,x+w*.19,y+h*.49,x+w*.09,y+h*.55,x+w*.15,y+h*.43,x+w*.06,y+h*.32,
      x+w*.09,y+h*.43,x+w*.02,y+h*.29,x-w*.043,y+h*.33,x-.02*w,y+h*.24,
      x-w*.10,y+h*.46,x-w*.042,y+h*.18,x-w*.045,y+h*.09],seed,5,.5),lite);
    for(let j=0;j<9;j++){
      const a=range(.11,.29,j,seed),xx=x+a*w,yy=y+a*h*1.57;
      poly(c,[xx,yy,xx-w*.06,yy-h*.14,xx+w*.13,yy+h*.27,xx+w*range(.042,.09,j,seed+7),yy+h*.16],
        j%3?m.ice:m.edge);
    }
    for(let j=0;j<13;j++){
      const a=noise(j,seed)*.46,xx=x-a*w,yy=y+a*h*1.24;
      poly(c,[xx,yy,xx-w*.18,yy+h*range(.20,.44,j,seed+3),xx+noise(j,seed+1)*w*.05,yy],lite);
    }
  }

  function fir(c,x,y,h,base,snow,seed=0){
    const w=h*(.112+noise(seed,519)*.099);
    box(c,x-w*.107,y-h*.79,w*.21,h*.79,base);
    const levels=h>80?14:h>40?9:5;
    for(let i=0;i<levels;i++){
      const q=(i+1)/levels,t=y-h+q*h*.935,u=w*(.09+q*.97);
      const l=u*range(.71,1.18,i,seed+39),r=u*range(.72,1.19,i,seed+11);
      const length=h*(.095+.086*q);
      poly(c,[x,Math.max(y-h,t-length),x+r,t,x+r*.31,t-.04*length,
        x+r*.22,t+length*.151,x,t,x-l*.57,t+length*.126,x-l*.5,t-.05*length,x-l,t+.03*length],base);
      if(snow && q<.99){
        poly(c,[x,Math.max(y-h,t-length),x+r,t,x+.42*r,t-.16*length,x+.45*r,t-.07*length,x,t-.63*length],
          snow);
      }
    }
  }

  function sky(c,f,sun=false,mx=1262,my=303,r=194){
    const m=sun?day:night;
    box(c,0,0,1920,1080,down(c,-40,760,...m.sky));
    if(!sun){
      for(let i=0;i<285;i++){
        const x=range(-20,1920,i,890)+f*.016,y=noise(i,54)*535;
        const l=(1-y/614)*(.55+.45*sin(f*.029+noise(i,94)*TAU));
        const rad=range(.55,2.42,i,732);
        c.globalAlpha=.12+l*.7;
        if(i%17===0){
          const k=rad*3.5;
          poly(c,[x-k,y,x-1,y-1,x,y-k*1.54,x+1,y-1,x+k,y,x+1,y+1,x,y+k*1.54,x-1,y+1],"#e1fdff");
        }else disk(c,x,y,rad,"#ecf8ed");
      }
      c.globalAlpha=1;
    }
    const under=sun?"#ff782520":"#8bffff1a";
    disk(c,mx,my,r*3.42,halo(c,mx,my,r*3.42,
      sun?"#fff094df":"#cefff9ad",[.43,sun?"#ffd0574f":"#96f5ff44"],[.7,under],
      sun?"#fd884900":"#87eeff00"));
    if(!sun)ring(c,mx,my,r*1.32,"#e4ffff21",1.3);
    disk(c,mx,my,r*1.09,halo(c,mx,my,r*1.09,"#ffffef",[.89,"#fffac343"],"#ffe55f00"));
    disk(c,mx,my,r,down(c,my-r,my+r,"#fffbe8","#fff5c4",sun?"#fff8d5":"#fce49a"));
    if(!sun){
      // A few dry marks suggest the texture of a screen print on the moon.
      c.save();
      c.clip();
      for(let i=0;i<160;i++){
        const x=mx+range(-r,r,i,70),y=my+range(-r,r,i,39);
        const len=noise(i,551)**3;
        oval(c,x,y,31*len+2,2*len+.6,"#efbe6322");
      }
      for(const [x,y,l] of [[.59,-.77,.28],[.89,.29,.32],[.7,.55,.21],[-.99,.14,.36],[-.62,-.67,.18]]){
        oval(c,mx+x*r,my+y*r,l*r,l*r,"#fcb25818");
      }
      c.restore();
    }
    // Long thin veils of cloud hold the eye near the horizon.
    for(const [x,y,width,height] of [[1400,179,610,26],[1602,200,244,7],
        [759,303,588,18],[601,279,406,10],[904,345,490,21],[960,332,183,5],
        [1355,369,492,16],[1289,381,386,8],[352,323,269,12]]){
      const left=x-(f-128)*height*.054-(sun?45:0);
      const edge=left+width;
      poly(c,[left,y,left+width*.25,y-height*.23,left+width*.46,y-height*.3,
        left+width*.54,y-height*.81,left+width*.72,y-height,left+width*.81,y-height*.39,
        edge,y-height*.34,edge+width*.08,y,left+width*.52,y+height*.18],
        grad(c,left,y,edge,y,sun?"#ffecbe00":"#97cfe300",sun?"#ffefb2bb":"#b1e9fc6f",sun?"#ffcb8600":"#86ddff00"));
    }
  }

  function ranges(c,m){
    // Distant snow and a low peak repeat the silhouette behind the arches.
    for(const [x,y,w,h] of [[63,153,382,410],[809,304,409,303],[1783,180,471,401],[1620,286,365,330],
      [1167,432,366,227],[969,356,212,219],[1378,409,311,267]]){
      hill(c,m,x,y,w,h,x,down(c,y,y+h,m.lit,m.ice),m.crystal);
    }
    poly(c,ridge([0,591,387,417,485,422,730,491,987,466,1162,501,1235,471,1325,530,1514,464,
      1866,390,2276,415,2290,810,0,814],42,8,.73),down(c,410,689,m.ice,m.mist));
  }
  function peaks(c,m){
    c.save();c.translate(145,0);summit(c,m);c.restore();
    // The right wall has fewer planes to leave air around the moon.
    c.save();c.translate(2156,-4);c.scale(-.69,1);
    hill(c,m,171,176,647,463,712,down(c,180,594,m.edge,m.wall),m.face);
    hill(c,m,388,282,609,335,500,m.base,m.lit);
    c.restore();
    c.save();c.translate(1750,283);c.scale(.49,.73);summit(c,m);c.restore();
  }

  function cottage(c,x,y,k,m,steeple=false,n=2){
    c.save();c.translate(x,y);c.scale(k,k);
    const color=m.deep,light="#ffbd51";
    oval(c,-19,2,90,7,m.base+"be");
    oval(c,-37,6,64,2,m.lit+"b5");
    box(c,-34,0,68,18,m.wall);
    disk(c,0,-20,120,halo(c,0,-20,120,"#ffac47a8","#f8a33d20","#ffac4700"));
    if(steeple) {
      box(c,-18,-98,36,94,m.base);
      box(c,-18,-98,18,94,color);
      for(let j=0;j<3;j++)box(c,-13+j*10,-93,6,16,"#fff19a",3);
      poly(c,[-23,-101,0,-191,23,-101],color);
      poly(c,[0,-188,24,-101,8,-104],m.lit);
      line(c,0,-189,0,-211,m.deep,3);line(c,-7,-202,7,-202,m.deep,3);
      disk(c,0,-190,4,light);
      disk(c,1,-65,10,"#ffa83a");
      line(c,1,-72,1,-65,m.deep,2);line(c,1,-65,5,-61,m.deep,2);
    }
    const half=34+n*5;
    box(c,-half,-42,half*2,46,m.base);
    box(c,half-38,-42,38,46,color);
    box(c,-half+6,-86,9,45,m.pines);
    poly(c,[-half-7,-45,-half+16,-77,half-17,-77,half+8,-45],color);
    poly(c,[-half-8,-44,-half+15,-79,half-15,-79,half-41,-44],m.crystal);
    box(c,-half-7,-44,half*2-27,4,m.lit);
    for(let j=0;j<n;j++)box(c,-half+8+j*15,-32,8,15,j%2?"#fff0a5":light);
    box(c,half-28,-29,11,30,light);
    box(c,half-13,-27,8,13,"#fc9340");
    oval(c,2,7,64,4,m.ice);
    oval(c,34,4,28,3,m.crystal);
    c.restore();
  }

  function village(c,m){
    // Two coves. Place the tiny inhabited shore against a lighter mountain.
    box(c,0,414,2480,365,down(c,438,719,m.mist+"00",m.mist+"c5"));
    const slope=x=>559+37*sin(x*.0046)+33*sin(x*.00669+1.3)+29*cos(x*.0094);
    const sill=[-2,791];
    for(let x=0;x<2490;x+=8)sill.push(x,slope(x));
    sill.push(2490,791);
    poly(c,sill,down(c,460,773,m.base,m.pines));
    for(let i=0;i<1640;i++){
      const x=noise(i,832)*2460,h=range(6,35,i,88);
      poly(c,[x-h*.16,slope(x)+8,x,slope(x)-h,x+h*.16,slope(x)+8],m.base);
    }
    const heights=(x,row)=>565+row*49+31*sin(x*.0058-2.48+row*.67)+
      19*sin(x*.0103+.6)+11*sin(x*.0177-.86)+14*sin(x*.002+row);
    for(let row=0;row<4;row++){
      const y=x=>heights(x,row);
      const border=[0,817];
      for(let x=0;x<=2400;x+=5)border.push(x,y(x)+noise(x,312)*3);
      border.push(2400,817);
      poly(c,border,down(c,516+row*46,652+row*46,m.lit,m.foot,m.wall));
      for(let i=0;i<122;i++){
        const x=noise(i,row+45)*2400,q=y(x);
        oval(c,x,q+range(6,79,i,row+31),range(3,28,i,901),range(.3,2.1,i,921),m.lit+"70");
      }
      for(let i=0;i<590;i++){
        const x=noise(i,row+872)*2400;
        const grove=sin(.021*x+row)+.62*cos(.039*x+row);
        if(grove<-.28)continue;
        const h=range(11,41,i,row+27)*(1+.65*grove);
        fir(c,x,y(x)+range(11,39,i,384),h,row===3?m.pines:m.wall,m.ice,i);
      }
      // A cluster grows along the slope. Near drifts overlap the foundations.
      const homes=[
        [[304,.86,true],[236,.52],[368,.46],[413,.34],[1416,.39],[1460,.49],[1519,.58],
          [1583,.71,true],[1666,.44],[1940,.54],[2008,.40]],
        [[98,.59],[144,.38],[382,.56],[437,.40],[457,.43],[1037,.34],[1096,.41],[1142,.38],
          [1323,.38],[1413,.61],[1480,.48],[1542,.49],[1723,.59],[1777,.34],[2184,.6,true]],
        [[246,.45],[321,.53],[537,.54],[640,.32],[702,.39],[756,.49],[820,.42],[866,.72,true],
          [932,.39],[1136,.64],[1215,.55],[1281,.54],[1756,.59],[1818,.66],[2047,.36],[2107,.54]],
        [[590,.62],[655,.36],[788,.47],[974,.43],[1035,.38],[1218,.68],[1367,.48],[1940,.72]]
      ];
      for(const [x,k,b] of homes[row]){
        const yy=y(x)+21;
        cottage(c,x,yy,k,m,b,x%3+1);
        fir(c,x+k*42,yy+6,k*range(42,102,x,140),m.pines,m.lit,x);
      }
    }
    const edge=[0,790];
    const rise=x=>.6+.31*sin(x*.0044+1.42)+.26*sin(x*.0103);
    for(let x=0;x<2400;x+=6)edge.push(x,757-21*rise(x));
    edge.push(2400,790);
    poly(c,edge,m.deep);
    for(let i=0;i<730;i++){
      const x=range(0,2410,i,237),h=range(7,69,i,640)*rise(x)+4;
      fir(c,x,757-16*rise(x)+noise(i,67)*9,h,m.deep,m.base,i);
    }
    box(c,0,766,2460,24,m.foot);
    for(let i=0;i<250;i++){
      const x=range(0,2400,i,932),y=range(758,786,i,279);
      oval(c,x,y,range(3,64,i,403),range(.31,1.33,i,30),i%7?m.ice:m.crystal);
    }
    box(c,0,456,2440,314,down(c,456,770,m.mist+"00",m.mist+"22",m.pines+"5f"));
  }

  function valley(c,f,sun=false){
    const m=sun?day:night,t=f-(sun?537:129);
    const id=sun?"sun":"moon";
    sky(c,f,sun);
    c.drawImage(plate(id+"-pass",2290,800,p=>ranges(p,m)),-99-t*.094,0);
    c.drawImage(plate(id+"-range",2390,800,p=>peaks(p,m)),-130-t*.313,1);
    c.drawImage(plate(id+"-shore",2400,810,p=>village(p,m)),-149-t*.87,0);
  }
  Object.assign(Post,{LAKE,RAIL,sky,summit,night,day,cottage,valley,fir,hill});
})();

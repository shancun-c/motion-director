/* 芽历 · 9:16 发布片。所有时间均为从 0 起算的绝对帧，末帧 287。
   编辑图形见 garden.js，音乐见 score.json，片名和完整文案见 plan.json。 */
(() => {
  'use strict';
  const {sin,PI}=Math;
  const {mix:M,TAU}=MD;
  const {garden,star,ellipse,brush,gradient,print,layer,green}=Yali;
  const paper='#fffef4',lime='#d5f46c';
  const song='"Songti SC", "STSong", "Noto Serif CJK SC", SimSun, serif';
  const sans='"PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
  const photos=[18,48,78,108];
  const positions=[[308,725,-.042],[771,714,.034],[310,1320,.031],[770,1312,-.046]];
  function type(s,id,text,x,y,size,font=sans,weight=600,tracking=0,color=green,extras={}){
    return s.text(text,x,y,{id,align:'center',size,font,weight,tracking,color,...extras});
  }
  function round(c,x,y,w,h,r,color){
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=color; c.fill();
  }
  function opacity(c,p,fn){if(p>.001)layer(c,()=>{c.globalAlpha*=p;fn();});}
  function ink(c,path,color,width){brush(c,path,null,color,width);}
  function ring(c,x,y,r,color,width){
    c.beginPath(); c.arc(x,y,r,0,TAU); c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
  // The app mark borrows its leaf shape from the two first cotyledons.
  function mark(c,x,y,w){
    layer(c,()=>{
      c.translate(x,y); c.scale(w/100,w/100);
      round(c,-50,-50,100,100,25,green);
      c.lineJoin='round'; c.lineCap='round';
      ink(c,'M0 28 C-6 17 6 14 0 2 M-19 28 L19 28','#fff8dd',5);
      brush(c,'M1 11 Q-2 -16 -32 -14 Q-28 13 1 11',paper);
      brush(c,'M0 6 Q-3 -27 32 -30 Q31 4 0 6',lime);
      ellipse(c,-21,-27,5,5,'#ffbd48');
    });
  }
  function header(s,p){
    const c=s.c;
    opacity(c,p,()=>{
      c.translate(0,(p-1)*30);
      mark(c,358,164,75); s.reserve('app-mark',320,126,76,76);
      type(s,'app-name',s.plan.title,472,186,60,song,900,.03);
      s.line(563,143,563,187,'#48724e',2);
      type(s,'category','植物图鉴',680,179,38,sans,500,.11);
    });
  }
  function headline(s){
    const {c}=s;
    const [first,second]=s.plan.subtitle.split('，');
    const exit=s.at(113,10,'smooth'),enter=s.at(122,15,'release');
    const leave=s.at(191,13,'smooth');
    opacity(c,1-exit,()=>type(s,'action',first,540,376-50*exit,143,song,900,.012,green,{maxWidth:862}));
    opacity(c,enter*(1-leave),()=>type(s,'discovery',second,540,376+42*(1-enter)-48*leave,134,song,900,.01,green,{maxWidth:872}));
  }
  function backdrop(s){
    const {c,frame:f}=s;
    c.fillStyle=gradient(c,20,0,820,1900,'#fffdf0','#f5f1db','#e7e9cb');
    c.fillRect(0,0,1080,1920);
    // A pair of soft, printed silhouettes keeps the edge light moving.
    for(const side of [-1,1])layer(c,()=>{
      c.translate(side===1?1020:20,side===1?1660:290);
      c.scale(side,side); c.rotate(.058*sin(f*.039));
      const tint='#4967300b';
      ink(c,'M160 -180 C34 -51 72 174 -160 380',tint,15);
      for(let i=0;i<5;i++){
        const x=95-i*40,y=-62+99*i;
        ellipse(c,x-42,y-65,117,32,tint,.95);
        ellipse(c,x+61,y+4,114,32,tint,-.15);
      }
    });
  }
  function finder(s,capture,show){
    const {c}=s;
    opacity(c,show,()=>{
      c.lineCap='round'; c.lineJoin='round';
      const distance=1- .13*capture;
      for(const sx of [-1,1])for(const sy of [-1,1])layer(c,()=>{
        c.translate(363*sx*distance,430*sy*distance); c.scale(-sx,-sy);
        ink(c,'M1 63 V17 Q1 1 17 1 H65','#743f2640',11);
        ink(c,'M1 63 V17 Q1 1 17 1 H65',paper,7);
      });
    });
  }
  // Saved thumbnails are fixed exposures. No dates or vegetation advance in a still.
  const exposures = new Map();
  function thumbnail(day){
    if(exposures.has(day))return exposures.get(day);
    const sheet=document.createElement('canvas');
    sheet.width=280; sheet.height=320;
    // Use the stage's stable 2D backing also for the thumbnail's first draw.
    const c=sheet.getContext('2d',{willReadFrequently:true});
    c.translate(140,160); c.scale(.34,.34);
    garden(c,day,photos[day]);
    exposures.set(day,sheet);
    return sheet;
  }
  function miniature(c,day,tilt,scale){
    layer(c,()=>{
      c.rotate(tilt); c.scale(scale,scale);
      round(c,-77,-86,154,173,11,'#c4c9a4');
      round(c,-75,-84,150,169,10,paper);
      c.beginPath(); c.roundRect(-65,-74,130,148,6); c.clip();
      if(day<0) {
        c.fillStyle='#dfe4c0'; c.fillRect(-70,-80,140,160);
        brush(c,'M-65 34 L-24 -13 L-1 10 L23 -21 L65 29 L65 80 L-65 80','#acc091');
        ellipse(c,-29,-40,12,12,'#fff4c8');
      }else{
        c.drawImage(thumbnail(day),-66,-76,132,152);
      }
    });
  }
  function controls(s,g,push,show){
    const {c,frame:f}=s;
    opacity(c,show,()=>{
      c.translate(0,(1-show)*12);
      const day=1+Math.round(g);
      type(s,'day','第 '+day+' 天',226,1632,53,sans,600,.016);
      for(let j=0;j<4;j++)round(c,151+j*40,1664,29,8,4,j<day?green:'#c5cf9f');
      s.reserve('shutter',444,1530,192,192);
      ellipse(c,540,1626,96,96,paper);
      ring(c,540,1626,93,green,6);
      const radius=79-14*push;
      ellipse(c,540,1626,radius,radius,green);
      layer(c,()=>{
        c.translate(540,1626);c.scale(1-.15*push,1-.15*push);
        c.lineJoin='round'; c.lineCap='round';
        ink(c,'M-31 26 H31 Q41 26 41 16 V-11 Q41 -20 31 -20 H21 L14 -30 H-12 L-20 -20 H-31 Q-41 -20 -41 -11 V16 Q-41 26 -31 26Z',paper,5);
        ring(c,0,3,15,lime,5);
        ellipse(c,28,-10,3,3,paper);
      });
      layer(c,()=>{
        c.translate(854,1625);
        s.reserve('gallery',-106,-104,212,208);
        if(f<photos[0]+13)miniature(c,-1,.035,.91);
        for(let i=0;i<4;i++)if(f>=photos[i]){
          const a=s.at(photos[i],13,'settle');
          layer(c,()=>{
            c.translate(0,(a-1)*37);
            miniature(c,i,[.11,-.11,.13,-.08][i]+(1-a)*.16,a*.94);
          });
        }
      });
    });
  }
  function photo(s,i,x,y,z,angle,fan,spread,push,flash,liveG){
    const {c,frame:f}=s;
    const hero=i===3;
    const time=hero&&f<108?f:photos[i];
    const growth=hero&&f<108?liveG:i;
    const frameTime=hero&&spread>0?time+(f-194)*spread:time;
    layer(c,()=>{
      c.translate(x,y);c.rotate(angle);c.scale(z,z);
      const r=M(46,10,fan),border=M(18,27,fan);
      const left=-420-105*spread,top=-490-517*spread;
      const width=840+210*spread,height=980+855*spread;
      const L=left-border,T=top-border,W=width+2*border,H=height+border*2+150*fan*(1-spread);
      if(spread<.995)layer(c,()=>{
        c.shadowColor='#2e390e2c'; c.shadowOffsetY=20*z*s.scale; c.shadowBlur=39*z*s.scale;
        round(c,L,T,W,H,r+border*.65,paper);
      });
      layer(c,()=>{
        c.beginPath();
        c.roundRect(left,top,width,height,r*(1-spread)); c.clip();
        garden(c,growth,frameTime,spread);
        if(hero){
          finder(s,push,1-s.at(109,13,'smooth'));
          opacity(c,flash,()=>{c.fillStyle='#fffde5'; c.fillRect(-420,-490,840,980);});
        }
      });
      if((hero && (f<116 || f>=220)) || (f>=146 && f<195)){
        const canopy=[-117,-310,-398,-445][Math.ceil(growth)];
        s.reserve('plant-'+i,-349,canopy,698,409-canopy);
      }
      if(fan>0){
        const appear=s.at(140+i*3,8,'smooth')*(1-s.at(190,9,'smooth'));
        opacity(c,appear,()=>{
          const stamp=s.at(145+i*7,11,'release');
          const glint=sin(PI*s.at(145+i*7,12,'sine'));
          type(s,'record-'+i,'第 '+(i+1)+' 天',0,612,88,sans,600,.018);
          ellipse(c,-202,581,14+7*glint,14+7*glint,stamp>0?'#e5a125':'#c8c9a7');
          star(c,191,577,glint*46,'#e4a52c');
        });
      }
    });
  }
  function ending(s){
    const {c}=s;
    const arrive=s.at(215,12,'release'),rise=s.at(217,12,'release');
    opacity(c,arrive,()=>{
      c.translate(0,39*(1-arrive));
      mark(c,340,258,183); s.reserve('hero-mark',248,166,184,184);
      type(s,'brand',s.plan.title,661,339,199,song,900,.04);
    });
    opacity(c,rise,()=>{
      type(s,'tagline',s.plan.subtitle,540,483+32*(1-rise),65,sans,600,.017,green,{maxWidth:906});
    });
  }
  globalThis.drawFrame=s=>{
    const {c,frame:f}=s;
    c.lineJoin='round';c.lineCap='round';
    const g=s.at(25,18,'smooth')+s.at(55,18,'smooth')+s.at(85,18,'smooth');
    const push=Math.max(...photos.map(n=>s.at(n-5,6,'sine')*(1-s.at(n,8,'release'))));
    const flash=Math.max(...photos.map(n=>f<n?0:.47*(1-s.at(n,8,'release'))));
    const fan=s.at(116,31,'glide'),spread=s.at(195,28,'glide');
    if(spread<1){
      backdrop(s);
      header(s,1-s.at(191,13,'smooth'));
      headline(s);
      controls(s,g,push,1-s.at(110,11,'smooth'));
    }
    for(let i=0;i<4;i++){
      if(i<3 && (fan===0 || spread===1))continue;
      const [destX,destY,r]=positions[i];
      const hero=i===3;
      const release=hero?spread:0;
      const slide=hero?fan:s.at(119+i,27,'glide');
      const away=hero?0:s.at(193+i,20,'glide');
      const x=M(M(540,destX,slide),540,release)+(i===1?1:-1)*away*637;
      // The paper lifts with each plucked note. The photo inside stays frozen.
      const lift=sin(PI*s.at(145+i*7,13,'sine'));
      const y=M(M(966,destY,slide),1172,release)+(i<2?-1:1)*away*200-10*lift;
      const z=M(M(1-push*.012,.465,fan),1.32,release)*(1+.036*lift);
      const angle=r*slide*(1-release)*(1-.6*lift)+away*(i===1?.1:-.1);
      const alpha=hero?1:s.at(117+i,9,'smooth');
      opacity(c,alpha,()=>photo(s,i,x,y,z,angle,fan,release,push,flash,g));
    }
    if(f>=213)ending(s);
    print(c,.135);
  };
})();

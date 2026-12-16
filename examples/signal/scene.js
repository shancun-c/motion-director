/* Cut around the click. All timing is absolute, 30 fps. */
(() => {
  "use strict";
  const {mix,clamp}=MD;
  const chalk="#f9f7f2",orange="#ff5116",ink="#111316";
  const notes=[105,126,150,177], replay=notes.map(f=>f+210);
  // 121 frames recorded. The two edit points describe an exact 100-frame phrase.
  const head=14,tail=114;
  function peaks(s) {
    const raw=s.peaks.length?s.peaks.slice(90,211):Array.from({length:121},(_,i)=>
      .006+notes.reduce((sum,f)=>sum+(i+90>=f?Math.exp((f-90-i)/5):0),0));
    const high=Math.max(.001,...raw);
    return raw.map(n=>Math.sqrt(n/high));
  }
  function mark(s,x,y,size,color,step=1){
    s.scope(c=>{
      c.translate(x,y);c.scale(size,size);c.rotate(-.255);
      [22,37,54,39,24].forEach((h,i)=>{
        const v=MD.ease.release(clamp((step-.088*i)/.648));
        if(v)s.rect(10*i,-h*v/2,6.2,h*v,color,3.1);
      });
    });
  }
  function opening(s,take){
    const {w,h,tall,frame:f}=s;
    const u=s.at(0,36,"sine"),rush=s.at(22,18,"gather");
    s.fill(orange);
    // Oversized, deliberately masked duplicate. The full name returns on a clean plate.
    s.scope(c=>{
      const grow=1+.047*u+.22*rush;
      c.translate(w*.5,tall?441:h*.5);
      c.scale(grow,grow*(tall?1.22:1.28));
      s.text("Timbre",0,tall?0:208,{align:"center",size:tall?380:650,
        maxWidth:tall?958:1756,tracking:-.043,weight:700,font:s.theme.display,color:ink,audit:false});
    });
    const viewHeight=(tall?201:145)-11*u-48*rush;
    cameraUnit(s,{aim:[0,-11*rush,3],viewHeight,offset:[0,tall?-.061:.007],
      pose:[-.83+.45*u,.37-.29*u,.434-.235*u],aperture:.39+.9*rush,
      light:-.24+.5*u,stage:-1},take);
    mark(s,tall?103:129,tall?1728:137,tall?2.64:1.48,ink);
    s.text("01",w-(tall?83:125),h-(tall?156:103),{id:"edition",color:ink,
      align:"right",size:tall?174:121,weight:400,tracking:-.038});
  }
  function switchShot(s,take){
    const u=s.at(34,37,"sine"),snap=s.at(47,8,"gather")-s.at(55,12,"release");
    cameraUnit(s,{aim:[mix(-16.2,-12.9,u),-29,10-.29*snap],
      pose:[.56-.38*u,-1.039+.37*u,.417-.252*u],viewHeight:(s.tall?47:25)-3.7*u-.46*snap,
      aperture:mix(1.1,.63,u),light:-.16+.51*u,stage:0},take);
  }
  function grille(s,take){
    const u=s.at(68,24);
    cameraUnit(s,{aim:[-5.5+3.65*u,29+1.96*u,7.71+.55*u],viewHeight:s.tall?33:17.4,
      pose:[.24-.063*u,-1.09+.124*u,.54-.05*u],aperture:.84+.21*u,light:-.63+1.18*u,
      drift:[.084,.045],samples:s.scale<.71?15:45},take);
  }

  function protect(s,opts){
    const project=MD.perspective(s,opts),corners=[];
    for(const x of [-33,33])for(const y of [-54,54])for(const z of [-8,12])
      corners.push(project([x,y,z]));
    const left=Math.max(0,Math.min(...corners.map(p=>p.x))-14);
    const right=Math.min(s.w,Math.max(...corners.map(p=>p.x)));
    const top=Math.max(0,Math.min(...corners.map(p=>p.y))-14);
    const bottom=Math.min(s.h,Math.max(...corners.map(p=>p.y)));
    s.reserve("recorder",left,top,right-left,bottom-top,{safe:false});
  }

  function catchSound(s,take){
    const {tall,frame:f,w,h}=s;
    const u=s.at(90,101,"sine"),pull=s.at(90,31,"release"),rush=s.at(174,37,"glide");
    const vanish=s.at(168,16,"glide");
    const width=w*(tall?.87:.88);
    const camera=tall?199-9*u:143-8*u;
    const high=mix(camera-9*(1-pull),h*55.2/width,rush);
    const opts={
      aim:[0,-4*rush,2+6.36*rush],
      offset:[tall?0:(.231-.009*u)*(1-rush),tall?-.131*(1-rush):-.007*(1-rush)],
      pose:[(.56-.37*u)*(1-rush),(-.39+.29*u)*(1-rush),(-.345+.236*u)*(1-rush)],
      viewHeight:high,light:.243-.45*u,aperture:.45*(1-rush),stage:0,lens:2.57,
    };
    cameraUnit(s,opts,take);
    if(f>=184)return;
    if(f>=118 && f<175)protect(s,opts);
    const x=tall?w*.5:125,align=tall?"center":"left";
    s.scope(c=>{
      c.globalAlpha*=1-vanish;c.translate(0,-42*vanish);
      mark(s,tall?497:138,tall?162:285,tall?1.75:1.47,orange,s.at(90,17));
      for(const [i,text] of ["Catch","a sound."].entries()){
        s.use("type.mask",{x,y:(tall?374:572)+i*(tall?172:197),text,id:"phrase-"+i,
          size:tall?193:222,maxWidth:tall?890:846,align,font:s.theme.display,weight:700,tracking:-.037,
          color:chalk,start:97+7*i,frames:26});
      }
    });
  }

  function fibers(s,pulse){
    const {tall,frame:f}=s;
    const u=s.at(315,101,"sine");
    const unfold=s.at(302,25,"glide");
    // Follow the same left-to-right recording position through all four attacks.
    const scan=mix(-.56,.78,s.at(314,101));
    const macro=s.at(339,35,"glide")-s.at(391,25,"glide");
    const roll=tall?1.19:.04;
    s.use("fx.filaments",{phase:.025+.61*u+.00091*(f-315),focus:.68-.38*macro,
      roll:roll*unfold+s.at(324,91,"sine")*.39-.16*macro,scale:1.07+1.18*macro,
      energy:pulse*(1-s.at(402,13)),opening:unfold,pulse:scan/(1+1.18*macro),spread:1.02,skew:.18,
      aperture:.026+.077*macro,layers:192});
  }

  function signature(s,cut){
    const {w,h,tall,frame:f,c}=s;
    const u=s.at(421,118,"sine"),arrive=s.at(415,57,"glide"),coast=s.at(415,55,"release");
    const q=1-arrive;
    s.use("fx.filaments",{phase:.726+.148*u+.015*arrive,roll:tall?1.58-.43*arrive:.43-.029*arrive,scale:1.07+.33*arrive,
      center:tall?[.09,-.32*arrive]:[.46*arrive,0],layers:192,skew:.18-.306*arrive,spread:1.02+.46*arrive,
      aperture:.026+.002*arrive,focus:.68-.15*arrive,exposure:1-.15*arrive});
    const g=tall?c.createLinearGradient(0,321,0,1215):c.createLinearGradient(125,0,1360,0);
    g.addColorStop(0,"rgba(5,6,8,.967)");g.addColorStop(.42,"rgba(5,6,8,.925)");
    g.addColorStop(1,"rgba(5,6,8,0)");
    s.scope(()=>{c.globalAlpha=arrive;s.fill(g);});
    const opts={pose:[-.54+.16*u-.74*q,.28-.153*u+.07*q,.35-.14*u+.49*q],
      aim:[0,0,2],viewHeight:(tall?195:146)-4*u+44*q,lens:2.68,
      offset:tall?[0,-.119-1.06*(1-coast)]:[.237+.55*(1-coast),-.008],
      stage:-1,aperture:.23+1.57*q,light:-.36+.31*u};
    cameraUnit(s,opts,cut);
    if(f>=458)protect(s,opts);
    if(f<440)return;
    const x=tall?157:134,y=tall?428:655;
    const open=s.at(449,25,"release");
    mark(s,tall?496:147,tall?198:322,tall?1.71:2.09,orange,s.at(440,23));
    s.use("type.mask",{x,y,text:"Timbre",size:tall?277:301,maxWidth:tall?664:752,id:"name",
      font:s.theme.display,weight:700,tracking:-.037,color:chalk,start:449,frames:29});
    s.scope(()=>{
      c.globalAlpha*=s.at(458,13,"release");
      s.text("01",tall?845:916,y-(tall?116:135)-26*(1-open),
        {id:"number",size:tall?94:105,weight:400,tracking:-.035,color:chalk});
    });
    s.use("type.mask",{x:tall?w*.5:147,y:y+(tall?97:110),text:"Pocket recorder",
      size:tall?66:69,align:tall?"center":"left",id:"kind",weight:400,tracking:-.017,
      color:chalk,start:463,frames:25});
  }

  globalThis.drawFrame=s=>{
    const f=s.frame,take=peaks(s);
    if(f<36)opening(s,take);
    else if(f<69)switchShot(s,take);
    else if(f<90)grille(s,take);
    else if(f<315){
      if(f<230)catchSound(s,take);
      if(f>=211)splice(s,take,head,tail,fibers);
    }
    else if(f<415){
      const pulse=s.peaks.length?s.use("audio.pulse",{release:15,attack:3}):
        replay.reduce((x,n)=>f>=n?Math.exp((n-f)/7):x,0);
      fibers(s,pulse);
    }else signature(s,take.slice(head,tail));
  };
})();

/* Carry the same cut through the mark, the type, the sails and the final wipe. */
(() => {
  "use strict";
  function bearing(s){
    const v=s.tall,u=s.at(0,61,"sine"),hit=s.at(49,12,"gather");
    sail(s,{eye:[.25+.58*u,-1.63+.47*u,3.73-.26*u-.43*hit],
      aim:[1.5-.115*hit,-.045-.1*u+.06*hit,.12],roll:-.187+.092*u,
      focal:v?.959+.007*u:2.72-.205*u},[{wind:.79+.14*u}]);
  }
  function hoist(s){
    const t=s.at(60,32,"sine"),u=s.at(60,32);
    sail(s,{eye:[.219-.155*t,.746+.202*t,.319+.089*u],
      aim:[.058+.031*u,.93-.046*u,.02],roll:.23-.37*t,
      focal:s.tall?.99:2.36},[{wind:.91}]);
  }
  function tracking(s){
    const t=s.at(90,30);
    // Slow the cloth to a third of its speed for the two-beat pass over the lettering.
    sail(s,{eye:[.162+.392*t,.044+.212*t,.79+.09*t],
      aim:[.59+.401*t,.106-.218*t,.053],roll:-.193-.07*t,
      focal:s.tall?1.687:3.23},[{wind:.54,offset:.044-.63*t}]);
  }
  function number(s){
    const v=s.tall,t=s.at(120,35,"release");
    sail(s,{eye:[1.945+.694*t,-1.24+.247*t,1.376+1.378*t],
      aim:[1.938-.098*t,-.068,.113],roll:-.336+.236*t,
      focal:v?.931:2.31},[{wind:.846,offset:.035,art:1}]);
  }
  function parade(s){
    const v=s.tall,t=s.at(150,31,"sine");
    sail(s,{eye:v?[1.25+.64*t,-4.51,5.41]:[2.82+.27*t,-2.39,4.62],
      aim:v?[1.347,.476,-2.68]:[1.53,.172,-1.18],roll:v?-.262+.24*t:-.141+.215*t,
      focal:v?1.854:2.012},[
      {art:2,position:v?[.328,-.91,-5.47]:[3.57,-.612,-3.41],offset:.27},
      {art:0,position:v?[0,0,-1.92]:[0,0,-.45],wind:.77,offset:.62},
      {art:1,position:v?[-.126,.92,.423]:[-4.02,.74,-1.13],yaw:v?.014:.21,wind:.856}]);
  }
  function pennant(s){
    const v=s.tall,t=s.at(180,30,"glide");
    sail(s,{eye:[2.42+.146*t,-.28+.307*t,3.02-1.518*t],
      aim:[1.837+.287*t,.07-.295*t,.32-.491*t],roll:.21-.263*t,
      focal:v?.978+.07*t:2.39-.105*t},[{art:2,wind:.739-.43*t,offset:.79}]);
  }
  function blade(s,cut,color){
    const {w,h,tall:v}=s;
    const bleed=v?194:207;
    const path=v?[[0,0],[w,0],[w,cut-bleed],[0,cut+bleed]]:
      [[0,0],[cut+bleed,0],[cut-bleed,h],[0,h]];
    printKit.stripe(s.c,path,color);
  }
  function sweep(s){
    const length=s.tall?s.h:s.w;
    const u=s.at(323,23),v=s.at(323,23,"sine");
    const cut=-581+(length+793)*(.57*u+.43*v);
    // Integrate a moving straight edge analytically. Three temporal samples
    // would leave parallel ghosts where this stripe moves 150 px per frame.
    const blur=(length+793)*(.57+.43*Math.PI/2*Math.sin(Math.PI*u))*.41/22;
    const span=275+blur,bleed=s.tall?194:207,slope=2*bleed/1080;
    const from=cut+bleed-.5*blur,advance=span/(1+slope*slope);
    const g=s.tall?s.c.createLinearGradient(0,from,advance*slope,from+advance)
                  :s.c.createLinearGradient(from,0,from+advance,advance*slope);
    const {navy,orange,paper}=printKit;
    for(const [p,color] of [[0,paper],[blur,orange],[161,orange],
      [161+blur,navy],[275,navy],[span,navy+"00"]])g.addColorStop(p/span,color);
    s.fill(g);
  }
  function festival(s){
    const {tall:v}=s,{navy,orange,paper}=printKit;
    const rush=s.at(345,28,"release"),u=s.at(345,105);
    s.scope(c=>{
      c.translate(v?0:571,v?461:0);
      sail(s,{eye:[-4.68+2.28*u,1.82-.546*u,13.37+1.47*u-1.22*(1-rush)],
        aim:[0,2.65,0],roll:-.127+.146*u,focal:v?1.248:1.755,fleet:[[0,0,0]]});
    });
    const cut=(v?980:1056)+1205*(1-rush);
    blade(s,cut+109,navy);
    blade(s,cut+78,orange);
    blade(s,cut,paper);
    const left=v?127:144,y=v?159:148;
    const fly=s.at(342,18,"release");
    s.scope(c=>{
      c.globalAlpha=fly;
      const x=left+95*(1-fly);
      printKit.glide(c,x,y,208,orange);
      s.reserve("burgee",x,y-8,211,125);
    });
    s.use("type.mask",{id:"name",text:"逐风",x:v?93:113,y:v?687:705,
      size:v?437:406,tracking:.019,weight:400,color:navy,font:s.theme.display,start:351,frames:23});
    s.use("type.mask",{id:"latin",text:"UPWIND",x:left+238,y:y+96,size:101,
      tracking:-.043,weight:900,color:navy,start:354,frames:20});
    s.use("type.mask",{id:"event",text:"SAIL WEEK",x:left,y:v?876:913,size:67,
      font:s.theme.mono,tracking:.09,weight:400,color:navy,start:361,frames:19});
  }
  function launch(s){
    const u=s.at(210,60,"sine");
    sail(s,{eye:[-10.82*u,1.7+2.04*u,14-8.83*u],aim:[0,2.883-.531*u,0],
      roll:-.156*u,focal:s.tall?1.112+.035*u:2.431+.115*u,day:s.at(210,10,"sine"),
      fleet:[[0,0,0]]});
  }
  function race(s){
    const t=s.at(270,75),u=s.at(270,75,"sine"),v=s.tall;
    sail(s,{eye:v?[2+4.15*u,18+5*u,17-4*u]:[.8+8*u,17+9*u,16-8*u],
      aim:[1.44-1.04*t,.66,1.59+.81*u],roll:v?-.625+.896*u:-.55+.66*u,
      focal:v?1.027+.053*u:1.844+.106*u,
      fleet:[[4-.42*t,-5.5,2],[-2.26-1.33*t,1,0],[3-1.47*t,7.57,1]]});
  }
  globalThis.drawFrame=s=>{
    if(s.frame<60)bearing(s);
    else if(s.frame<90)hoist(s);
    else if(s.frame<120)s.use("fx.shutter",{samples:5,exposure:.47,content:tracking});
    else if(s.frame<150)number(s);
    else if(s.frame<180)parade(s);
    else if(s.frame<210)pennant(s);
    else if(s.frame<270)s.use("fx.shutter",{samples:3,exposure:.46,content:launch});
    else if(s.frame<345){
      s.use("fx.shutter",{samples:3,exposure:.38,content:race});
      if(s.frame>=323)sweep(s);
    }else festival(s);
  };
})();

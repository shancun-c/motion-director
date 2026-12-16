/* Citrus grove. Fold an outline about a vein. Cut colored wedges around a pith. */
MD.look("cutout",s=>{
  const {c,w,h,tall,theme:t}=s;
  const {TAU,noise,clamp}=MD;
  const dark="#155445", light="#377858", red="#d04421", peel="#ec6c25", gold="#ef9928";
  const sway=s.at(0,120,"sine");
  const open=(at,duration=22)=>s.at(at,duration,"settle");
  const stroke=(points,width,color,p)=>{
    s.use("shape.pen",{p,points,width:width+6,color:"#64350d15"});
    s.use("shape.pen",{p,points,width,color});
  };
  s.fill(t.paper);
  const anchor=[tall?w*.505:w*.752,tall?h*.654:h*.514];
  s.use("camera.dolly",{p:s.at(0,32,"glide"),
    from:[anchor[0]+31,anchor[1]+382,tall?2.42:2.65],
    to:[w/2,h/2,1],content:()=>{
    c.translate(...anchor);
    c.rotate(-.04+.076*sway);
    const leaf=(x,y,a,length,r,at,variant=0)=>{
      const q=open(at,32);
      const uv=clamp(q);
      if(!uv)return;
      const colors=[[light,dark],["#699056","#497849"],["#235c4c","#123f36"],
                    ["#d49221","#a76829"]][variant];
      const angle=a-.34*(1-q)+.068*Math.sin(sway*6+x);
      const profile=[[0,0],[.06,.31],[.17,.69],[.37,.96],[.53,1],
        [.68,.91],[.80,.72],[.91,.43],[1,0]];
      s.use("shape.fold",{p:q,x,y,length:length*(.68+.32*uv),width:r,angle,
        profile,colors,lift:.23+.19*Math.sin(.043*y+4*sway)**2,shadow:.26});
    };
    const fruit=(x,y,r,at,slice)=>{
      const q=open(at,31);
      if(!q)return;
      s.scope(()=>{
        c.translate(x,y);
        c.rotate(.17+.17*sway-.97*(1-q));
        c.scale(q,q);
        s.circle(14,23,r,"#81471336");
        s.circle(6,13,r,"#9e2c11");
        s.circle(0,0,r,slice?peel:red);
        c.beginPath();c.arc(0,0,r,.47,Math.PI+.47);c.closePath();
        c.fillStyle=slice?"#d04d1c":"#cd4019";c.fill();
        if(!slice){
          s.scope(()=>{
            for(let i=0;i<430;i++){
              const dx=2*noise(i,5)-1,dy=2*noise(i,17)-1;
              if(dx*dx+dy*dy>.88) continue;
              c.globalAlpha*=.8;
              s.circle(dx*r,dy*r,1+noise(i,89)*1.7,i%3?"#ff9a4382":"#ffcc7266");
              c.globalAlpha=1;
            }
          });
          s.circle(0,-r*.67,17,"#9e3215");
          for(let i=0;i<5;i++) {
            const a=TAU*i/5;
            s.line(0,-r*.7,Math.sin(a)*27,-r*.7+Math.cos(a)*21,"#54371a",9);
          }
          return;
        }
        s.circle(0,0,r*.90,"#ffe7b3");
        for(let i=0;i<9;i++){
          const u=open(at+5+i*2,17);
          if(!u)continue;
          s.scope(()=>{
            c.rotate((i+.5)*TAU/9);
            c.translate(15,0);
            c.scale(u,u);
            const a=Math.PI/9-.012;
            c.beginPath();
            c.moveTo(0,0);
            c.arc(0,0,r*.75,-a,a);
            c.closePath();
            c.fillStyle=[peel,gold,"#e55c22","#f38120"][i%4];
            c.fill();
            s.line(14,0,r*.7,-2,"#fdaa4080",4);
            if(i%3!==2) {
              c.beginPath();c.ellipse(r*.43,-7,12,4,.13,0,TAU);
              c.fillStyle="#ffecb4";c.fill();
            }
          });
        }
      });
    };
    stroke([[80,875],[52,472],[-18,256],[19,4],[-46,-202],[-81,-319]],24,dark,
            .46+.54*s.at(0,52,"release"));
    stroke([[21,349],[-169,190],[-218,20],[-201,-223]],15,dark,s.at(2,31,"release"));
    stroke([[9,141],[199,-64],[277,-280]],13,dark,s.at(4,38,"release"));
    const leaves=[
      [28,379,.18,370,100,-13,0],[31,383,2.77,275,103,-10,2],
      [-122,242,-2.77,377,104,0,1],[-213,37,-2.99,273,84,4,2],
      [11,304,-.59,426,115,9,2],[100,44,.03,379,116,10,1],
      [-218,-93,-2.03,288,84,15,0],[-203,-178,-2.93,312,81,18,2],
      [190,-57,-.35,307,92,22,0],[258,-223,-1.88,331,90,25,0],
      [-34,-157,-2.09,301,81,29,1],[-68,-280,-1.10,347,87,34,2],
      [265,-254,-.9,323,110,38,1]
    ];
    leaves.forEach(args=>leaf(...args));
    fruit(210,-113,146,18,false);
    fruit(-243,-18,132,33,false);
    leaf(173,-221,-2.89,156,53,35,0);
    leaf(-238,-115,-.95,166,69,42,1);
    fruit(-4,116,193,45,true);
    leaf(-54,323,2.93,256,74,68,0);
    leaf(185,285,.58,290,67,73,2);
  }});
  const x=tall?100:135;
  const opts={...s.lettering("display",{font:t.display,weight:700,tracking:-.024}),size:tall?227:208,maxWidth:tall?871:w*.408};
  const title=s.titleLines(s.plan.title,opts);
  const size=Math.min(title.size,title.lines.length>1?(tall?152:176):opts.size);
  const y=(tall?365:581)-(title.lines.length-1)*size*.52;
  s.scope(()=>{
    c.translate(x,y);c.rotate(-.043);
    title.lines.forEach((line,i)=>s.use("type.stagger",{...opts,text:line,size,x:0,y:size*i*1.09,
      start:25+i*4,frames:33,twist:-.27,distance:.45,id:"name-"+i}));
    const bottom=(title.lines.length-1)*size*1.09;
    const path=Array.from({length:38},(_,i)=>[5+i*6,bottom+63-Math.sin(i*.09)*8+noise(i,14)*3]);
    stroke(path,12,red,s.at(48,21,"release"));
    if(s.plan.subtitle) s.use("type.mask",{text:s.plan.subtitle,id:"tag",
      x:4,y:bottom+162,size:57,...s.lettering("sans",{weight:500,font:t.display,tracking:.05}),
      maxWidth:opts.maxWidth,start:60,frames:30});
  });
  s.use("fx.fiber",{p:1,opacity:.22,scale:1.6,blend:"multiply"});
  s.use("fx.fiber",{p:1,opacity:.09,scale:1.05,seed:835});
});

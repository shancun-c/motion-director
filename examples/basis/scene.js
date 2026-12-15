/* Each tile is one unit. Start with a hundred, keep the same eighty throughout. */
(() => {
  "use strict";
  const {clamp, ease, mix, noise} = MD;
  const BASE = 100, DOWN = .20, UP = .20;
  const LOW = BASE*(1-DOWN), BOUNCE = LOW*(1+UP), LOSS = BASE-LOW;
  const REQUIRED = LOSS/LOW*100;
  const brick = "#af3625", tide = "#126254", ink = "#172923", paper = "#f7f2e6";
  const label = "教学模拟";

  function header(s) {
    const {w,tall,theme:t} = s;
    const x=tall ? 72 : 112, top=tall ? 154 : 105;
    // Two offset numerators in a square form the recurring mark.
    s.rect(x,top-35,17,40,ink);
    s.rect(x+23,top-35,17,17,brick);
    s.rect(x+23,top-12,17,17,ink);
    s.text("涨跌之间",x+58,top,{font:t.display,weight:700,size:43,id:"masthead"});
    s.text(label + "   /   初始值 100",w-x,top,{align:"right",size:tall?36:32,
           tracking:.025,weight:500,id:"source"});
    s.line(x,top+39,w-x,top+39,ink,3);
  }

  // Passing a mask over one line must never cut into a neighbouring column.
  function rail(s, left, width, y, above, below, exit, paint) {
    s.scope(c => {
      c.beginPath();
      c.rect(left-10,y-above,width+35,above+below);
      c.clip();
      c.translate(0,-(above+below)*exit);
      paint(exit===0);
    });
  }

  function copy(s) {
    const {tall,theme:t,frame:f} = s;
    const left = tall ? 76 : 110;
    const width = tall ? 914 : 816;
    const big = {font:t.display, weight:700, tracking:-.022};
    const titleY = tall ? 356 : 321, baseline=tall ? 632 : 672, note=tall ? 841 : 903;
    const out = end => s.at(end-12,12,"sine");
    if (f < 255) {
      // The first line stays on screen and becomes the heading of the calculation.
      const collapse = s.at(85,25,"glide");
      const y = mix(tall?383:380,titleY,collapse) + (1-s.at(3,30,"glide"))*163;
      const q2=tall ? 578 : 603, q3=tall ? 800 : 860;
      const leave = out(255);
      const rateX = left+mix(295,256,collapse);
      const audit = !leave;
      s.scope(c => {
        c.beginPath();
        c.rect(left-10,titleY-144,width+35,470);
        c.clip();
        c.translate(0,-200*leave);
        s.text("先跌",left,y,{...big,size:mix(118,112,collapse),id:"down",audit});
        s.use("type.track",{...big,x:rateX,y,text:"20%",color:tide,size:mix(196,120,collapse),
                              from:.065,frames:24,id:"loss-rate",audit});
      });
      if (f<105) {
        rail(s,left,width,q3,164,64,s.at(84,15,"glide"),visible=>{
          s.use("type.stagger",{text:"能回本吗？",x:left-6,y:q3,size:tall?172:162,weight:700,
                   start:42,frames:21,tracking:-.035,twist:.045,id:"question",audit:visible});
        });
        rail(s,left,width,q2,156,49,s.at(88,16,"glide"),visible=>{
          s.use("type.mask",{...big,x:left,y:q2,text:"再涨",size:118,start:20,frames:16,
                   id:"up",audit:visible});
          s.use("type.mask",{...big,x:left+295,y:q2,text:"20%",color:brick,size:196,
                   start:24,frames:18,id:"gain-rate",audit:visible});
        });
        return;
      }
    } else {
      const [start,end,title] = [
        [255,405,"再涨 20%"],
        [426,480,"回到跌后的"],
        [480,555,"缺口占基数的"],
        [555,720,"跌 20% 后，回本要涨"],
      ].find(row => f < row[1]);
      rail(s,left,width,titleY,143,33,end===720?0:out(end),audit=>{
        s.use("type.mask",{...big,text:title,x:left,y:titleY,size:start===555?95:112,
               maxWidth:width,start,frames:18,id:"action",audit});
      });
    }

    const numeral = {font:t.display,weight:700,size:tall?302:352, id:"result",
                     x:left-8, y:baseline, maxWidth:width};
    if (f < 480) {
      const [from,to,at] = f<255 ? [BASE,LOW,195] : f<405 ? [LOW,BOUNCE,345] : [BOUNCE,LOW,435];
      const entering = s.at(102,17,"release");
      rail(s,left,width,baseline,baseline-titleY-29,79,out(480),audit=>{
        s.scope(c => {
          c.translate(0,(1-entering)*375);
          const stamp = s.at(316,18,"sine") - s.at(413,18,"sine");
          const color = `color-mix(in srgb, ${tide}, ${brick} ${100*stamp}%)`;
          s.use("type.reel",{...numeral,from,to,p:s.at(at-23,24),color,audit:audit&&entering===1});
        });
      });
      // Put the two cues beside the large number, away from the arithmetic below.
      const annotation = f<345 ? [260,322,"新基数",tide] : [345,407,"没回本",brick];
      const [start,end,text,color] = annotation;
      const sideX=left+(tall?455:528);
      if(f>=start && f<end) {
        rail(s,sideX,width*.42,baseline-9,89,18,out(end),audit=>{
          s.use("type.mask",{text,x:sideX,y:baseline-9,size:74,weight:700,
                   id:"comment",start,frames:14,color,audit});
        });
      }
      if(f>=405 && f<463) {
        const t = s.at(405,11,"sine") - s.at(447,16,"sine");
        s.scope(c => {
          c.globalAlpha *= t;
          c.fillStyle = tide;
          for(let i=0;i<2;i++) {
            const x=sideX+i*65+84*(1-s.at(405,31,"release")), y=baseline-82;
            c.beginPath();
            c.moveTo(x,y);
            c.lineTo(x+54,y-44);
            c.lineTo(x+54,y+44);
            c.fill();
          }
        });
      }
    } else {
      s.use("type.mask",{...numeral,text:REQUIRED+"%",start:489,frames:34,color:brick});
    }

    const [start,end,equation] = [
      [115,195,"100 × 20% = 20"],[195,255,"100 − 20 = 80"],
      [276,345,"80 × 20% = 16"], [345,405,"80 + 16 = 96"],
      [420,494,"100 − 80 = 20"], [494,555,"缺口 20 ÷ 基数 80"],
      [565,645,"80 × 25% = 20"], [645,720,null],
    ].find(row => f < row[1]);
    const leave = end===720 ? 0 : s.at(end-9,9,"glide");
    rail(s,left,width,note,93,34,leave,audit=>{
      if (equation) {
        s.use("type.mask",{text:equation,x:left,y:note,start,frames:19,
               size:tall?77:73,maxWidth:width,weight:500,tracking:-.02,id:"arithmetic",audit});
      } else {
        const opts={y:note-6,weight:600,size:tall?68:62,maxWidth:width*.46,frames:15};
        s.use("type.mask",{...opts,text:"涨 20% → 96",x:left,start,id:"path-a"});
        s.use("type.mask",{...opts,text:"涨 25% → 100",x:left+width,align:"right",
               color:brick,start:start+7,id:"path-b"});
        s.line(left+width/2,note-70,left+width/2,note-70+70*s.at(645,15,"glide"),t.rule,3);
      }
    });
    s.line(left,note-130,left+width*s.at(105,26,"release"),note-130,t.rule,2);
    for (const [at,end] of [[195,255],[345,405],[480,555],[645,720]]) {
      if (f<at || f>=end) continue;
      const length = s.at(at,21,"glide") - (end===720 ? 0 : s.at(end-9,9,"glide"));
      if (length>0) s.line(left,note-130,left+width*length,note-130,at===195?tide:brick,5);
    }
  }

  function grid(s) {
    const {tall,theme:t,frame:f} = s;
    const x=tall?86:1024, y=tall?988:256, side=tall?748:660;
    const flat = {x,y,w:side,h:side,columns:10,gap:tall?8:7};
    s.reserve("units",x,y,side,side);
    const groups = {...flat,gutter:tall?29:24,every:2};
    const separate = s.at(425,44,"glide") - s.at(638,45,"glide");
    const drop = s.at(135,61), bounce=s.at(285,61);
    const reset = s.at(405,31), recover = s.at(585,61);
    const bob = (i,u) => ease.glide(clamp((u - (i%10)/23 - Math.floor((i-80)/10)*.1)/.51));
    const dt = side / 10;
    const glyph = [
      "0000000000","0000110000","0000110000","0000000000","0000110000",
      "0000011000","0000001100","0011001100","0001111000","0000000000",
    ];
    const rise = s.at(20,19,"glide"), ask = s.at(44,19,"glide"), leave=s.at(85,20,"glide");
    const cells = s.use("chart.units",{
      count:BASE, from:flat, to:groups, p:separate,
      paint:(i,box) => {
        const row = Math.floor(i/10), col = i%10;
        if (f < 105) {
          const minus = row >= 4 && row <= 5 && col>0 && col<9;
          const plus = (col===4 || col===5) && row>0 && row<9;
          const mark = mix(minus ? 1 : plus ? rise : 0,Number(glyph[row][col]),ask);
          const turn = Math.sin(Math.PI*leave);
          const a = clamp(mark+leave);
          return {color:leave>.55 ? (row>=8 ? tide : ink) : f>=58 ? ink : f>=30 ? brick : tide,
                  opacity:.18+.82*a, size:.19+.81*a,
                  dy:turn*(4.5-col)*dt*.19, angle:turn*.34, radius:(1-a)*dt*.36};
        }
        if (i < LOW) {
          const pulse = Math.exp(-(((f-447-(row>>1)*9-col*.8)/8)**2));
          return {color:ink, size:1-.15*pulse};
        }
        const vacate = bob(i,drop);
        const restore = i < BOUNCE ? bob(i,bounce-reset) : 0;
        const fill = Math.max(1-vacate,restore,bob(i,recover));
        const spin = Math.sin(fill*Math.PI);
        const fillColor = f < 255 ? tide : brick;
        return {
          color:paper,edge:f < 405 && i >= BOUNCE && f >= 333 ? brick : "#b8b6a6",
          lineWidth:f >= 333 && f < 405 && i >= BOUNCE ? 4 : 2,
          detail:(c,b) => {
            if (fill<=0) return;
            c.translate(0,-spin*dt*.18);
            c.rotate((noise(i)-.5)*.37*spin);
            c.scale(fill,fill);
            s.rect(-b.w/2,-b.h/2,b.w,b.h,fillColor);
          }
        };
      }
    });
    const right = x+side+33;
    const dim = (id,bottom,top,text,start,end,color) => {
      if (f < start || f >= end) return;
      s.scope(c => {
        c.globalAlpha *= 1-s.at(end-12,12,"smooth");
        const y1=cells[top].y-cells[top].h/2, y2=cells[bottom].y+cells[bottom].h/2;
        s.use("chart.bracket",{x1:right,y1,x2:right,y2,depth:17,width:3,color,start,frames:18,
             label:(mx,my) => s.text(text,mx+13,my+14,{color,size:tall?47:39,weight:600,id})});
      });
    };
    dim("lost",80,99,"−20",133,251,tide);
    dim("new-base",0,79,"80",251,340,ink);
    dim("gap-size",80,99,"20",423,583,brick);
    dim("base",0,79,"80",453,583,ink);
    dim("added",80,99,"+20",583,675,brick);
    dim("home",0,99,"100",675,745,ink);
    if (f>=350 && f<405) {
      s.scope(c => {
        c.globalAlpha *= 1-s.at(394,11,"sine");
        const a=cells[96],b=cells[99];
        s.use("chart.bracket",{x1:a.x-a.w/2,y1:y-22,x2:b.x+b.w/2,y2:y-22,color:brick,
               depth:12,width:3,start:360,frames:18,
               label:mx=>s.text("还差 4",mx,y-37,{size:43,align:"center",weight:700,color:brick,id:"short"})});
      });
    }
  }

  globalThis.drawFrame = s => {
    s.fill(paper);
    header(s);
    grid(s);
    copy(s);
    s.use("fx.fiber",{opacity:.055,seed:29,scale:1,p:1});
  };
})();

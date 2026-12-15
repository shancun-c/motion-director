/* One take, four attacks. Capture the notes, remove the two edges, hear them again. */
(() => {
  "use strict";
  const {mix}=MD;
  const blend=(a,b,t)=>a.map((n,i)=>mix(n,b[i],t));
  const first=134, last=255, head=148-first, tail=248-first;

  function signal(s) {
    // Silent proofs use the same four score accents with a simple decaying guide.
    const raw=s.peaks.length ? s.peaks.slice(first,last) : Array.from({length:last-first},(_,i)=>
      .025+[150,171,195,222].reduce((sum,f)=>sum+(i+first>=f?Math.exp((f-first-i)/6):0),0));
    const peak=Math.max(.001,...raw);
    return raw.map(n=>Math.sqrt(n/peak));
  }

  function mark(s,x,y,scale,color,build=1) {
    s.scope(c=>{
      c.translate(x,y); c.scale(scale,scale); c.rotate(-.245);
      [19,31,49,37,23].forEach((height,i)=>{
        const u=MD.ease.release(MD.clamp((build-.074*i)/.704));
        const h=height*u;
        if(h>0)s.rect(i*9,-h/2,6,h,color,Math.min(3,h/2));
      });
    });
  }

  function intro(s,take) {
    const {frame:f,tall}=s;
    const sweep=s.at(0,96,"sine"), reveal=s.at(56,88,"glide");
    const travel=s.at(118,132,"sine"), approach=s.at(219,37,"glide");
    const hero=blend([-.52,.20,.185],[-.08,-.04,.035],travel);
    const pose=blend(blend([.61-.39*sweep,-.71+.31*sweep,-.29+.23*sweep],
                           hero,reveal),[0,0,0],approach);
    const aim=blend(blend([-14+5*sweep,-29,9.43],[0,0,1],reveal),[0,-4,8.32],approach);
    const macro=tall?[.008,.018]:[-.095,-.01], room=tall?[.007,-.122]:[.204,.005];
    const offset=blend(blend(macro,room,reveal),[0,0],approach);
    const height=tall ? mix(54-8*sweep,196-13*travel,reveal) : mix(34-7*sweep,146-10*travel,reveal);
    const viewHeight=Math.exp(mix(Math.log(height),Math.log(recorderView(s).viewHeight),approach));
    recorder(s,{pose,aim,offset,viewHeight,light:-.35+.82*sweep-.54*travel,
                aperture:mix(.98,.12,reveal),lens:mix(2.45,1.94,reveal)},take);
    if(f<109 || f>=232) return;
    s.scope(c=>{
      const out=s.at(212,20,"glide");
      c.globalAlpha=1-out;
      c.translate(0,-48*out);
      if(tall){
        const x=s.w/2;
        mark(s,x-165,207,1.56,s.theme.accent,s.at(121,18));
        s.scope(()=>{
          c.globalAlpha*=s.at(123,17,"release");
          s.text("Timbre 01",x-70,225,{size:57,tracking:-.032,weight:600,id:"device"});
        });
        s.use("type.mask",{text:"Catch a sound.",id:"phrase-0",x,y:397,size:148,
               maxWidth:s.w-156,align:"center",weight:500,tracking:-.062,start:127,frames:29});
        return;
      }
      const x=161;
      s.scope(()=>{
        c.globalAlpha*=s.at(110,18,"release");
        mark(s,x+7,258,1.14,s.theme.accent,s.at(109,18));
        s.text("Timbre 01",x+82,274,{size:46,tracking:-.035,weight:600,id:"device"});
      });
      for (const [i,text] of ["Catch","a sound."].entries())
        s.use("type.mask",{text,id:"phrase-"+i,x:x-8,y:501+i*176,size:189,
               weight:500,tracking:-.065,start:112+i*7,frames:32});
    });
  }

  function packshot(s,take){
    const {tall}=s;
    const settle=s.at(655,51,"glide"), glide=s.at(660,120,"sine");
    const viewHeight=Math.exp(mix(Math.log(recorderView(s).viewHeight),Math.log((tall?196:152)-7*glide),settle));
    const pose=blend([0,0,0],[.26-.20*glide,-.12+.12*glide,-.085+.085*glide],settle);
    const aim=blend([0,-4,8.32],[0,0,1],settle);
    const offset=blend([0,0],tall?[.004,-.125]:[.202,.002],settle);
    recorder(s,{viewHeight,pose,aim,offset,light:-.25+.52*glide,aperture:.05},take.slice(head,tail));
    if(tall) {
      const x=s.w/2;
      mark(s,116,250,2.52,s.theme.accent,s.at(682,23));
      s.scope(c=>{
        c.globalAlpha*=s.at(690,12,"smooth");
        s.use("type.track",{text:"Timbre 01",id:"brand",start:690,frames:28,
          x:x+63,y:303,size:160,maxWidth:733,align:"center",tracking:-.066,from:-.026,weight:600});
      });
      s.use("type.mask",{text:"Pocket recorder",id:"category",start:699,frames:24,
          x,y:420,size:61,align:"center",tracking:-.03,weight:400,color:"#45494a"});
      return;
    }
    const x=155;
    s.scope(c=>{
      c.globalAlpha*=s.at(675,16,"release");
      mark(s,x+19,383,2.4,s.theme.accent,s.at(675,24));
    });
    s.scope(c=>{
      c.globalAlpha*=s.at(690,10,"smooth");
      s.use("type.track",{text:"Timbre 01",id:"brand",start:690,frames:28,
          x:x-8,y:637,size:183,tracking:-.066,from:-.036,weight:600});
    });
    s.use("type.mask",{text:"Pocket recorder",id:"category",start:697,frames:26,
          x,y:741,size:55,tracking:-.025,weight:400,color:"#45494a"});
  }

  globalThis.drawFrame=s=>{
    const take=signal(s);
    if(s.frame<282) intro(s,take);
    if(s.frame>=625) packshot(s,take);
    if(s.frame>=255 && s.frame<656) editTake(s,take,head,tail,mark);
  };
})();

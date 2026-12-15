/* The compiled cut must survive reverse seeks, transparent plates and changes of aspect. */
"use strict";
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const path=require("node:path");

async function test(tools){
  const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
  const browser=await puppeteer.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH});
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    for(const name of ["core","styles","type","sequence"])
      await page.addScriptTag({path:path.resolve(__dirname,"../skills/motion-director/assets/studio/"+name+".js")});
    const result=await page.evaluate(async()=>{
      function check(ok,msg){if(!ok)throw Error(msg);}
      async function source(color){
        const canvas=Object.assign(document.createElement("canvas"),{width:400,height:225});
        const ctx=canvas.getContext("2d");
        ctx.fillStyle=color;
        ctx.fillRect(0,0,400,225);
        const img=new Image();
        img.src=canvas.toDataURL();
        await img.decode();
        return img;
      }
      const red=await source("#ff0000"),blue=await source("rgba(0,0,255,.5)");
      let seeks=0,blends=0,focus=0;
      const plan={fps:30,style:"alloy",shots:[
        {id:"red",frames:18,plate:true,keep:[.44,.43,.12,.14]},
        {id:"blue",frames:12,plate:true,dissolve:5},
        {id:"card",frames:22,title:"海",subtitle:"SEA",reveal:5},
        {id:"end",frames:25,plate:true,dissolve:6,title:"岛",reveal:6,keep:[.46,.34,.08,.1]},
        {id:"pan",frames:21,plate:true,lens:[[0,.35,.5,2],[6,.5,.5,2],[12,.58,.5,2],[20,.45,.5,2]],
         portraitLens:[[0,.5,.3,2],[6,.5,.5,2],[12,.5,.7,2],[20,.5,.5,2]]}
      ]};
      for(const [width,height] of [[384,216],[216,384],[640,360]]){
        const canvas=Object.assign(document.createElement("canvas"),{width,height});
        const s=new MD.Stage(canvas,plan);
        s.assets=new Map([["red",red],["blue",blue],["end",red],["pan",blue]]);
        const {c}=s,snapshot=()=>c.getImageData(0,0,width,height).data;
        const draw=c.drawImage.bind(c);
        const keys=[];
        c.drawImage=(image,...args)=>{
          if(image===blue&&s.shot.id==="pan"){
            const [x,y,w,h]=args;
            check(x<=0&&y<=0&&x+w>=s.w&&y+h>=s.h,"Lens left a gap");
            keys[s.local]=s.tall?(s.h/2-y)/h:(s.w/2-x)/w;
          }
          return draw(image,...args);
        };
        const forward=[],tracked=frame=>s.draw(frame,drawFrame);
        for(let f=0;f<s.frames;f++){
          const audit=tracked(f);
          if(f<18)check(audit.boxes[0].id==="red-subject","Lost protected area");
          if(f>=34&&f<52)check(audit.boxes.length===2,"Missing title card");
          if(f>=52&&f<58)check(!audit.boxes.length,"Fading words appear in reading windows");
          if(f>=63&&f<77)check(audit.boxes.length===2,"Missing lower third or subject");
          if(f>=18&&f<23){
            const a=(f-17)/6;
            const pixel=c.getImageData(width/2,height/2,1,1).data;
            const expected=[255*(1-a)+118*a,118*a,244*a,255];
            check(expected.every((v,i)=>Math.abs(v-pixel[i])<2),"Incorrect incoming opacity at "+f);
            blends++;
          }
          forward.push(canvas.toDataURL());
        }
        // Isolate the text itself. A dark lower-third gradient also exists in the next plate.
        function lettering(frame){
          tracked(frame);
          const pixels=snapshot(),paint=s.paintText;
          s.paintText=()=>{};
          try{tracked(frame);}finally{s.paintText=paint;}
          const plain=snapshot();
          let amount=0;
          for(let i=0;i<pixels.length;i+=4)amount+=Math.abs(pixels[i+1]-plain[i+1]);
          return amount;
        }
        const opaque=lettering(51);
        check(opaque>5000,"Empty title card");
        for(let f=52;f<58;f++){
          const ratio=lettering(f)/opaque;
          check(Math.abs(ratio-(58-f)/7)<.012,"Outgoing title opacity at "+f+": "+ratio);
        }
        check(lettering(58)===0,"Previous title leaked into next shot");
        for(let f=s.frames-1;f>=0;f--){
          tracked(f);
          check(canvas.toDataURL()===forward[f],"Reverse mismatch at "+f);
          seeks++;
        }
        for(const [f,u,v] of s.tall?plan.shots[4].portraitLens:plan.shots[4].lens)
          check(Math.abs(keys[f]-(s.tall?v:u))<1e-6,"Missed a framing key");
        for(let i=1;i<keys.length;i++){
          check(i<=12?keys[i]>keys[i-1]:keys[i]<keys[i-1],"Unwanted camera reversal");
          focus++;
        }
        s.assets.set("red",null);
        let missing=false;
        try{tracked(18);}catch(e){missing=/Missing picture for red/.test(e.message);}
        check(missing,"Missing handle was ignored");
      }
      return {seeks,blends,focus};
    });
    assert.deepEqual(errors,[]);
    assert.deepEqual(result,{seeks:294,blends:15,focus:60});
    console.log(result);
  }finally{await browser.close();}
}
test(process.argv[2]||"work").catch(error=>{console.error(error);process.exitCode=1;});

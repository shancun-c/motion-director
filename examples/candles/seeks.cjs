// node seeks.cjs TOOLS PREVIEW/preview.html [--play]
// The test modifies only the in-memory copy of the local preview.
"use strict";
const path=require("node:path");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const [tools,preview,play]=process.argv.slice(2);
const puppeteer=require(path.resolve(tools,"node_modules/puppeteer-core"));
(async()=>{
  const browser=await puppeteer.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH,
    args:["--mute-audio","--disable-background-networking","--disable-sync",
      "--disable-component-update","--host-resolver-rules=MAP * ~NOTFOUND"]});
  try {
    const page=await browser.newPage(), errors=[];
    page.on("pageerror",err=>errors.push(String(err)));
    await page.setRequestInterception(true);
    page.on("request",r=>/^(file|blob|data):/.test(r.url())?r.continue():r.abort());
    await page.goto(pathToFileURL(path.resolve(preview)).href);
    const proof=await page.evaluate(async()=>{
      await motion.ready;
      const {stage,seek}=motion;
      if(stage.frames!==570 || stage.canvas.width!==1920 || stage.canvas.height!==1080)
        throw Error("Use the 570-frame full-HD preview");
      const hash=async()=>{
        const pixels=stage.c.getImageData(0,0,1920,1080).data;
        const digest=await crypto.subtle.digest("SHA-256",pixels);
        return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
      };
      const forward=[];
      for(let f=0;f<570;f++){await seek(f);forward.push(await hash());}
      const source=CANDLE_PATHS, original=MD.registry.get("chart.candles");
      const allowed=()=>Math.min(277,Math.max(0,stage.frame-79));
      const guarded=id=>new Proxy(source[id],{
        get(target,prop,receiver) {
          if (typeof prop==="string" && /^\d+$/.test(prop) && Number(prop)>=allowed())
            throw Error("Read future "+id+" sample "+prop+" at frame "+stage.frame);
          return Reflect.get(target,prop,receiver);
        }
      });
      let calls=0, count=0;
      window.CANDLE_PATHS={A:guarded("A"),B:guarded("B")};
      MD.registry.set("chart.candles",(s,o,p)=>{
        const expected=source[count===0?"A":"B"];
        if (p!==1 || o.values.length || o.current.length!==allowed() ||
            o.current.some((v,i)=>Math.round(10*v)!==expected[i]))
          throw Error("Wrong or incomplete candle prefix at frame "+s.frame);
        count++;calls++;
        return original(s,o,p);
      });
      try {
        for(let f=569;f>=0;--f){
          count=0;
          await seek(f);
          if(count!==(f<80?0:f<448?2:1))throw Error("Unexpected bar count at frame "+f);
          if(await hash()!==forward[f])throw Error("Reverse seek changed pixels at frame "+f);
        }
      } finally {
        window.CANDLE_PATHS=source;
        MD.registry.set("chart.candles",original);
      }
      return {identicalReverseFrames:forward.length,prefixChecks:calls,first:forward[0],last:forward[569]};
    });
    proof.slider=[];
    for(const frame of [160,569,80,356,216,448,276,0]) {
      await page.evaluate(n=>{
        const input=document.querySelector('input[type="range"]');
        input.value=n;input.dispatchEvent(new Event("input"));
      },frame);
      await page.waitForFunction(n=>motion.stage.frame===n,{},frame);
      proof.slider.push(frame);
    }
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(()=>motion.stage.frame===1);
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction(()=>motion.stage.frame===0);
    proof.keyboard=true;
    if(play==="--play") {
      await page.evaluate(()=>{
        document.querySelector("audio").addEventListener("playing",()=>window.audioStarted=true);
      });
      await page.click("button");
      await page.waitForFunction(()=>{
        const audio=document.querySelector("audio");
        return window.audioStarted && motion.stage.frame===569 && audio.paused &&
          Math.abs(audio.duration-audio.currentTime)<.001 && document.querySelector("button").textContent==="Play";
      },{timeout:35000});
      proof.audio=await page.evaluate(()=>{
        const a=document.querySelector("audio");
        return {started:window.audioStarted,time:a.currentTime,duration:a.duration,paused:a.paused,frame:motion.stage.frame};
      });
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify(proof,null,2));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

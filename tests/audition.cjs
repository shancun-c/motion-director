/* Usage: node tests/audition.cjs TOOL_DIR AUDITION_DIR [--full] [--clip] */
"use strict";
const assert=require("node:assert/strict");
const path=require("node:path"),{createRequire}=require("node:module"),{pathToFileURL}=require("node:url");
const [tools,dir,...flags]=process.argv.slice(2);
const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function inspect(){
  const chrome=await puppeteer.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH});
  try{
    const page=await chrome.newPage(),errors=[],remote=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("request",req=>{if(!/^(file|blob|data):/.test(req.url()))remote.push(req.url());});
    await page.evaluateOnNewDocument(()=>{
      const events=window.watch={starts:[],taps:[],blobs:[],targets:[]};
      const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start;
      const curve=AudioParam.prototype.setTargetAtTime;
      AudioNode.prototype.connect=function(dest,...rest){
        if(dest===this.context.destination){
          const meter=this.context.createAnalyser();
          meter.fftSize=2048;
          connect.call(this,meter);
          events.taps.push(meter);
        }
        return connect.call(this,dest,...rest);
      };
      window.level=()=>{
        const data=new Float32Array(2048);
        events.taps.at(-1).getFloatTimeDomainData(data);
        return Math.max(...data.map(Math.abs));
      };
      AudioBufferSourceNode.prototype.start=function(...args){
        events.starts.push({args,buffer:this.buffer,clock:this.context});
        return start.apply(this,args);
      };
      AudioParam.prototype.setTargetAtTime=function(...args){
        events.targets.push(args);
        return curve.apply(this,args);
      };
      const click=HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click=function(){
        if(this.download&&this.href.startsWith("blob:")){
          events.blobs.push(fetch(this.href).then(response=>response.arrayBuffer()));
        }else click.call(this);
      };
    });
    await page.goto(pathToFileURL(path.resolve(dir,"index.html")).href);
    await page.waitForSelector("main[aria-busy=false]",{timeout:6000});
    const s=await page.evaluate(()=>MD_LISTEN);
    const n=s.roles.length+1;
    const counts=()=>page.evaluate(()=>watch.starts.length);
    const current=()=>page.$eval("#seek",el=>el.valueAsNumber);
    const seek=async value=>page.$eval("#seek",(el,v)=>{
      el.value=v;el.dispatchEvent(new Event("input"));
    },value);
    const click=q=>page.click(q);
    const row=(idx,field)=>'[data-role="'+s.roles[idx]+'"] '+field;
    const active=()=>page.$eval("#play",el=>el.textContent.includes("Ⅱ"));
    const fps=s.frames*s.rate/s.samples;
    await page.evaluate(()=>{
      for(const el of document.querySelectorAll(".trim input")){
        el.value=-35.5;
        el.dispatchEvent(new Event("input"));
      }
    });
    let layouts=0;
    for(const language of ["zh-Hans","en"]){
      if(language==="en")await click("#language");
      for(const [width,height] of [[1280,800],[925,700],[720,640],[581,745],[390,844],[320,628]]){
        await page.setViewport({width,height});
        const issues=await page.evaluate(()=>{
          const list=[];
          if(document.body.scrollWidth>innerWidth+1)list.push("body");
          for(const el of document.querySelectorAll("button,.strip,.trim,main,h1,footer")){
            if(el.scrollWidth>el.clientWidth+2)list.push(el.className+el.id);
          }
          for(const out of document.querySelectorAll(".trim output")){
            const text=document.createRange();
            text.selectNodeContents(out.closest(".strip").querySelector("strong"));
            const name=text.getBoundingClientRect();
            const a=out.getBoundingClientRect();
            if(a.top<name.bottom&&a.bottom>name.top&&a.left<name.right)list.push("name and dB");
          }
          return list;
        });
        assert.deepEqual(issues,[],language+" "+width+" "+JSON.stringify(issues));layouts++;
      }
    }
    await page.setViewport({width:1280,height:870});
    await click("#reset");
    await click("#next");assert.equal(await current(),1);
    await click("#back");assert.equal(await current(),0);
    if(s.cues.length){
      await page.select("#cues","0");
      assert.equal(await current(),Math.max(0,s.cues[0].frame-Math.round(fps*.5)));
    }
    if(s.shots.length>1){
      await page.select("#shots","1");
      assert.equal(await current(),s.shots[1].start);
    }
    await seek(0);
    await click("#play");
    await page.waitForFunction(()=>watch.starts.length>0);
    await pause(240);
    assert.ok(await current()>0);
    await click(row(0,"button:nth-of-type(2)"));
    assert.equal(await page.$eval("#edit",el=>el.ariaPressed),"true");
    assert.equal(await counts(),n);
    for(let k=1;k<s.roles.length;k++)await click(row(k,"button:nth-of-type(1)"));
    await click(row(0,"button:nth-of-type(1)"));
    assert.equal(await page.$eval("#save",el=>el.disabled),true);
    await pause(200);
    const mute=await page.evaluate(()=>level());
    assert.ok(mute<.00002,"not muted "+mute);
    await click("#original");await pause(175);
    const live=await page.evaluate(()=>level());
    assert.ok(live>.00001,"no original signal in this test range");
    assert.equal(await counts(),n,"A/B should not restart audio");
    if(await active())await click("#play");
    await click("#reset");await click("#edit");await click("#save");
    const first=await page.evaluate(async()=>{
      const buf=await watch.blobs[0],name=String.fromCharCode(...new Uint8Array(buf,0,4));
      const view=new DataView(buf),m=watch.starts[0].buffer;
      let max=0;
      for(let c=0;c<2;c++){
        const reference=m.getChannelData(c);
        for(let i=0;i<reference.length;i++)
          max=Math.max(max,Math.abs(reference[i]*32768-view.getInt16(44+4*i+2*c,true)));
      }
      return {name,max,size:buf.byteLength,rate:view.getUint32(24,true)};
    });
    assert.equal(first.name,"RIFF");assert.equal(first.rate,s.rate);
    assert.equal(first.size,44+4*s.samples);
    assert.ok(first.max<=Math.ceil(s.errorLsb+.001));
    await click(row(0,"button:nth-of-type(2)"));
    await click("#save");
    if(flags.includes("--clip")){
      assert.equal(await page.evaluate(()=>watch.blobs.length),1);
      assert.match(await page.$eval("#status",el=>el.textContent),/would clip/);
    }else{
      const solo=await page.evaluate(async()=>{
        const view=new DataView(await watch.blobs[1]),t=watch.starts[1].buffer;
        let max=0;
        for(let c=0;c<2;c++){
          const reference=t.getChannelData(c);
          for(let i=0;i<reference.length;i++)
            max=Math.max(max,Math.abs(Math.round(reference[i]*32768)-view.getInt16(44+4*i+2*c,true)));
        }
        return max;
      });
      assert.equal(solo,0);
    }
    await click("#reset");
    await page.select("#shots","0");
    await click("#loop");
    await seek(s.shots[0].end-3);
    await click("#play");
    await page.waitForFunction(x=>watch.starts.length>=3*x,{timeout:3000},n);
    await click("#play");
    await click("#loop");
    await seek(s.frames-4);await click("#play");
    await page.waitForFunction(()=>!document.querySelector("#play").textContent.includes("Ⅱ"));
    assert.equal(await current(),s.frames-1);
    const scheduling=await page.evaluate(()=>{
      const d=watch.starts,n=MD_LISTEN.roles.length+1;
      if(d.length%n)return "missing";
      for(let i=0;i<d.length;i+=n)
        for(let j=i+1;j<i+n;j++)if(String(d[i].args)!==String(d[j].args))return "clock";
      return d.length/n;
    });
    assert.ok(scheduling>=4);
    console.log(path.basename(dir),{layouts,mute,live,scheduling,first});
    if(flags.includes("--full")){
      await seek(0);await click("#play");
      const trace=await page.evaluate(async()=>{
        const v=document.querySelector("video"),seek=document.querySelector("#seek");
        const trace=[],presentation=[];
        const initial=v.getVideoPlaybackQuality().droppedVideoFrames;
        function presented(_,m){
          const entry=watch.starts.at(-1),t=entry.clock.getOutputTimestamp();
          if(!v.paused&&!v.seeking&&t.performanceTime>0&&t.contextTime>0){
            const onOutput=t.contextTime+(m.expectedDisplayTime-t.performanceTime)/1000-entry.args[0]+entry.args[1];
            if(onOutput>=0&&m.mediaTime>0)presentation.push(Math.abs(m.mediaTime-onOutput)*1000);
          }
          if(!v.ended)v.requestVideoFrameCallback(presented);
        }
        v.requestVideoFrameCallback(presented);
        while(document.querySelector("#play").textContent.includes("Ⅱ")){
          await new Promise(requestAnimationFrame);
          if(!v.paused&&!v.seeking)trace.push([seek.valueAsNumber,v.currentTime,level()]);
        }
        return {trace,presentation,dropped:v.getVideoPlaybackQuality().droppedVideoFrames-initial};
      });
      const errors=trace.trace.map(([f,t])=>Math.abs((f+.5)/fps-t)*1000).sort((a,b)=>a-b);
      assert.ok(errors.length>s.frames/2);
      const p95=errors[Math.floor(.95*errors.length)];
      const direct=trace.presentation.sort((a,b)=>a-b);
      assert.ok(direct.length>s.frames*.9);
      console.log({cursorSamples:errors.length,dropped:trace.dropped,cursorP95ms:p95,
                   framesWithOutputTime:direct.length,medianMs:direct[Math.floor(.5*direct.length)],
                   p95ms:direct[Math.floor(.95*direct.length)],maximumMs:direct.at(-1)});
      assert.ok(p95<95&&direct[Math.floor(.95*direct.length)]<67);
    }
    assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  }finally{await chrome.close();}
}
inspect().catch(err=>{console.error(err);process.exitCode=1;});

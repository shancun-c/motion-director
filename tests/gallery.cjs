/* Run against a freshly exported, trusted gallery. Uses the same local Chrome as the renderer. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const {createRequire}=require("node:module");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const {spawnSync}=require("node:child_process");
const [base,tools]=process.argv.slice(2);
const executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
if(!base || !tools || !executablePath)
  throw Error("Usage: set HYPERFRAMES_BROWSER_PATH, then node tests/gallery.cjs GALLERY_DIR WORKSPACE");
const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
const url=pathToFileURL(path.resolve(base,"index.html")).href;
const scripts=path.resolve(__dirname,"../skills/motion-director/scripts");
const brief=process.argv.includes("--ui-only");

// Send measured boxes back through the same Python checks used on masters.
function audits(rows,log){
  const check=String.raw`
import json,sys
sys.path.insert(0,sys.argv[1])
import review
from qc_layout import Audit,check_layout
issues=[]
for case in json.load(sys.stdin):
    rate,_,_=review.timeline(case["plan"])
    audit=Audit(case["plan"],rate)
    layout=check_layout(case["layout"],audit)
    if audit.warnings:
        issues.append((case["id"],[(w["frame"],w["code"],w["message"]) for w in audit.warnings][:5]))
print(json.dumps(issues,ensure_ascii=False))
`.replaceAll("\r","");
  // Keep large UTF-8 batches off the synchronous stdin pipe. The child sees
  // a regular file, including an unambiguous EOF after the last frame.
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"motion-layout-"));
  const input=path.join(tmp,"frames.json");
  let fd;
  try{
    fs.writeFileSync(input,JSON.stringify(rows),{flag:"wx"});
    fd=fs.openSync(input,"r");
    const output=spawnSync(process.env.PYTHON||"python3",["-c",check,scripts],
      {stdio:[fd,"pipe","pipe"],encoding:"utf8",maxBuffer:4*1024*1024,timeout:30000});
    if(output.error)throw output.error;
    assert.equal(output.status,0,output.stderr||output.signal);
    log.push(...JSON.parse(output.stdout));
  }finally{
    if(fd!==undefined)fs.closeSync(fd);
    fs.rmSync(tmp,{force:true,recursive:true});
  }
}

async function frames(page) {
  const jobs=await page.evaluate(()=>{
    const data=MD_LIBRARY;
    const ids=data.catalog.components.map(item=>item.id);
    const api=[...MD.registry.keys()].filter(id=>id!=="surface");
    if(JSON.stringify(ids.sort())!==JSON.stringify(api.sort()))throw Error("Catalog and registry differ");
    const items=data.catalog.components.map(item=>({...item,kind:"library"}));
    const out=[];
    for(const tall of [false,true]) {
      for(const item of items) for(const title of new Set([item.title,item.english]))
        out.push({item:{...item,title},tall});
      for(const [id,preset] of Object.entries(data.styles)){
        for(const title of [preset.title,"追逐日光的旅行者","Circles of Light","Sounds in\nMotion"]){
          out.push({item:{...preset,id,title,kind:"looks"},tall});
        }
      }
    }
    return out;
  });
  const log=[];
  let drawings=0,comparisons=0;
  for(let i=0;i<jobs.length;i+=6){
    const results=await page.evaluate(group=>{
      const out=[];
      const canvas=document.createElement("canvas");
      for(const {item,tall} of group){
        const {stage,draw,frames}=MDPlayer.scene(canvas,item,tall,1080);
        const id=[item.id,tall?"tall":"wide",item.title].join(" / ");
        const {width,height}=canvas;
        const layout={width,height,frames:[]};
        const plan={...stage.plan,audio:"required",shots:[{...stage.plan.shots[0],expect:"Display the sample"}]};
        const sample=document.createElement("canvas");sample.width=192;sample.height=108;
        const ctx=sample.getContext("2d",{willReadFrequently:true});
        const snapshot=()=>{
          ctx.drawImage(canvas,0,0,sample.width,sample.height);
          return sample.toDataURL();
        };
        const refs=new Map();
        const sampleAt=[0,23,48,frames-1];
        for(let n=0;n<frames;n++){
          layout.frames.push(draw(n));
          if(sampleAt.includes(n))refs.set(n,snapshot());
        }
        if(new Set(refs.values()).size<2)throw Error("No changes in "+id);
        for(const n of [23,0,frames-1,48]){
          draw(n);
          if(snapshot()!==refs.get(n))throw Error("Unstable seek "+id+" frame "+n);
        }
        out.push({id,layout,plan});
      }
      return out;
    },jobs.slice(i,i+6));
    drawings+=results.reduce((sum,item)=>sum+item.layout.frames.length,0);
    comparisons+=4*results.length;
    audits(results,log);
  }
  console.log({scenes:jobs.length,drawings,comparisons});
  assert.deepEqual(log,[]);
}

async function mechanics(page){
  const result=await page.evaluate(()=>{
    const canvas=document.createElement("canvas");
    canvas.width=960;canvas.height=540;
    const stage=new MD.Stage(canvas,{style:"alloy",fps:30,shots:[{frames:90,id:"test"}]});
    const from=[[125,787],[653,822]], to=[[30,227],[1604,979]], pin=[437,680];
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const project=(matrix,[x,y])=>{
      const p=matrix.transformPoint({x,y});
      return [p.x/stage.scale,p.y/stage.scale];
    };
    let peak=0, count=0, samples=0;
    for(const f of [...Array(90).keys(),45,0,89])stage.draw(f,s=>{
      for(const n of [1,2]){
        const start=from.slice(0,n),end=to.slice(0,n),p=s.at(0,90,"glide");
        const state=s.use("ui.gesture",{from:start,to:end,p,content:(layer,gesture)=>{
          const matrix=layer.c.getTransform();
          for(const v of [...start,pin]){
            peak=Math.max(peak,distance(gesture.transform(v),project(matrix,v)));
            count++;
          }
        }});
        if(f===0 || f===89)state.points.forEach((v,i)=>{
          if(distance(v,f?end[i]:start[i])>1e-6)throw Error("Gesture missed the contact");
        });
      }
      const before=s.boxes.length;
      const center=s.use("fx.shutter",{samples:5,content:layer=>{
        samples++;
        layer.text("Frame",100,500,{id:"timed"});
        if(layer.local<0||layer.local>89)throw Error("Exposure crossed the shot boundary");
        return layer.frame;
      }});
      if(center!==f||s.boxes.length!==before+1)throw Error("Wrong center exposure");
    });
    const targets=[[660,420],[880,540],[1080,610]];
    const env=Array.from({length:90},(_,i)=>i/89);
    const first=stage.use("fx.gather",{targets,p:0});
    const same=stage.use("fx.gather",{targets,p:0,origin:[stage.w/2,stage.h/2]});
    if(first.flat().some(x=>!Number.isFinite(x))||JSON.stringify(first)!==JSON.stringify(same))
      throw Error("Supplying targets alone should choose the centre");
    for(const options of [{},{x:64},{y:72},{origin:[212,120]}]){
      for(const p of [1,.48,0,.48,1]){
        stage.use("fx.gather",{targets,p,...options}).forEach((pt,i)=>{
          if(pt.some(x=>!Number.isFinite(x))||(p===1&&distance(pt,targets[i])>1e-6))
            throw Error("Lost a particle");
        });
      }
    }
    for(const f of [0,24,89]){
      stage.draw(f,s=>{
        const response=s.use("fx.shutter",{samples:9,exposure:2,content:layer=>{
          const p=layer.use("audio.pulse",{peaks:env,floor:0});
          if(Math.abs(p-env[Math.round(layer.frame)])>.00001)throw Error("Wrong subframe peak");
          return p;
        }});
        if(response!==env[f])throw Error("Subframe changed centre peak");
      });
    }
    stage.draw(45,s=>{
      for(const [j,id] of ["hours","minutes"].entries()){
        s.use("ui.picker",{id,items:["01","02","03"],x:420+j*560,y:540,w:420,p:.5});
      }
      if(new Set(s.boxes.map(b=>b.id)).size!==6)throw Error("Ambiguous picker bounds");
    });
    // Distinct time gaps. The clipping edge at 37% does not sit on an observation.
    const plot={x:120,y:180,w:1500,h:600,values:[0,1,null,0,1],times:[4,6,9,16,24],
      color:"#102030",width:20,dot:15};
    for(const p of [.37,1,.05,.37]){
      stage.draw(20,s=>{
        s.fill("#ffffff");
        const pts=s.use("chart.trace",{...plot,p});
        if(pts[1][0]!==270 || pts[2]!==null || pts[3][0]!==1020)throw Error("Nonuniform positions");
        const ink=(x,y)=>s.c.getImageData(x/2,y/2,1,1).data[0]<100;
        if(!ink(158,630) || ink(270,180)!==(p>=.1) || ink(1020,780)!==(p===1) ||
          ink(645,480) || ink(1620,180)!==(p===1))throw Error("Wrong trace at "+p);
      });
    }
    const invalid=[
      ...[{length:0},{bend:2},{phase:NaN},{heading:Infinity},{stroke:2},{seed:.4},{color:"unknown"},{detail:-1}]
        .map(o=>["shape.veiltail",o]),
      ...[{center:[0]},{energy:1.1},{focus:NaN},{exposure:0},{spread:-1},{layers:401},{aperture:-1},{sky:[2,5,-1]}]
        .map(o=>["fx.filaments",o]),
      ...[[0,1],[0,1,1],[0,2,1],[0,Infinity,2],[0,,2],[-1e308,0,1e308]].map(times=>
        ["chart.trace",{...plot,times,values:[0,1,2],p:.3}]),
      ["fx.gather",{targets:[[10,Infinity]]}],["fx.gather",{targets,origin:[NaN,10]}],
      ["audio.pulse",{peaks:env,frame:9.5}],["audio.pulse",{}],
      ["ui.waveform",{x:100,y:100,w:40,h:100}],["audio.reeds",{x:100,y:100,w:40,h:100}],
      ["ui.gesture",{from:[]}],["ui.gesture",{from,to:[to[0]]}],
      ["ui.gesture",{from,to:[to[0],to[0]]}],["ui.gesture",{from:[[2,NaN]]}],
      ["fx.shutter",{samples:4,content:()=>{}}],["fx.shutter",{exposure:5,content:()=>{}}],
      ["fx.shutter",{content:s=>s.use("fx.shutter",{content:()=>{}})}]
    ];
    for(const [id,o] of invalid){
      let failed=false;
      try{stage.use(id,o);}catch{failed=true;}
      if(!failed)throw Error("Accepted invalid "+id);
    }
    return {peak,count,samples,rejections:invalid.length};
  });
  console.log("Gesture and exposure",result);
  assert.equal(result.count,465);
  assert.equal(result.samples,465);
  assert.ok(result.peak<.001);
}

async function ui(page){
  await page.setViewport({width:390,height:844,deviceScaleFactor:1});
  const size=async()=>page.evaluate(()=>({
    viewport:innerWidth,content:document.body.scrollWidth,
    dialog:!document.querySelector("dialog").open || document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth+1
  }));
  async function checkSize(){
    const result=await size();
    assert.equal(result.viewport,result.content);
    assert.ok(result.dialog);
  }
  await page.goto(url+"#looks",{waitUntil:"load"});
  const wait=selector=>page.waitForSelector(selector,{visible:true,timeout:3600});
  await wait(".styles .tile");
  const n=await page.$$eval(".styles .tile",a=>a.length);
  assert.ok(n>=5);
  await checkSize();
  const old=await page.$eval(".styles canvas",c=>c.toDataURL());
  await page.type("#copy","Test title");
  await page.waitForFunction(before=>document.querySelector(".styles canvas").toDataURL()!==before,{},old);
  await page.click('.on-page [data-tall="true"]');
  assert.ok(await page.$eval(".styles canvas",c=>c.height>c.width));
  await page.click(".styles .tile");
  await wait("dialog[open] .viewer");
  await checkSize();
  assert.equal(await page.$eval(".viewer canvas",c=>c.height),1280);
  await page.click('dialog [data-tall="false"]');
  assert.equal(await page.$eval(".viewer canvas",c=>c.width),1280);
  await page.$eval(".position",input=>{
    input.value=36;input.dispatchEvent(new Event("input"));
  });
  await page.click(".next");
  assert.equal(await page.$eval(".position",el=>el.value),"37");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.$eval(".position",el=>el.value),"36");
  await page.click(".still");
  assert.deepEqual(await page.evaluate(()=>window.exportSize),[1920,1080]);
  await page.click("#prompt");
  assert.match(await page.evaluate(()=>window.copied),/Test title/);
  assert.ok(await page.$("dialog #status.show"));
  await page.click(".volume");
  await page.waitForFunction(()=>+document.querySelector(".position").value>37);
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]",{hidden:true,timeout:3000});
  await page.click('a[href="#library"]');
  await wait("#search");
  assert.equal(await page.$$eval(".filters button",nodes=>new Set(nodes.map(n=>n.offsetTop)).size),1);
  await page.type("#search","waveform");
  assert.ok((await page.$$(".tile")).length>=1);
  await page.click('[data-filter="cut"]');
  await wait("#clear");
  await page.click("#clear");
  const catalog=await page.evaluate(()=>MD_LIBRARY.catalog.components.map(entry=>entry.id));
  assert.ok(catalog.includes("chart.candles"));
  const categories=await page.$$eval("[data-filter]",nodes=>nodes.map(n=>n.dataset.filter));
  assert.deepEqual([...categories].sort(),["",...new Set(catalog.map(id=>id.split(".")[0]))].sort());
  for(const group of categories){
    await page.click(`[data-filter="${group}"]`);
    const expected=catalog.filter(id=>!group||id.startsWith(group+"."));
    const actual=await page.$$eval(".tile",tiles=>tiles.map(link=>link.hash.slice("#library/".length)));
    assert.deepEqual(actual,expected);
    assert.equal(await page.$eval('[data-filter][aria-pressed="true"]',n=>n.dataset.filter),group);
  }
  await page.click("#language");
  await wait("#search");
  assert.equal(await page.evaluate(()=>document.documentElement.lang),"en");
  await checkSize();
  await page.click('a[href="#sounds"]');
  await wait(".cue");
  const soundCount=await page.evaluate(()=>MD_LIBRARY.sounds.length);
  assert.ok(soundCount>=20);
  assert.equal((await page.$$(".cue")).length,soundCount);
  await page.click(".audition");
  await wait(".playing");
  await page.click('[data-filter="instrument"]');
  assert.equal((await page.$$(".playing")).length,0);
  await page.click(".event");
  assert.ok(JSON.parse(await page.evaluate(()=>window.copied)).sound);
  await checkSize();
  console.log("Mobile preview, draw, seek, audio, prompt, still dimensions, filters and English UI passed.");
}

(async()=>{
  const browser=await puppeteer.launch({headless:true,executablePath});
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("requestfailed",r=>{if(r.failure()?.errorText!=="net::ERR_ABORTED")errors.push(r.url());});
    await page.setRequestInterception(true);
    page.on("request",r=>{
      if(/^(file:|blob:|data:)/.test(r.url()))return r.continue();
      errors.push("External request "+r.url());return r.abort();
    });
    // Intercept clipboard and download in this test page. Never touch a user's system clipboard.
    await page.evaluateOnNewDocument(()=>{
      Object.defineProperty(navigator,"clipboard",{value:{writeText:async str=>{window.copied=str;}}});
      const click=HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click=function(){
        if(!this.href.startsWith("data:image/png"))return click.call(this);
        const header=atob(this.href.split(",")[1].slice(0,40));
        const pixels=i=>header.charCodeAt(i)*256+header.charCodeAt(i+1);
        window.exportSize=[pixels(18),pixels(22)];
      };
    });
    page.setDefaultTimeout(7000);
    await page.goto(url+"#library");
    await page.evaluate(()=>MD_TYPE.ready);
    assert.deepEqual(errors,[]);
    await mechanics(page);
    await ui(page);
    assert.deepEqual(errors,[]);
    if(!brief)await frames(page);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

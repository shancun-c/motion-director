/* Offline integration with Canvas Studio, a disposable Chrome profile and review.py.
   HYPERFRAMES_BROWSER_PATH=... node tests/test_captions_browser.cjs TOOLS FRESH_OUTPUT */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {createRequire} = require("node:module");
const {spawnSync} = require("node:child_process");
const {pathToFileURL} = require("node:url");
const [tools,destination] = process.argv.slice(2);
const executablePath = process.env.HYPERFRAMES_BROWSER_PATH;
if (!tools || !destination || !executablePath)
  throw Error("Provide TOOLS, a fresh output folder and HYPERFRAMES_BROWSER_PATH");
const puppeteer = createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
const scripts = path.resolve(__dirname,"../skills/motion-director/scripts");
const root = path.resolve(destination);
fs.mkdirSync(root);

const story = [
  "录制 Take 01，再剪去无声的片尾。",
  "把分母改为 80，回到起点需要涨 25%。\nThe change starts at 80.",
  "SupercalifragilisticexpialidociousEffect"
];
const cases = [
  {id:"wide",w:1280,h:720},
  {id:"vertical",w:720,h:1280},
  {id:"small",w:270,h:480},
  {id:"sidecar",w:640,h:360,mode:"sidecar"},
  {id:"burn",w:540,h:960,mode:"burn",position:"top"},
  {id:"overlap",w:720,h:1280},
  {id:"split",w:720,h:1280},
  {id:"crowded",w:1280,h:720,size:64},
  {id:"collision",w:1280,h:720},
  {id:"overflow",w:640,h:360,size:260}
];

function python(args) {
  const run = spawnSync(process.env.PYTHON || "python3",args,{
    encoding:"utf8", timeout:30000, env:{...process.env, TMPDIR:root, PYTHONDONTWRITEBYTECODE:"1"}
  });
  if (run.error) throw run.error;
  assert.equal(run.status,0,run.stderr);
  return run.stdout;
}

function build({id,w,h,mode="both",position="bottom",size=48}) {
  const source = path.join(root,id), dest = path.join(source,"proof");
  fs.mkdirSync(source);
  const plan = {width:w,height:h,fps:30,audio:"none",style:"alloy",
    shots:[{id:"a",frames:180,expect:"Read the complete caption."}],
    qc:{safe:[.08,.08,.12,.14]},
    captions:{file:"speech.vtt",mode,position,size,maxCps:42,maxLines:3}};
  const blocks = ["WEBVTT","00:00.500 --> 00:02.000\n"+story[0],
    "00:02.000 --> 00:03.500\n"+story[1],"00:03.500 --> 00:05.000\n"+story[2]];
  if (id==="overlap") blocks.push("00:04.000 --> 00:04.500\n另一位说话者");
  fs.writeFileSync(path.join(source,"speech.vtt"),blocks.join("\n\n")+"\n");
  if (id==="split" || id==="crowded") {
    const cues=story.map((text,i)=>({start:15+i*45,end:60+i*45,text}));
    cues.push({start:120,end:135,text:"另一位说话者",position:"top"});
    if (id==="crowded") plan.qc.safe=[.08,.40,.12,.40];
    plan.captions.file="speech.json";
    fs.writeFileSync(path.join(source,"speech.json"),JSON.stringify({version:1,fps:30,cues}));
  }
  fs.writeFileSync(path.join(source,"plan.json"),JSON.stringify(plan));
  fs.writeFileSync(path.join(source,"scene.js"),[
    'globalThis.drawFrame = s => {',
    's.fill("#eae9e2");',
    's.text("Take 01",s.w*.48,s.h*.41,{id:"mark",size:100,align:"center",weight:650});',
    'for(let i=0;i<49;i++){const k=s.w*(.18+i/80),t=5+MD.noise(i,4)*65;',
    's.line(k,s.h*.54-t,k,s.h*.54+t,i*4<s.frame?"#d8431d":"#bbbcb5",7);}',
    id==="collision"?'s.text("Protected",s.w*.48,s.h*.86-20,{id:"title",size:50,align:"center"});':"",
    // A scene that forgets to restore its clip must not crop the subtitle plate.
    's.c.beginPath();s.c.rect(0,0,1,1);s.c.clip();s.c.globalAlpha=0;',
    '};'
  ].join("\n"));
  python([path.join(scripts,"studio.py"),"preview",source,"--out",dest]);
  const data = JSON.parse(fs.readFileSync(path.join(dest,"captions.json"),"utf8"));
  assert.equal(data.warnings.some(warn => warn.code==="caption_overlap"),["overlap","split","crowded"].includes(id));
  for (const ext of ["srt","vtt"])
    assert.equal(fs.existsSync(path.join(dest,"captions."+ext)),mode!=="burn");
  assert.equal(fs.existsSync(path.join(dest,"cues.js")),mode!=="sidecar");
  return dest;
}

function checkGeometry(destination,layout) {
  const boxes = path.join(destination,"layout.json");
  const track=JSON.parse(fs.readFileSync(path.join(destination,"captions.json"),"utf8"));
  fs.writeFileSync(boxes,JSON.stringify({...layout,caption_track:track}));
  const code = [
    "import json,sys",
    "sys.path.insert(0,sys.argv[1])",
    "import review",
    "p=json.load(open(sys.argv[2],encoding='utf-8'))",
    "a=review.Audit(p,review.timeline(p)[0])",
    "data=review.check_layout(json.load(open(sys.argv[3],encoding='utf-8')),a)",
    "print(json.dumps(dict(warnings=a.warnings,track=data['captions'])))"
  ].join("\n");
  const report = JSON.parse(python(["-c",code,scripts,path.join(destination,"plan.json"),boxes]));
  fs.writeFileSync(path.join(destination,"warnings.json"),JSON.stringify(report.warnings));
  assert.equal(report.track.preparation_warnings,track.warnings.length);
  assert.equal(report.track.unexpected,0);
  assert.equal(report.track.cues.length,track.cues.length);
  for(const cue of report.track.cues){
    assert.equal(cue.status,track.mode==="sidecar"?"sidecar":"matched",JSON.stringify(cue));
  }
  for(const issue of track.warnings)assert.ok(report.warnings.some(w=>
      w.code===issue.code && w.frame===issue.frame && w.end_frame===issue.end_frame));
  return report.warnings.filter(w=>!w.code.startsWith("caption_"));
}

async function controls(page) {
  const bar=await page.$eval("input",e=>e.getBoundingClientRect().toJSON());
  const y=bar.y+bar.height/2;
  const frames=[];
  for (const [progress,cue] of [[.22,1],[.5,2],[.7,3]]) {
    await page.mouse.move(bar.x+5,y);
    await page.mouse.down();
    await page.mouse.move(bar.x+bar.width*progress,y,{steps:4});
    await page.mouse.up();
    await page.waitForFunction(id=>motion.stage.boxes.some(b=>b.id==="md-caption-"+id+"-1"),
                               {timeout:3000},cue);
    const snapshot=await page.evaluate(()=>[motion.stage.frame,Number(document.querySelector("input").value)]);
    assert.equal(snapshot[0],snapshot[1]);
    frames.push(snapshot[0]);
  }
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(f=>motion.stage.frame===f-1,{timeout:3000},frames[2]);
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(f=>motion.stage.frame===f,{timeout:3000},frames[2]);
  await page.click("button");
  await page.waitForFunction(f=>document.querySelector("button").textContent==="Pause" &&
                               motion.stage.frame>f+2,{timeout:3000},frames[2]);
  await page.click("button");
  await page.waitForFunction(()=>document.querySelector("button").textContent==="Play",{timeout:3000});
  const stopped=await page.evaluate(()=>motion.stage.frame);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  assert.equal(await page.evaluate(()=>motion.stage.frame),stopped);
  return {dragged:frames,stopped};
}

async function exercise(page,item) {
  const dest=build(item),{id}=item;
  await page.goto(pathToFileURL(path.join(dest,"preview.html")).href,{waitUntil:"load"});
  const result = await page.evaluate(async () => {
    await document.fonts.ready;
    await motion.ready;
    const canvas = motion.stage.canvas, frames=[];
    const refs=new Map();
    for (let f=0; f<motion.stage.frames; f++) {
      frames.push(await motion.seek(f));
      if ([14,15,60,105,149,150].includes(f)) refs.set(f,canvas.toDataURL());
    }
    for (const f of [105,15,150,14,60,149]) {
      await motion.seek(f);
      if (canvas.toDataURL()!==refs.get(f)) throw Error("Unstable caption seek at "+f);
    }
    await motion.seek(15);
    const area=frames[15].boxes.find(b=>b.id==="md-caption-area");
    let luma=null;
    if (area) {
      const pixel=motion.stage.c.getImageData(area.x+area.w/2,area.y+area.h*.08,1,1).data;
      luma=(pixel[0]+pixel[1]+pixel[2])/3;
    }
    return {layout:{width:canvas.width,height:canvas.height,frames},luma};
  });
  const {layout,luma}=result;
  const warnings=checkGeometry(dest,layout);
  if (id==="collision") {
    assert.ok(warnings.some(w=>w.code==="overlap" && w.subjects.includes("title") &&
                              w.subjects.includes("md-caption-area")));
  } else if (id==="crowded") {
    const conflict=warnings.find(w=>w.code==="overlap" && w.subjects.includes("md-caption-area") &&
                                    w.subjects.includes("md-caption-area-top"));
    assert.ok(conflict);
    assert.deepEqual([conflict.frame,conflict.end_frame],[120,135]);
  } else if (id==="overflow") {
    assert.ok(warnings.some(w=>w.code==="clipped"));
  } else {
    assert.deepEqual(warnings,[]);
  }
  const rows=f=>layout.frames[f].boxes.filter(b=>/^md-caption-\d+/.test(b.id))
    .sort((a,b)=>a.id.localeCompare(b.id,"en",{numeric:true}));
  for (let f=0;f<180;f++) {
    const texts=rows(f).map(b=>b.text);
    const ids=layout.frames[f].boxes.map(b=>b.id);
    assert.equal(new Set(ids).size,ids.length,"Duplicate box at frame "+f);
    const plates=ids.filter(name=>name.startsWith("md-caption-area"));
    if (id==="sidecar" || f<15 || f>=150) {
      assert.deepEqual(plates,[]);
      assert.deepEqual(texts,[]);
    } else {
      const index=f<60?0:f<105?1:2;
      const extra=["overlap","split","crowded"].includes(id) && f>=120 && f<135 ? "另一位说话者" : "";
      assert.equal(plates.length,extra && id!=="overlap"?2:1);
      assert.equal(texts.join("").replace(/\s/g,""),(story[index]+extra).replace(/\s/g,""));
      if (id!=="overflow")
        assert.ok(texts.every(t=>!/^[，。、！？）》.,%]/.test(t) && !/[（《]$/.test(t)));
    }
  }
  if (id!=="sidecar" && id!=="overflow") assert.ok(luma<100,"Caption was not painted");
  if (id==="split") {
    const areas=layout.frames[120].boxes.filter(b=>b.id.startsWith("md-caption-area"));
    assert.deepEqual(areas.map(b=>b.id),["md-caption-area-top","md-caption-area"]);
    assert.ok(areas[0].y+areas[0].h<areas[1].y);
  }
  if (id==="small" || id==="vertical") {
    assert.ok(rows(105).length>1,"Long word should split without shrinking");
    const fallback=await page.evaluate(async () => {
      const cue=MD_CAPTIONS.cues[2];
      cue.lines=[cue.text];
      const boxes=(await motion.seek(105)).boxes;
      return boxes.filter(b=>/^md-caption-\d+/.test(b.id));
    });
    assert.ok(fallback.length>1);
    assert.equal(fallback.map(b=>b.text).join(""),story[2]);
    assert.ok(fallback.every(b=>b.x>=item.w*.08 && b.x+b.w<=item.w*.88));
  }
  const viewports=[];
  for (const [width,height] of [[1280,720],[800,320],[390,800],[320,800]]) {
    await page.setViewport({width,height,deviceScaleFactor:1});
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    const dimensions=await page.evaluate(()=>{
      const c=document.querySelector("canvas").getBoundingClientRect();
      const nav=document.querySelector("nav").getBoundingClientRect();
      const d=document.documentElement;
      return {viewport:[innerWidth,innerHeight],content:[d.scrollWidth,d.scrollHeight],
              canvas:[c.width,c.height],gap:nav.top-c.bottom};
    });
    assert.deepEqual(dimensions.viewport,[width,height]);
    assert.deepEqual(dimensions.content,[width,height]);
    const [cw,ch]=dimensions.canvas;
    assert.ok(cw>0 && ch>0 && Math.abs(cw-ch*item.w/item.h)<1,JSON.stringify(dimensions));
    assert.ok(dimensions.gap>=-.1,JSON.stringify(dimensions));
    if (id==="wide" || id==="vertical") Object.assign(dimensions,await controls(page));
    viewports.push(dimensions);
    await page.evaluate(()=>{
      const input=document.querySelector("input");
      input.value=60;input.dispatchEvent(new Event("input"));
    });
    await page.waitForFunction(()=>motion.stage.frame===60 && document.querySelector("output").value.includes("60 /"));
    if (id==="wide" || id==="vertical") await page.screenshot({path:path.join(dest,"preview-"+width+".png")});
  }
  fs.writeFileSync(path.join(dest,"viewports.json"),JSON.stringify(viewports,null,2)+"\n");
  console.log(id,layout.frames.length+" frames",warnings.length+" layout candidates");
}

(async()=>{
  const scratch=fs.mkdtempSync(path.join(root,".chrome-"));
  const env={...process.env,HOME:scratch,TMPDIR:scratch,XDG_CACHE_HOME:scratch,XDG_CONFIG_HOME:scratch};
  let browser;
  try {
    browser=await puppeteer.launch({executablePath,headless:true,env,userDataDir:path.join(scratch,"profile")});
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.setRequestInterception(true);
    page.on("request",r=>{
      if (/^(file:|data:|blob:)/.test(r.url())) return r.continue();
      errors.push("External dependency "+r.url());return r.abort();
    });
    for (const item of cases) {
      await exercise(page,item);
      assert.deepEqual(errors,[]);
    }
  } finally {
    if (browser) await browser.close();
    fs.rmSync(scratch,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});

/* Exercise the public player on an HTTP project subpath in a fresh browser profile. */
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const path=require("node:path");
const closeBrowser=require("../skills/motion-director/scripts/close-browser.cjs");
const [url,tools]=process.argv.slice(2),executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
assert.ok(url && tools && executablePath,"Pass the published URL, tools folder and HYPERFRAMES_BROWSER_PATH");
const base=new URL(url);
assert.ok(/^https?:$/.test(base.protocol)&&base.pathname.endsWith("/"));
const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");

async function slowNetwork(page){
  await page.emulateNetworkConditions({download:250000,upload:125000,latency:65});
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto(base.href,{waitUntil:"domcontentloaded"});
  await page.waitForSelector(".start-film");
  assert.equal(await page.$eval('[data-quality][aria-pressed="true"]',b=>b.dataset.quality),"lite");
  await page.$eval("video",v=>{
    v.muted=true;
    window.stalls=0;
    v.addEventListener("playing",()=>v.addEventListener("waiting",()=>window.stalls++),{once:true});
  });
  await page.click(".start-film");
  await page.waitForFunction(()=>document.querySelector("video").ended,{timeout:60000});
  assert.deepEqual(await page.$eval("video",v=>[v.videoWidth,v.videoHeight,v.currentTime,window.stalls]),[960,540,15,0]);
  await page.emulateNetworkConditions(null);
  await page.click(".start-film");
  await page.waitForFunction(()=>document.querySelector("video").currentTime>.5&&!document.querySelector("video").paused);
  await page.click('[data-quality="hd"]');
  await page.waitForFunction(()=>{
    const v=document.querySelector("video");
    return v.videoWidth===1920&&!v.paused&&!v.seeking&&v.currentTime>=.5;
  });
  console.log("2 Mbps, uninterrupted Lite playback and a live switch to HD passed");
}

async function slowEstimate(page){
  // A cached CDN can deliver the opening script in a burst on a slow link.
  await page.evaluateOnNewDocument(()=>{
    Object.defineProperty(navigator,"connection",{value:{downlink:1.5,saveData:false}});
  });
  for(const [search,expected] of [["","lite"],["?quality=hd","hd"]]){
    await page.goto(base.href+search,{waitUntil:"domcontentloaded"});
    await page.waitForSelector(".start-film");
    assert.equal(await page.$eval('[data-quality][aria-pressed="true"]',b=>b.dataset.quality),expected);
  }
  console.log("Slow network estimate and explicit HD preference passed");
}

async function capture(page,name){
  if(!process.env.PAGES_SHOTS)return;
  await page.evaluate(async()=>{
    await Promise.allSettled(document.getAnimations().map(a=>a.finished));
    await document.fonts.ready;
    const image=new Image();
    image.src=document.querySelector("video").poster;
    await image.decode();
    await Promise.all(Array.from(document.images).filter(i=>i.getBoundingClientRect().top<innerHeight).map(i=>i.decode()));
  });
  await page.screenshot({path:path.join(process.env.PAGES_SHOTS,name+".png")});
}

async function check(page){
  const requests=[],errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400)errors.push(r.url()+" "+r.status());});
  page.on("request",r=>requests.push(r.url()));
  page.setDefaultTimeout(90000);
  await page.setViewport({width:1368,height:900});
  const response=await page.goto(base.href,{waitUntil:"domcontentloaded"});
  assert.equal(response.status(),200);
  await page.waitForSelector(".start-film");
  const data=await page.evaluate(async()=>{
    const heading=document.querySelector("h1");
    const style=getComputedStyle(heading);
    await document.fonts.load(style.fontWeight+" 16px "+style.fontFamily,heading.textContent);
    const poster=new Image();
    poster.src=document.querySelector("video").poster;
    await poster.decode();
    const {media,catalog,sounds,typebook}=MD_LIBRARY;
    return {films:media.films.length,cuts:media.films.flatMap(f=>f.versions).length,
      titles:Object.values(media.looks).flatMap(Object.values).length,components:catalog.components.length,
      sounds:sounds.length,faces:Object.keys(typebook.faces).length,
      fonts:Array.from(document.fonts).filter(f=>f.status==="loaded").map(f=>f.family),
      preload:document.querySelector("video").preload,version:media.online.release,
      quality:document.querySelector('[data-quality][aria-pressed="true"]')?.dataset.quality,
      lite:media.films.flatMap(f=>f.versions).filter(v=>v.lite).length};
  });
  assert.deepEqual([data.films,data.cuts,data.titles,data.components,data.sounds,data.faces],[14,22,16,35,21,15]);
  assert.equal(data.preload,"none");
  assert.ok(["hd","lite"].includes(data.quality));
  assert.equal(data.lite,17);
  assert.ok(data.fonts.some(f=>f.includes("MD_title_thorn")));
  assert.ok(!requests.some(s=>/\.(mp4|wav)$/.test(s)||/\/type\/(?!title-).*\.(woff2|ttf)$/.test(s)),
    "Loading the index must not fetch audio, movies, or full editing fonts");
  console.log("Opening screen",data);
  await capture(page,"desktop");

  await page.click('[data-quality="hd"]');
  await page.$eval("video",v=>{v.muted=true;});
  await page.click(".start-film");
  await page.waitForFunction(()=>document.querySelector("video").currentTime>.4);
  const playing=await page.$eval("video",v=>[v.videoWidth,v.videoHeight,v.paused,Math.round(v.duration)]);
  assert.deepEqual(playing,[1920,1080,false,15]);
  await page.$eval("video",v=>v.pause());
  const time=await page.$eval("video",v=>v.currentTime);
  await page.click('[data-quality="lite"]');
  await page.waitForFunction(()=>{const v=document.querySelector("video");return v.videoWidth===960&&!v.seeking&&v.readyState>=2;});
  const light=await page.$eval("video",v=>[v.videoHeight,v.paused,v.currentTime,v.muted,v.src]);
  assert.deepEqual(light,[540,true,time,true,await page.$eval(".action-row .dark",a=>a.href)]);
  assert.ok((await page.$eval(".metrics",m=>m.textContent)).includes("960 × 540"));
  await page.click('[data-version="1"]');
  await page.waitForFunction(()=>{const v=document.querySelector("video");return v.videoWidth===540&&!v.seeking&&v.currentTime>.3;});
  const next=await page.$eval("video",v=>[v.videoHeight,v.paused,v.muted,v.currentTime]);
  assert.deepEqual(next,[960,true,true,time]);
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  await page.goto(base.href+"?lang=en&quality=lite#films/homeward/2",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("h1")?.textContent==="Homeward");
  assert.equal(await page.$eval("html",h=>h.lang),"en");
  await page.waitForFunction(()=>document.fonts.status==="loaded");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.ok(await page.$$eval("[data-frame] span:last-child",labels=>
    labels.every(label=>label.clientHeight<=Math.ceil(parseFloat(getComputedStyle(label).lineHeight)))));
  await capture(page,"portrait");
  const frame=await page.$eval("[data-note]",b=>Number(b.dataset.note));
  await page.click("[data-note]");
  await page.waitForFunction(n=>{
    const v=document.querySelector("video");
    return v.paused&&!v.seeking&&v.readyState>=2&&v.videoWidth===540&&Math.floor(30*v.currentTime)===n;
  },{},frame);
  await page.click("#language");
  await page.waitForFunction(()=>document.querySelector("h1")?.textContent==="洄游");
  console.log("Play, pause, portrait, deep link, language and note",frame);
  await page.click('#tabs a[href="#type"]');
  await page.waitForSelector("#proof .viewer canvas");
  await page.waitForFunction(()=>!document.querySelector("#proof .still").disabled);
  await page.click("#split-type");
  await page.waitForFunction(()=>document.querySelector("#split-type").getAttribute("aria-pressed")==="true");
  await page.waitForFunction(()=>!document.querySelector("#proof .still").disabled);
  assert.ok(await page.evaluate(()=>Array.from(document.fonts).some(f=>f.family.includes("MD_local_")&&f.status==="loaded")));
  await page.click('#tabs a[href="#sounds"]');
  await page.waitForSelector("#bank .audition");
  assert.equal(await page.$$eval("#bank .audition",nodes=>nodes.length),21);
  assert.deepEqual(requests.filter(s=>/^https?:/.test(s)&&!s.startsWith(base.href)),[]);
  assert.deepEqual(errors,[]);
  console.log("Type comparison, sound bank and same-origin loading passed");
}

(async()=>{
  const browser=await puppeteer.launch({executablePath,headless:true});
  try{
    await check(await browser.newPage());
    if(["127.0.0.1","localhost","[::1]"].includes(base.hostname)){
      const privateWindow=await browser.createBrowserContext();
      try{
        await slowNetwork(await privateWindow.newPage());
        await slowEstimate(await privateWindow.newPage());
      }finally{await privateWindow.close();}
    }
  }finally{await closeBrowser(browser);}
})().catch(e=>{console.error(e);process.exitCode=1;});

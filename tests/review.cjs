/* Evidence desk checks. Use review directories produced by review.py --evidence. */
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const path=require("node:path");
const fs=require("node:fs");
const {pathToFileURL}=require("node:url");
const [tools,...cases]=process.argv.slice(2);
const executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
assert.ok(tools && cases.length && executablePath,"Specify TOOLS REVIEW_DIR [...] and HYPERFRAMES_BROWSER_PATH");
const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
const viewports=[[1320,820],[1024,710],[390,844],[320,620],[820,330]];
const loadStill=page=>page.$eval("#still",img=>img.decode());
const value=(page,selector)=>page.$eval(selector,el=>el.value);
const content=(page,selector)=>page.$eval(selector,el=>el.textContent);

async function layout(page,report) {
  let runs=0;
  for(const [width,height] of viewports) {
    await page.setViewport({width,height});
    for(const language of ["en","zh-CN"]) {
      await page.click("#language");
      const info=await page.evaluate(()=>{
        const $=q=>document.querySelector(q);
        const {width:w,height:h,left:x}= $("#still").getBoundingClientRect();
        return {lang:document.documentElement.lang,width:document.documentElement.scrollWidth,
          title:$("#open").textContent,w,h,x,visible:!$("#viewer").hidden,overflow:
          ["#viewer","#annotations","#screen",".tools","aside"].filter(q=>$(q).scrollWidth>$(q).clientWidth+1)};
      });
      const reason=JSON.stringify({width,height,language,info});
      assert.equal(info.width,width,reason);
      assert.equal(info.lang,language);
      assert.equal(info.title,language==="en"?"Load movie":"载入成片");
      assert.equal(info.visible,report.samples.length>0);
      assert.deepEqual(info.overflow,[],reason);
      if(info.visible) {
        assert.ok(info.w>40 && info.h>40 && info.x>=-1 && info.x+info.w<=width+1,reason);
        assert.ok(Math.abs(info.w-info.h*report.width/report.height)<1.1,reason);
      }
      runs++;
    }
  }
  return runs;
}

async function inject(page,data) {
  return page.evaluate(async payload=>{
    const el=document.querySelector("#note-file"),transfer=new DataTransfer();
    transfer.items.add(new File([JSON.stringify(payload)],"notes.json",{type:"application/json"}));
    el.files=transfer.files;
    await el.onchange({target:el});
    return document.querySelector("#notice").textContent;
  },data);
}

async function annotate(page,report,sample) {
  await loadStill(page);
  const start=sample.frame;
  const line="画面 · </script><em>复查</em> & 音色";
  assert.equal(await page.$eval("#save-notes",n=>n.disabled),true);
  await page.$eval("#still",img=>img.scrollIntoView({block:"center"}));
  const box=await page.$eval("#still",img=>img.getBoundingClientRect().toJSON());
  const wanted=[Math.floor(box.x+.35*box.width),Math.floor(box.y+.62*box.height)];
  await page.mouse.click(...wanted);
  await page.waitForSelector("#annotations[open] #note",{visible:true,timeout:3000});
  const xy=await page.$eval("#pin",el=>{
    const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];
  });
  assert.ok(xy.every((v,i)=>Math.abs(v-wanted[i])<1.1),JSON.stringify([wanted,xy]));
  await page.select("#kind","timing");
  await page.focus("#note");
  await page.keyboard.sendCharacter(line);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  assert.equal(await value(page,"#note"),line);
  assert.equal(await page.$eval("#time",n=>n.hash),"#frame="+start);
  await page.click("#language");
  assert.equal(await value(page,"#note"),line);
  await page.click("#language");
  assert.equal(await page.$$eval("#stills .marked",list=>list.length),1);
  await page.click("#save-notes");
  const payload=await page.evaluate(()=>window.download);
  assert.equal(payload.sha256,report.evidence.sha256);
  const note=payload.notes[0];
  const pixel=[Math.floor((wanted[0]-box.x)*report.width/box.width),
    Math.floor((wanted[1]-box.y)*report.height/box.height)];
  assert.deepEqual(note,{frame:start,shot:sample.shot,kind:"timing",point:pixel,text:line});
  assert.deepEqual(payload.samples,report.samples.map(s=>s.frame));
  for(const changed of [{sha256:"wrong"},{samples:[]},{width:report.width-1},
    {notes:[note,note]},{notes:[{...note,shot:"wrong"}]},{notes:[{...note,kind:"unknown"}]},
    {notes:[{...note,point:[report.width,1]}]},{notes:[{...note,point:[1.2,3]}]},
    {notes:[{...note,text:"a".repeat(1601)}]}]) {
    assert.match(await inject(page,{...payload,...changed}),/无效/);
  }
  const other=report.samples.find(s=>s.frame!==start);
  const earlier=other?[{...note,frame:other.frame,shot:other.shot}]:[];
  assert.match(await inject(page,{...payload,notes:[...earlier,{...note,text:"Changed"}]}),/不同批注/);
  assert.equal(await page.$$eval("#stills .marked",list=>list.length),1);
  assert.equal(await value(page,"#note"),line);
  assert.equal(await page.$("em"),null);
  await page.reload();
  assert.equal(await value(page,"#note"),"");
  await page.click("#annotations summary");
  assert.match(await inject(page,payload),/已载入/);
  assert.equal(await value(page,"#note"),line);
  if(other) {
    const offset=report.samples.indexOf(other);
    await page.$eval("#stills",(strip,n)=>strip.children[n].click(),offset);
    assert.equal(await value(page,"#note"),"");
    assert.equal(await page.$eval("#pin",el=>el.hidden),true);
    await page.click("#next-note");
    assert.equal(await value(page,"#note"),line);
    assert.equal(await value(page,"#kind"),"timing");
  }
  await page.click("#remove-pin");
  assert.equal(await page.$eval("#pin",n=>n.hidden),true);
  await page.click("#save-notes");
  assert.equal((await page.evaluate(()=>window.download)).notes[0].point,null);
  return payload;
}

async function movie(page,folder,moviePath) {
  const picker=await page.$("#file");
  await picker.uploadFile(path.resolve(folder,"report.json"));
  await page.waitForFunction(()=>document.getElementById("hint").textContent.includes("无法核对"));
  await picker.uploadFile(moviePath);
  await page.waitForSelector("#toggle",{visible:true,timeout:7000});
  assert.match(await content(page,"#hint"),/SHA-256/);
  assert.equal(await page.$eval("#still-notes",n=>n.hidden),true);
  await page.$eval("#movie",v=>{v.currentTime=v.duration/2;});
  await page.waitForFunction(()=>!document.getElementById("movie").seeking);
  await page.click("#toggle");
  await loadStill(page);
  assert.equal(await page.$eval("#still-notes",n=>n.hidden),false);
  await page.click("#next-note");
  assert.equal(await value(page,"#kind"),"timing");
  assert.match(await value(page,"#note"),/复查/);
}

async function check(browser,folder) {
  const report=JSON.parse(fs.readFileSync(path.join(folder,"report.json"),"utf8"));
  const page=await browser.newPage(),errors=[];
  page.setDefaultTimeout(6000);
  page.on("pageerror",error=>errors.push(error.message));
  page.on("request",req=>{if(/^https?:/.test(req.url()))errors.push(req.url());});
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  // Capture exactly the bytes offered to the browser, keeping the user's Downloads untouched.
  await page.evaluateOnNewDocument(()=>{
    const create=URL.createObjectURL.bind(URL);
    URL.createObjectURL=blob=>{
      if(blob.type==="application/json")window.download=blob.text().then(JSON.parse);
      return create(blob);
    };
    HTMLAnchorElement.prototype.click=function(){if(!this.href.startsWith("blob:"))throw Error("Unexpected link");};
  });
  const sample=report.samples[Math.floor(report.samples.length/2)];
  const url=pathToFileURL(path.resolve(folder,"index.html")).href;
  await page.goto(url+"#lang=zh"+(sample?"&frame="+sample.frame:""));
  assert.deepEqual(errors,[]);
  if(sample) {
    assert.equal(await page.$eval("#time",el=>el.hash),"#frame="+sample.frame);
    await page.click("#annotations summary");
  }
  const layouts=await layout(page,report);
  let loaded=false;
  if(sample) {
    await page.click("#annotations summary");
    await page.setViewport({width:1290,height:850});
    await annotate(page,report,sample);
    if(!await page.$eval("#grid",n=>n.hidden)){
      await page.click("#grid");
      assert.equal(await page.$eval("#guides",n=>n.hidden),false);
    }
    const movies=fs.readdirSync(path.resolve(folder,"..")).filter(n=>n.match(/\.mp4$/i));
    if(movies.length===1 && report.video.endsWith(".mp4")){
      await movie(page,folder,path.resolve(folder,"..",movies[0]));
      loaded=true;
    }
  } else assert.match(await content(page,"#status"),/失败/);
  assert.deepEqual(errors,[]);
  console.log(path.basename(path.dirname(folder)),layouts,"layouts",sample?"note round trip":"no samples",loaded?"movie verified":"");
  await page.close();
}

(async()=>{
  const browser=await puppeteer.launch({headless:true,executablePath});
  try{for(const folder of cases)await check(browser,folder);}
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

/* Usage: node tests/recheck.cjs TOOLS_DIR RECHECK_DIR... */
"use strict";
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const fs=require("node:fs"),path=require("node:path");
const {pathToFileURL}=require("node:url");
const [tools,...rooms]=process.argv.slice(2);
const chrome=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
assert.ok(rooms.length&&process.env.HYPERFRAMES_BROWSER_PATH);

async function test(browser,folder){
  const changes=JSON.parse(fs.readFileSync(path.join(folder,"changes.json"),"utf8"));
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(!r.url().startsWith("file:"))errors.push(r.url());});
  await page.goto(pathToFileURL(path.resolve(folder,"index.html")).href);
  assert.deepEqual(await page.$eval("#data",el=>JSON.parse(el.textContent)),changes);
  assert.equal(await page.$eval("#error",el=>!!el.textContent),changes.violations.length>0);
  if(!changes.pairs){
    assert.equal(await page.$eval("main",el=>el.hidden),true);
    assert.deepEqual(errors,[]);
    await page.close();return;
  }
  const count=changes.pairs.length;
  let clicked=0,crops=0;
  for(const language of ["zh-Hans","en"]){
    if(language==="en")await page.click("#lang");
    for(const width of [1280,820,560,390,320]){
      await page.setViewport({width,height:740});
      const info=await page.evaluate(()=>{
        const data=JSON.parse(document.querySelector("#data").textContent);
        for(const button of document.querySelectorAll(".tabs button")){
          button.click();
          const rows=document.querySelectorAll(".issue");
          const group=button.dataset.group;
          if(rows.length!==data.alerts.filter(w=>group==="all"||w.state===group).length)throw Error(group);
        }
        document.querySelector(".tabs button").click();
        let clicks=0;
        for(const button of document.querySelectorAll(".issue")){
          if(button.disabled)continue;
          button.click();clicks++;
          if(document.querySelector("#frames").selectedIndex!==Number(button.dataset.point))
            throw Error("Wrong sample");
          for(const mark of document.querySelectorAll(".aim")){
            const a=mark.getBoundingClientRect(),b=mark.parentElement.getBoundingClientRect();
            if(a.width<1||a.height<1||a.right<b.left||a.left>b.right||a.bottom<b.top||a.top>b.bottom)
              throw Error("Details out of frame");
          }
        }
        return {width:document.documentElement.scrollWidth,clicks,lang:document.documentElement.lang};
      });
      assert.equal(info.lang,language);assert.ok(info.width<=width+1);clicked+=info.clicks;
    }
  }
  for(let i=0;i<count;i++){
    const pair=await page.evaluate(async index=>{
      const menu=document.querySelector("#frames");
      menu.selectedIndex=index;menu.dispatchEvent(new Event("change"));
      const imgs=Array.from(document.querySelectorAll("img"));
      await Promise.all(imgs.map(img=>img.decode()));
      if(imgs.some(img=>!img.naturalWidth))throw Error("Empty image");
      return {frame:menu.value,link:document.querySelector("#open").hash,
              src:imgs.map(img=>img.getAttribute("src")),mark:document.querySelectorAll(".aim").length};
    },i);
    const f=changes.pairs[i];
    assert.equal(pair.link,"#frame="+f);assert.equal(pair.frame,"F"+f);
    assert.equal(pair.mark,2*(changes.details[f]?.length||0));
    assert.deepEqual(pair.src.slice(0,2),changes.images[i].map(s=>"pictures/"+s));
    crops+=pair.mark;
  }
  await page.click("#previous");
  assert.equal(await page.$eval("#frames",e=>e.selectedIndex),Math.max(0,count-2));
  for(const file of ["a/index.html","b/index.html","pictures/index.html"])
    assert.ok(fs.statSync(path.join(folder,file)).size>100);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(path.basename(folder),{pairs:count,crops,clicked,layouts:10});
}
(async()=>{
  const browser=await chrome.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH});
  try{for(const room of rooms)await test(browser,room);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

/* Check an exported proof sheet, its links and the exact pixels at the preview deep link. */
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const fs=require("node:fs");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const [base,tools,snapshots]=process.argv.slice(2);
const executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
if(!base||!tools||!executablePath)throw Error("Specify BOARDS TOOLS [SCREENSHOTS] and HYPERFRAMES_BROWSER_PATH");
const pup=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
(async()=>{
  const browser=await pup.launch({executablePath,headless:true});
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    page.on("requestfailed",r=>errors.push(r.url()));
    await page.goto(pathToFileURL(path.resolve(base,"index.html")).href);
    const {count,flagged}=await page.evaluate(()=>{
      const p=MD_PROOFS.items;
      return {count:p.reduce((s,it)=>s+it.layout.frames.length,0),
        flagged:p.reduce((s,it)=>s+it.layout.frames.filter(({frame})=>it.warnings.some(w=>w.frame<=frame&&w.end_frame>frame)).length,0)};
    });
    if(await page.evaluate(()=>MD_PROOFS.typeComparison)){
      assert.equal(await page.$$eval(".art",all=>all.length),await page.evaluate(()=>MD_PROOFS.items.length));
      await page.select("#pick","");
    }
    if(snapshots) fs.mkdirSync(snapshots,{recursive:true});
    for(const width of [1280,360]){
      await page.setViewport({width,height:850});
      await page.evaluate(async()=>{
        const imgs=Array.from(document.images);
        for (const img of imgs)img.loading="eager";
        await Promise.all(imgs.map(img=>img.decode()));
      });
      const shape=await page.evaluate(()=>[document.body.scrollWidth,
        document.querySelectorAll(".art").length,
        [...document.images].every(img=>Math.abs(img.width/img.height-img.naturalWidth/img.naturalHeight)<.05)]);
      assert.deepEqual(shape,[width,count,true]);
      if(snapshots)await page.screenshot({path:path.join(snapshots,width+".jpg"),quality:89,type:"jpeg",fullPage:true});
      await page.click("#lang");
    }
    if(await page.evaluate(()=>MD_PROOFS.typeComparison)){
      for(const width of [1280,320]){
        await page.setViewport({width,height:850});
        const targets=await page.$$eval("#pick option",all=>all.slice(1).map(e=>e.value));
        assert.ok(targets.length);
        for(const choice of targets){
          await page.select("#pick",choice);
          const view=await page.evaluate(()=>({
            matches:[...document.querySelectorAll(".art")].map(a=>a.hash),
            count:MD_PROOFS.items.length, width:document.body.scrollWidth
          }));
          assert.deepEqual(view.matches,Array(view.count).fill("#frame="+choice));
          assert.equal(view.width,width);
        }
        await page.click("#lang");
        assert.equal(await page.$eval("#pick",e=>e.value),targets.at(-1));
        await page.select("#pick","");
        assert.equal(await page.$$eval(".art",all=>all.length), count);
      }
    }
    await page.click("#safe");
    await page.click("#boxes");
    assert.equal(await page.$eval(".safe",x=>getComputedStyle(x).display),"block");
    await page.click("#flags");
    assert.equal(await page.$$eval(".art",xs=>xs.length),flagged);
    await page.click("#flags");
    const links=await page.$$eval("article",all=>all.map(a=>a.querySelector("figure:last-child .art").href));
    for(const url of links){
      const target=Number(url.split("=")[1]);
      const monitor=await browser.newPage();
      monitor.on("pageerror",e=>errors.push(e.message));
      await monitor.goto(url);
      await monitor.waitForFunction(frame=>motion.stage.frame===frame,{timeout:10000},target);
      await monitor.waitForFunction(()=>{
        const track=document.querySelector("audio");
        return !track || (!track.error && track.readyState>=2);
      },{timeout:10000});
      const result=await monitor.evaluate(()=>motion.stage.canvas.toDataURL().split(",")[1]);
      const directory=url.split("/").at(-2);
      assert.ok(fs.readFileSync(path.join(base,directory,"frame-"+target+".png")).equals(Buffer.from(result,"base64")),
                "Preview frame differs from proof: "+directory);
      await monitor.close();
    }
    assert.deepEqual(errors,[]);
    console.log({stills:count,flagged,links:links.length});
  }finally{await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});

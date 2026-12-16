/* Exercise the local handoff without JS. Click each ZIP once and hash the saved copy. */
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const fs=require("node:fs");
const {createRequire}=require("node:module");
const path=require("node:path");
const {pathToFileURL,fileURLToPath}=require("node:url");
const [tools,folder,out]=process.argv.slice(2);
const executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
assert.ok(tools && folder && out && executablePath,"Specify TOOLS DISTRIBUTIONS NEW_DOWNLOAD_DIR and HYPERFRAMES_BROWSER_PATH");
const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
const root=path.resolve(folder);
const dest=path.resolve(out);
const report=JSON.parse(fs.readFileSync(path.join(root,"build.json"),"utf8"));
const names=report.packages.map(x=>x.name);
const expected=["motion-director.zip","motion-director-source.zip","motion-director-screening.zip"];
assert.ok(names.length===2 || names.length===3);
assert.deepEqual(names,expected.slice(0,names.length));
const sizes=[[1440,940],[1024,780],[880,780],[841,780],[840,780],[800,640],[561,740],[560,740],[400,800],[360,780],[320,730]];
async function checkDownload(row){
  const target=path.join(dest,row.name);
  const until=Date.now()+120000;
  while(!fs.existsSync(target) && Date.now()<until)await new Promise(ok=>setTimeout(ok,100));
  assert.equal(fs.statSync(target).size,row.bytes);
  const sha=createHash("sha256");
  for await(const chunk of fs.createReadStream(target))sha.update(chunk);
  assert.equal(sha.digest("hex"),row.sha256,row.name);
}
(async()=>{
  fs.mkdirSync(dest);
  const browser=await puppeteer.launch({headless:true,executablePath});
  try{
    const context=await browser.createBrowserContext({downloadBehavior:{policy:"allow",downloadPath:dest}});
    const page=await context.newPage(),errors=[];
    await page.setJavaScriptEnabled(false);
    // Chrome can hand an aborted local navigation to the download manager.
    // Each of these exact files must subsequently pass the on-disk check.
    const targets=names.map(name=>pathToFileURL(path.join(root,name)).href);
    page.on("requestfailed",r=>{
      if(r.isNavigationRequest() && r.failure()?.errorText==="net::ERR_ABORTED" && targets.includes(r.url()))return;
      errors.push([r.url(),r.failure()?.errorText]);
    });
    page.on("pageerror",e=>errors.push(e.message));
    page.on("request",r=>{if(!r.url().startsWith("file:"))errors.push(r.url())});
    let layouts=0,links=0;
    for(const [width,height] of sizes){
      await page.setViewport({width,height});
      await page.goto(pathToFileURL(path.join(root,"index.html")).href);
      for(const lang of ["zh-Hans","en"]){
        const info=await page.evaluate(()=>({
          width:document.documentElement.scrollWidth,lang:document.documentElement.lang,
          links:[...document.links].map(a=>a.href),
          downloads:[...document.querySelectorAll("a.download[download]")].map(a=>a.getAttribute("href")),
          heights:[...document.querySelectorAll("a.download")].map(a=>a.getBoundingClientRect().height),
          commit:document.querySelector("footer code").textContent,
          overflow:[...document.querySelectorAll("div,article,h1,h2,p,header,footer,a")]
            .filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+1).map(e=>e.outerHTML.slice(0,80))
        }));
        assert.equal(info.width,width);
        assert.equal(info.lang,lang);
        assert.deepEqual(info.overflow,[],width+" "+lang);
        assert.equal(info.commit,report.commit);
        assert.deepEqual(info.downloads,names);
        assert.ok(info.heights.every(h=>h>=44 && h<56),width+" "+lang+" split button");
        for(const href of info.links){
          const file=fileURLToPath(href);
          assert.equal(path.dirname(file),root);
          assert.ok(fs.statSync(file).isFile());
          links++;
        }
        const opened=await page.evaluate(()=>{
          document.querySelectorAll("summary").forEach(s=>s.click());
          return [document.documentElement.scrollWidth,...[...document.querySelectorAll("details[open] code")].map(e=>e.textContent)];
        });
        assert.deepEqual(opened,[width,...report.packages.map(x=>x.sha256)]);
        layouts++;
        await Promise.all([page.waitForNavigation(),page.click("header a")]);
      }
      assert.equal(await page.evaluate(()=>document.documentElement.lang),"zh-Hans");
    }
    for(const row of report.packages){
      await page.click('a.download[href="'+row.name+'"]');
      await checkDownload(row);
    }
    assert.deepEqual(fs.readdirSync(dest).sort(),names.slice().sort());
    assert.deepEqual(errors,[]);
    console.log({layouts,links,verifiedDownloads:names.length});
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

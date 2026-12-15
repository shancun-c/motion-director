/* Verify the generated index and its original local targets without opening any project code. */
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const fs=require("node:fs");
const path=require("node:path");
const {fileURLToPath,pathToFileURL}=require("node:url");
const [tools,folder,screens]=process.argv.slice(2);
const executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
assert.ok(executablePath && tools && folder,"Specify TOOLS INVENTORY_DIR [SCREEN_DIR] and HYPERFRAMES_BROWSER_PATH");
const pup=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
const sizes=[[1440,900],[1080,720],[900,700],[755,670],[680,710],[390,844],[320,650]];
(async()=>{
  const browser=await pup.launch({headless:true,executablePath});
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
    page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
    const url=pathToFileURL(path.resolve(folder,"index.html")).href;
    const src=JSON.parse(fs.readFileSync(path.join(folder,"inventory.json"),"utf8"));
    await page.goto(url);
    assert.deepEqual(errors,[]);
    assert.deepEqual(await page.evaluate(()=>JSON.parse(document.querySelector("#book").textContent)),src);
    let layouts=0,checks=0;
    for(const [width,height] of sizes){
      await page.setViewport({width,height});
      for(const lang of ["zh-Hans","en"]){
        if(await page.evaluate(()=>document.documentElement.lang)!==lang)await page.click("#lang");
        assert.equal(await page.evaluate(()=>document.documentElement.lang),lang);
        const facts=await page.evaluate(async()=>{
          await Promise.all([...document.images].map(img=>img.decode()));
          const rows=[...document.querySelectorAll("article")];
          const errors=[];
          for(const [i,row]of rows.entries()){
            const kids=[...row.children].map(el=>el.getBoundingClientRect()).filter(r=>r.width>0);
            for(const [k,r]of kids.entries()){
              if(r.x<0 || r.right>innerWidth+1)errors.push("clipped "+i);
              for(const b of kids.slice(k+1)){
                if(Math.min(b.right,r.right)-Math.max(b.left,r.left)>1 &&
                   Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>1)errors.push("overlap "+i);
              }
            }
          }
          if(document.documentElement.scrollWidth>innerWidth)errors.push("spill");
          return {errors,count:rows.length,files:[...document.links].map(el=>el.href)};
        });
        assert.deepEqual(facts.errors,[],JSON.stringify({width,lang,errors:facts.errors.slice(0,2)}));
        assert.equal(facts.count,src.movies.length);
        for(const href of facts.files)assert.ok(fs.statSync(fileURLToPath(href)).isFile(),href);
        if(screens && [1440,390].includes(width)){
          fs.mkdirSync(screens,{recursive:true});
          await page.screenshot({path:path.join(screens,lang+width+".jpg"),quality:91});
        }
        for(const key of ["film","look","flag","all"]){
          await page.click('.group button[value="'+key+'"]');
          const expected=src.movies.filter(i=>key==="all" || key===i.group || key==="flag" && i.review?.warnings).length;
          assert.equal(await page.$$eval("article:not([hidden])",items=>items.length),expected);
          checks++;
        }
        layouts++;
      }
    }
    for(const item of src.movies){
      const count=await page.$eval("#search",(el,hash)=>{
        el.value=hash;el.dispatchEvent(new Event("input"));
        return document.querySelectorAll("article:not([hidden])").length;
      },item.sha256);
      assert.equal(count,src.movies.filter(i=>i.sha256===item.sha256).length);
    }
    assert.deepEqual(errors,[]);
    console.log(layouts,"layouts,",checks,"filters,",src.movies.length,"hash searches");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

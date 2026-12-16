/* Isolate the two returning fish. Compare their silhouettes with the title, seal and signature. */
"use strict";
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const [base,tools]=process.argv.slice(2);
const executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
if(!base||!tools||!executablePath)throw Error("Supply the premiere FILMS folder, TOOLS and HYPERFRAMES_BROWSER_PATH");
const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");

(async()=>{
  const browser=await puppeteer.launch({executablePath,headless:true});
  try{
    for(const variant of ["wide","tall"]){
      const page=await browser.newPage(),errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      const preview=path.resolve(base,"homeward",variant,"preview/preview.html");
      await page.goto(pathToFileURL(preview).href+"#frame=422");
      const result=await page.evaluate(async()=>{
        await motion.ready;
        const stage=motion.stage,original=stage.use.bind(stage);
        const calls=[],counts={},hits=[];
        // The real scene computes transforms and type bounds. Redraw just the fish on white.
        globalThis.marble=globalThis.shoal=()=>{};
        stage.use=(id,o)=>{if(id==="shape.veiltail")calls.push(o);};
        for(let f=310;f<480;f++){
          calls.length=0;
          const {boxes}=stage.draw(f,drawFrame);
          if(calls.length!==2)throw Error("Missing fish at "+f);
          stage.draw(f,s=>{
            s.fill("white");
            for(const options of calls)original("shape.veiltail",options);
          });
          for(const {x,y,w,h,id} of boxes){
            if(!["stamp","brush","latin"].includes(id))continue;
            counts[id]=(counts[id]||0)+1;
            const u=Math.floor(x),v=Math.floor(y);
            const {data}=stage.c.getImageData(u,v,Math.ceil(x+w)-u,Math.ceil(y+h)-v);
            let n=0;
            for(let i=1;i<data.length;i+=4)if(data[i]<226)n++;
            if(n)hits.push({frame:f,id,pixels:n});
          }
        }
        return {width:stage.canvas.width,height:stage.canvas.height,counts,hits};
      });
      assert.deepEqual(errors,[]);
      console.log(variant,result.width,result.height,result.counts,result.hits.slice(0,5));
      assert.equal(result.counts.brush,170);
      assert(result.counts.stamp>=79&&result.counts.latin>=68);
      assert.deepEqual(result.hits,[]);
      await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

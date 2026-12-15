// node candles-gallery.cjs TOOLS GALLERY/index.html RENDER_PREFIX
// RENDER_PREFIX followed by zh-wide, zh-tall, en-wide or en-tall must name a studio.py render.
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const {execFileSync}=require("node:child_process");
const [tools,index,prefix]=process.argv.slice(2);
const puppeteer=require(path.resolve(tools,"node_modules/puppeteer-core"));
const url=filename=>pathToFileURL(path.resolve(filename)).href;
const errors=[], stats=[];
async function inspect({tall,en,gallery}) {
  const cols=tall?90:160,rows=tall?160:90;
  let player;
  if (gallery) {
    const item=MD_LIBRARY.catalog.components.find(c=>c.id==="chart.candles");
    player=MDPlayer.scene(document.createElement("canvas"),
      {...item,title:en?item.english:item.title},tall,1080);
    try {
      player.stage.use("chart.candles",{values:[],current:[0],domain:[-1,1],p:1,
        x:0,y:0,w:20,h:20,up:"no-such-color"});
      throw Error("Malformed CSS color was accepted");
    } catch (e) {
      if (!e.message.includes("valid candle colors")) throw e;
    }
  } else {
    await motion.ready;
    player={draw:motion.seek,stage:motion.stage};
  }
  const {stage,draw}=player;
  const hashes=[],gray=[];
  for (let i=0;i<90;i++) {
    const f=gallery?i:89-i; // seek the render backwards to rule out retained state
    await draw(f);
    if (!stage.boxes.some(b=>b.id==="sim"&&b.text===(en?"SIMULATION":"教学模拟")))
      throw Error("Missing simulation marker");
    const pixels=stage.c.getImageData(0,0,stage.w,stage.h).data;
    hashes[f]=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",pixels)))
      .map(v=>v.toString(16).padStart(2,"0")).join("");
    if (gallery) {
      // Box-average exactly 12 x 12 pixels in the same Rec. 709 luma used by this HD export.
      const light=new Uint8Array(cols*rows);
      for(let y=0;y<rows;y++)for(let x=0;x<cols;x++) {
        let sum=0;
        for(let row=0;row<12;row++){
          let j=4*((12*y+row)*stage.w+12*x);
          for(let col=0;col<12;col++,j+=4)
            sum+=.2126*pixels[j]+.7152*pixels[j+1]+.0722*pixels[j+2];
        }
        light[y*cols+x]=Math.round(sum/144);
      }
      gray[f]=btoa(String.fromCharCode(...light));
    }
  }
  return {hashes,gray};
}
(async()=>{
  const browser=await puppeteer.launch({executablePath:process.env.HYPERFRAMES_BROWSER_PATH,headless:true,
    args:["--mute-audio","--disable-background-networking","--disable-sync","--disable-component-update",
      "--host-resolver-rules=MAP * ~NOTFOUND"]});
  try {
    const page=await browser.newPage();
    page.on("pageerror",error=>errors.push(String(error)));
    await page.setRequestInterception(true);
    page.on("request",r=>/^(file|data|blob):/.test(r.url())?r.continue():r.abort());
    for (const en of [false,true]) for (const tall of [false,true]) {
      const name=(en?"en":"zh")+(tall?"-tall":"-wide"),base=prefix+name;
      const report=JSON.parse(fs.readFileSync(path.join(base,"review/report.json"),"utf8"));
      assert.equal(report.technical_pass,true);
      assert.equal(report.frames,90);
      assert.deepEqual([report.width,report.height],tall?[1080,1920]:[1920,1080]);
      await page.goto(url(index)+"#library/chart.candles");
      await page.waitForSelector("dialog[open] .position");
      const controls=await page.evaluate(({en,tall})=>{
        if(en)document.querySelector("#language").click();
        document.querySelector('dialog [data-tall="'+tall+'"]').click();
        const slider=document.querySelector("dialog .position");
        slider.value="46";slider.dispatchEvent(new Event("input"));
        document.querySelector("dialog .back").click();
        const n=Number(slider.value);
        document.querySelector("dialog .next").click();
        const c=document.querySelector(".viewer canvas");
        return [n,Number(slider.value),c.width<c.height,document.documentElement.lang];
      },{en,tall});
      assert.deepEqual(controls,[45,46,tall,en?"en":"zh-Hans"]);
      const a=await page.evaluate(inspect,{en,tall,gallery:true});
      await page.goto(url(path.join(base,"composition/preview.html")));
      const b=await page.evaluate(inspect,{en,tall,gallery:false});
      assert.deepEqual(a.hashes,b.hashes);
      // Bounding codec error separately from the exact comparison of source pixels.
      const decoded=execFileSync("ffmpeg",["-v","error","-i",path.join(base,"master.mp4"),
        "-vf","scale="+(tall?"90:160":"160:90")+":flags=area","-pix_fmt","gray","-f","rawvideo","-"],
        {maxBuffer:2e6});
      assert.equal(decoded.length,90*14400);
      const errors=a.gray.map((x,i)=>{
        const ref=Buffer.from(x,"base64");
        let err=0;
        for(let k=0;k<ref.length;k++) err+=Math.abs(ref[k]-decoded[14400*i+k]);
        return err/ref.length;
      });
      assert.ok(Math.max(...errors)<5,"High decoded luma error");
      stats.push({name,sameFullResolutionHashes:90,mp4Frames:90,
        maxFrameMeanAbsoluteLumaError:Math.max(...errors),warnings:report.warnings.length});
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify(stats,null,2));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

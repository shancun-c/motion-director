/* Exercise a short Studio preview as a recipient would after unpacking. */
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const [tools,...proofs]=process.argv.slice(2);
const executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
if(!executablePath || !tools || !proofs.length)throw Error("Specify TOOLS PREVIEW_DIR [...] and HYPERFRAMES_BROWSER_PATH");
const pup=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");

async function check(browser,folder){
  const page=await browser.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  page.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url());});
  const url=pathToFileURL(path.resolve(folder,"preview.html")).href;
  await page.goto(url);
  await page.waitForFunction(()=>window.motion?.stage.frame===0);
  const {count,fps,scored}=await page.evaluate(()=>{
    const audio=document.querySelector("audio");
    window.finished=0;
    audio?.addEventListener("ended",()=>finished++);
    return {count:motion.stage.frames,fps:motion.stage.fps,scored:!!audio};
  });
  const snapshots=new Map();
  for(const frame of [Math.floor(count/2),count-1,0,Math.floor(count/2),0,count-1]){
    await page.evaluate(n=>location.hash="frame="+n,frame);
    await page.waitForFunction(n=>motion.stage.frame===n,{},frame);
    const image=await page.evaluate(()=>motion.stage.canvas.toDataURL());
    if(snapshots.has(frame))assert.ok(snapshots.get(frame)===image,"Preview changed on reverse seek");
    else snapshots.set(frame,image);
  }
  const finish=async(times)=>{
    await page.waitForFunction(n=>motion.stage.frame===n && document.querySelector("button").textContent==="Play",
      {timeout:7000+1000*count/fps},count-1);
    const state=await page.evaluate(()=>{
      const a=document.querySelector("audio");
      return {ended:a?.ended??true,paused:a?.paused??true,finished,error:a?.error?.code??null};
    });
    assert.deepEqual(state,{ended:true,paused:true,finished:scored?times:0,error:null});
  };
  // Replay from the end and check the terminal audio event, not just the displayed position.
  await page.click("button");
  await page.waitForFunction(()=>motion.stage.frame>0 && motion.stage.frame<motion.stage.frames-1);
  await finish(1);
  // A prior play() promise can reject after rapid play/pause/scrub/play input.
  await page.evaluate(()=>{
    const b=document.querySelector("button"), r=document.querySelector("input");
    b.click();
    r.value=motion.stage.frames-6;
    r.dispatchEvent(new Event("input"));
    b.click();
  });
  await finish(2);
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(n=>motion.stage.frame===n,{},count-2);
  assert.deepEqual(errors,[]);
  console.log({count,scored,seeks:6,completed:2});
  await page.close();
}

(async()=>{
  const browser=await pup.launch({headless:true,executablePath});
  try{for(const proof of proofs)await check(browser,proof);}
  finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

/* Sequential local playback. A browser counter cannot judge the edit or the sound. */
"use strict";
const fs = require("node:fs");
const os = require("node:os");
const closeBrowser = require("./close-browser.cjs");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {createRequire} = require("node:module");
const {createHash} = require("node:crypto");
const {execFileSync} = require("node:child_process");

function options(args) {
  const result = {movies:[]};
  for(let i=0;i<args.length;i++) {
    if(args[i]==="--out") result.output=args[++i];
    else if(args[i]==="--tools") result.tools=args[++i];
    else if(args[i]?.startsWith("-")) throw Error("Unknown option "+args[i]);
    else result.movies.push(path.resolve(args[i]));
  }
  if(!result.tools || !result.output || !result.movies.length)
    throw Error("Usage: node playback.cjs --tools WORKSPACE --out NEW.json VIDEO.mp4 [...]");
  if(fs.existsSync(result.output)) throw Error("Use a fresh result path");
  for(const file of result.movies) {
    if(!/\.(mp4|webm|m4v)$/i.test(file) || !fs.statSync(file).isFile())
      throw Error("Expected a local MP4, M4V or WebM file");
  }
  return result;
}

async function inspect(movie) {
  const video = JSON.parse(execFileSync("ffprobe",["-v","error","-protocol_whitelist","file",
    "-select_streams","v:0","-show_entries","stream=width,height,nb_frames,avg_frame_rate,duration",
    "-of","json",movie],{encoding:"utf8"})).streams[0];
  if(!video) throw Error("Missing video stream");
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(movie)) hash.update(chunk);
  const [n,d] = video.avg_frame_rate.split("/").map(Number);
  return {file:path.basename(movie),sha256:hash.digest("hex"),width:video.width,height:video.height,
          frames:Number(video.nb_frames)||null,fps:n/d||null,seconds:Number(video.duration)||null};
}

// This code runs inside a fresh page for each file.
async function screen({url,info}) {
  const v=document.createElement("video");
  v.muted=true;
  v.playsInline=true;
  v.preload="auto";
  v.style.cssText="display:block;width:100vw;height:100vh;object-fit:contain";
  document.body.append(v);
  const began=performance.now();
  let first=null, last=null, callbacks=0, waits=0, started=null;
  const timing=typeof v.requestVideoFrameCallback==="function";
  const watch = (_,data) => {
    if(!callbacks) first=data.mediaTime;
    last=data.mediaTime;
    callbacks++;
    if(!v.ended) v.requestVideoFrameCallback(watch);
  };
  if(timing) v.requestVideoFrameCallback(watch);
  await new Promise((resolve,reject) => {
    let watchdog;
    const renew=()=>{
      clearTimeout(watchdog);
      watchdog=setTimeout(()=>reject(Error("No playback progress for 20 s")),20000);
    };
    v.addEventListener("timeupdate",renew);
    v.addEventListener("waiting",()=>{if(started!==null) waits++;});
    v.addEventListener("playing",()=>{started??=performance.now();});
    v.addEventListener("error",()=>{
      clearTimeout(watchdog);
      reject(Error("Could not play local media, code "+v.error?.code));
    },{once:true});
    v.addEventListener("ended",()=>{
      clearTimeout(watchdog);
      v.removeEventListener("timeupdate",renew);
      resolve();
    },{once:true});
    renew();
    v.src=url;
    v.play().catch(reject);
  });
  const elapsed=(performance.now()-started)/1000;
  const {totalVideoFrames:total,droppedVideoFrames:dropped}=v.getVideoPlaybackQuality();
  const flags=[];
  if(!v.ended || v.playbackRate!==1 || !total || started===null) flags.push("incomplete");
  if(v.videoWidth!==info.width || v.videoHeight!==info.height) flags.push("display_size");
  if(info.frames && info.frames!==total) flags.push("frame_count");
  if(info.seconds && Math.abs(v.duration-info.seconds)>Math.max(.1,1/(info.fps||30))) flags.push("duration");
  if(dropped) flags.push("drops");
  if(waits) flags.push("buffering");
  return {ended:v.ended, rate:v.playbackRate, muted:v.muted, duration:v.duration,
          width:v.videoWidth, height:v.videoHeight, load_ms:Math.round(started-began),
          elapsed_seconds:+elapsed.toFixed(3),total,dropped,waits,flags,
          callbacks:timing?{count:callbacks,first_seconds:first,last_seconds:last}:null};
}

async function play(args) {
  const {tools,output,movies}=options(args);
  const executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
  if(!executablePath) throw Error("Set HYPERFRAMES_BROWSER_PATH to your Chrome executable");
  const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"motion-screen-"));
  const html=path.join(tmp,"local.html");
  const result={mode:"browser-playback",browser:null,views:[]};
  let browser;
  try {
    fs.writeFileSync(html,"<!doctype html><meta charset=utf-8><title>Local playback</title><body style='margin:0;background:black'>");
    browser=await puppeteer.launch({executablePath,headless:true,protocolTimeout:600000});
    result.browser=await browser.version();
    for(const movie of movies) {
      const before=fs.statSync(movie);
      const info=await inspect(movie);
      const url=pathToFileURL(movie).href, entry=pathToFileURL(html).href;
      const page=await browser.newPage();
      try {
        await page.setViewport(info.width<info.height?{width:390,height:844}:{width:1280,height:720});
        await page.setRequestInterception(true);
        page.on("request",r=>[entry,url].includes(r.url())?r.continue():r.abort());
        await page.goto(entry);
        const view=await page.evaluate(screen,{url,info});
        const after=fs.statSync(movie);
        if(before.size!==after.size || before.mtimeMs!==after.mtimeMs || before.ino!==after.ino)
          throw Error("Movie changed during playback");
        result.views.push({source:info,viewport:page.viewport(),playback:view});
        console.log(info.file,info.sha256.slice(0,10),view.total,"frames,",view.dropped,"dropped,",
                    view.elapsed_seconds+" s",view.flags.join(","));
      } finally { await page.close(); }
    }
    fs.writeFileSync(output,JSON.stringify(result,null,2)+"\n",{flag:"wx"});
    if(result.views.some(v=>v.playback.flags.length)) process.exitCode=1;
  } finally {
    fs.rmSync(tmp,{recursive:true,force:true});
    if(browser) await closeBrowser(browser);
  }
}

if(require.main===module) play(process.argv.slice(2)).catch(error=>{
  console.error("Playback check failed: "+error.message);
  process.exitCode=2;
});
module.exports={options,inspect,play};

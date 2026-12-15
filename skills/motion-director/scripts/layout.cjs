/* Probe trusted local builds in a new Chrome profile. No playback timer is used. */
const fs = require("node:fs");
const installInkProbe = require("./ink.cjs");
const closeBrowser = require("./close-browser.cjs");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {createRequire} = require("node:module");

async function inspect(entry, destination, tools, executablePath, selections) {
  if (!entry || !destination || !tools || !executablePath)
    throw Error("Usage: node layout.cjs COMPOSITION_HTML OUTPUT_JSON WORKSPACE CHROME_EXECUTABLE");
  const project = createRequire(path.resolve(tools, "package.json"));
  const puppeteer = project("puppeteer-core");
  const browser = await puppeteer.launch({headless:true, executablePath});
  try {
    const errors = [];
    const page = await browser.newPage();
    page.on("pageerror", e => errors.push(e.message));
    await page.setRequestInterception(true);
    page.on("request", request => {
      if (/^(file:|data:|blob:)/.test(request.url())) return request.continue();
      errors.push("Blocked an external dependency while probing local frames");
      return request.abort();
    });
    await page.goto(pathToFileURL(path.resolve(entry)).href, {waitUntil:"load"});
    if (errors.length) throw Error(errors.join("\n"));
    await page.evaluate(installInkProbe);
    // Read the prepared track from disk, independently of the rows painted
    // by the browser. Sidecar-only edits have no cues.js in the page.
    const track=await page.evaluate(()=>!!window.MD_PLAN?.captions)
      ? {caption_track:JSON.parse(fs.readFileSync(path.join(path.dirname(entry),"captions.json"),"utf8"))}
      : {};
    if (selections) {
      const frames = [];
      const indices = JSON.parse(fs.readFileSync(selections,"utf8"));
      const size = await page.evaluate(async ()=>{
        await document.fonts.ready;
        await motion.ready;
        const {width,height}=motion.stage.canvas;
        return {width,height};
      });
      for(const index of indices){
        if(!Number.isSafeInteger(index) || index<0) throw Error("Invalid proof frame");
        const result=await page.evaluate(async n=>{
          const audit=window.measureInk(await motion.seek(n));
          return {audit,png:motion.stage.canvas.toDataURL("image/png").split(",")[1]};
        },index);
        frames.push(result.audit);
        const output=path.join(path.dirname(destination),"frame-"+index+".png");
        fs.writeFileSync(output, Buffer.from(result.png,"base64"), {flag:"wx"});
      }
      if(errors.length) throw Error(errors.join("\n"));
      fs.writeFileSync(destination,JSON.stringify({...size,...track,frames})+"\n",{flag:"wx"});
      console.log(frames.length+" source frames captured at "+size.width+" × "+size.height);
      return;
    }
    const info = await page.evaluate(async () => {
      await document.fonts.ready;
      await motion.ready;
      const {stage, seek} = motion;
      const timeline = window.__timelines?.film;
      const {width,height} = stage.canvas;
      // Ensure the authoring API and the actual suppressed-event timeline resolve to the same pixels.
      const checkpoints = new Set([stage.frames-1, 0, Math.floor(stage.frames*.4)]);
      let start = 0;
      for (const shot of stage.plan.shots) {
        checkpoints.add(start + Math.floor(shot.frames/2));
        start += shot.frames;
      }
      for (const f of checkpoints) {
        await seek(f);
        const expected = stage.canvas.toDataURL();
        if (timeline) {
          timeline.seek((f === 0 ? stage.frames : 0)/stage.fps,true);
          timeline.seek(f/stage.fps,true);
          await motion.idle();
        } else {
          await seek(f === 0 ? stage.frames-1 : 0);
          await seek(f);
        }
        if (f !== stage.frame || stage.canvas.toDataURL() !== expected)
          throw Error("Frame differs after seek at " + f);
      }
      const target = width >= height ? [32,18] : [18,32];
      const grid = [Math.min(width,target[0]),Math.min(height,target[1])];
      const samples = new Set(checkpoints);
      start = 0;
      for (const shot of stage.plan.shots) {
        for (let i=0; i<shot.frames; i+=Math.max(1,Math.floor(stage.fps/2))) samples.add(start+i);
        for (let i=0; i<Math.min(4,shot.frames); i++) {
          samples.add(start+i);
          samples.add(start+shot.frames-i-1);
        }
        start+=shot.frames;
      }
      for (const cue of stage.plan.qc?.cues || []) samples.add(cue.frame);
      const strokes = stage.plan.qc?.strokes;
      const probes = new Set(samples);
      if (strokes === true) {
        for (const {start,end} of stage.plan.qc.reads) {
          probes.add(start);
          probes.add(Math.floor((start+end)/2));
          probes.add(end-1);
        }
      }
      // Avoid the nearest-neighbour artifacts of a single large drawImage downscale.
      window.sourceFrame = async frame => {
        const capture=strokes==="all" || (strokes===true && probes.has(frame));
        const audit=window.measureInk(await seek(frame),capture);
        if (!samples.has(frame)) return audit;
        const pixels=stage.c.getImageData(0,0,width,height).data;
        const [w,h]=grid;
        const data=new Uint8Array(w*h*3);
        let pos=0;
        for (let row=0;row<h;row++) {
          const top=Math.round(row*height/h), bottom=Math.round((row+1)*height/h);
          for (let col=0;col<w;col++) {
            const left=Math.round(col*width/w), right=Math.round((col+1)*width/w);
            const area=(right-left)*(bottom-top);
            let r=0,g=0,b=0;
            for (let y=top;y<bottom;y++) {
              for (let j=(y*width+left)*4; j<(y*width+right)*4; j+=4) {
                r+=pixels[j]; g+=pixels[j+1]; b+=pixels[j+2];
              }
            }
            data[pos++]=Math.round(r/area);
            data[pos++]=Math.round(g/area);
            data[pos++]=Math.round(b/area);
          }
        }
        audit.rgb=btoa(String.fromCharCode(...data));
        return audit;
      };
      return {width,height,frames:stage.frames,seek_checks:[...checkpoints],grid};
    });
    const frames=[];
    for (let first=0; first<info.frames; first+=30) {
      const group=await page.evaluate(async ({first,last}) => {
        const result=[];
        for (let frame=first;frame<last;frame++) result.push(await window.sourceFrame(frame));
        return result;
      }, {first,last:Math.min(first+30,info.frames)});
      frames.push(...group);
    }
    if (errors.length) throw Error(errors.join("\n"));
    fs.writeFileSync(destination, JSON.stringify({...info,...track,frames})+"\n", {flag:"wx"});
    console.log(frames.length+" layout frames, "+info.seek_checks.length+" pixel comparisons");
  } finally {
    await closeBrowser(browser);
  }
}

inspect(...process.argv.slice(2)).catch(e => {
  console.error("Layout probe failed: "+e.message);
  process.exitCode=2;
});

/* Real, muted playback from a local path containing Chinese and a space. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {execFileSync,spawnSync} = require("node:child_process");
const {createHash} = require("node:crypto");
const script = path.resolve(__dirname,"../skills/motion-director/scripts/playback.cjs");
const root = fs.mkdtempSync(path.join(os.tmpdir(),"映像 01-"));
const tools=process.argv[2];
if(!tools || !process.env.HYPERFRAMES_BROWSER_PATH) throw Error("Pass a tools folder and set HYPERFRAMES_BROWSER_PATH");

function invoke(...args) {
  const proc=spawnSync(process.execPath,[script,"--tools",tools,...args],{encoding:"utf8",timeout:45000});
  if(proc.error) throw proc.error;
  return proc;
}

try {
  const movie=path.join(root,"输入 #1.mp4"), bad=path.join(root,"bad.mp4");
  const output=path.join(root,"observed.json");
  fs.writeFileSync(bad,"invalid media");
  assert.equal(invoke("--out",output).status,2);
  assert.equal(invoke("--out",output,"--unknown",bad).status,2);
  assert.equal(invoke("--out",output,bad).status,2);
  assert(!fs.existsSync(output));
  execFileSync("ffmpeg",["-v","error","-nostdin","-f","lavfi","-i","testsrc2=size=180x320:rate=12:duration=1.5",
                         "-c:v","libx264","-pix_fmt","yuv420p",movie]);
  const run=invoke("--out",output,movie);
  assert([0,1].includes(run.status),run.stderr);
  const data=fs.readFileSync(output,"utf8");
  assert(!data.includes(root));
  const {views}=JSON.parse(data);
  assert.equal(views.length,1);
  const {source,viewport,playback:p}=views[0];
  assert.equal(source.sha256,createHash("sha256").update(fs.readFileSync(movie)).digest("hex"));
  assert.equal(source.frames,18);
  assert.equal(source.fps,12);
  assert.equal(viewport.width,390);
  assert(p.muted && p.ended && p.rate===1);
  assert.equal(p.total,18);
  assert(Math.abs(p.duration-1.5)<.01);
  assert.equal(run.status,p.flags.length?1:0);
  assert.equal(p.flags.includes("drops"),p.dropped>0);
  assert.equal(invoke("--out",output,movie).status,2);
  assert.equal(fs.readFileSync(output,"utf8"),data);
  console.log("Playback and input checks completed",p);
} finally {
  fs.rmSync(root,{recursive:true,force:true});
}

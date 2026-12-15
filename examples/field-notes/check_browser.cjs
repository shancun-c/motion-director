/* Local, optional end-to-end check. The arguments are a delivery directory
   containing master.mp4, preview/ and review/, and a NEW output directory. */
'use strict';
const path=require('node:path');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {pathToFileURL,fileURLToPath}=require('node:url');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const puppeteer=require(path.resolve(process.env.TOOLS,'node_modules/puppeteer-core'));
const root=path.resolve(process.argv[2]);
const out=path.resolve(process.argv[3]);
fs.mkdirSync(out);
const local=p=>pathToFileURL(path.join(root,p)).href;
const digest=file=>createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
const state={master_sha256:digest('master.mp4'),errors:[],blockedRequests:0,viewports:[]};
async function observe(page) {
  page.on('pageerror',e=>state.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')state.errors.push(m.text())});
  await page.setRequestInterception(true);
  page.on('request',r=>{
    const u=new URL(r.url());
    if(['blob:','data:'].includes(u.protocol) ||
      (u.protocol==='file:' && fileURLToPath(u).startsWith(root+path.sep)))return r.continue();
    state.blockedRequests++;
    return r.abort();
  });
}
async function settled(page,frame) {
  await page.waitForFunction(f=>window.motion?.stage?.frame===f&&
    document.querySelector('output').value.endsWith('·   '+f+' / 479'),{},frame);
}
async function drag(page,start,end) {
  const bar=await page.$eval('input',el=>{
    const b=el.getBoundingClientRect();
    return {x:b.x,y:b.y+b.height/2,width:b.width};
  });
  const at=t=>bar.x+8+(bar.width-16)*t;
  await page.mouse.move(at(start),bar.y);
  await page.mouse.down();
  await page.mouse.move(at(end),bar.y,{steps:13});
  await page.mouse.up();
  const frame=await page.$eval('input',el=>Number(el.value));
  await settled(page,frame);
  assert.ok(Math.abs(end*479-frame)<9);
  return frame;
}
async function screenTests(page) {
  await page.goto(local('preview/preview.html')+'#frame=132');
  await settled(page,132);
  for(const [width,height] of [[1366,860],[390,844]]){
    await page.setViewport({width,height,deviceScaleFactor:1});
    const fit=await page.evaluate(()=>{
      const r=document.querySelector('#frame').getBoundingClientRect();
      const b=document.querySelector('nav').getBoundingClientRect();
      return {width:r.width,height:r.height,right:Math.max(r.right,b.right),
        lowerEdge:b.bottom,clearance:b.top-r.bottom,overflow:document.documentElement.scrollWidth-innerWidth};
    });
    assert.ok(fit.clearance>=-.5&&fit.overflow<=0&&fit.lowerEdge<=height+.5&&fit.right<=width+.5);
    await page.screenshot({path:path.join(out,'preview-'+width+'.png')});
    const forward=await drag(page,132/479,.90);
    const backward=await drag(page,.90,.267);
    await page.keyboard.press('ArrowRight');
    await settled(page,backward+1);
    await page.keyboard.press('ArrowLeft');
    await settled(page,backward);
    await page.evaluate(()=>{location.hash='frame=132';window.dispatchEvent(new HashChangeEvent('hashchange'))});
    await settled(page,132);
    state.viewports.push({width,height,fit,forward,backward,right:backward+1,left:backward});
  }
  state.project=await page.evaluate(()=>{
    const a=document.createElement('canvas');
    a.width=1920;a.height=1080;
    const s=new MD.Stage(a,MD_PLAN);
    s.assets=motion.stage.assets;
    return ['landscape','portrait'].map((id,i)=>{
      const b=i?{x:1296,y:0,w:624,h:882,focus:[.5,.55]}:{x:0,y:0,w:1288,h:882};
      const r=s.image(id,b);
      const [,x,y]=FIELD_TRACKS[id][60];
      const p=r.project(x,y,16),inverse=r.unproject(p.x,p.y,16);
      const origin=r.project(0,0);
      const nearEdge=r.unproject(b.x+4,b.y+4,8);
      const rounded=s.image(id,{...b,radius:72}).unproject(b.x+3,b.y+3);
      const contained=s.image(id,{...b,fit:'contain'}).unproject(b.x+3,b.y+3);
      return {id,p,inverseError:Math.hypot(inverse.u-x,inverse.v-y),
        visible:inverse.visible,clippedOrigin:!origin.visible,protectedEdge:!nearEdge.visible,
        roundedCorner:!rounded.visible,containMatte:!contained.visible,
        inactiveReturnsNull:s.image('cover')===null,legacyKeys:Object.keys(r)};
    });
  });
  for(const r of state.project){
    assert.ok(r.inverseError<1e-10&&r.visible&&r.p.visible&&r.clippedOrigin&&r.protectedEdge);
    assert.ok(r.roundedCorner&&r.containMatte&&r.inactiveReturnsNull);
    assert.deepEqual(r.legacyKeys,['x','y','w','h']);
  }
}
async function livePreview(page) {
  await page.setViewport({width:1366,height:860,deviceScaleFactor:1});
  await page.evaluate(()=>{location.hash='frame=0'});
  await settled(page,0);
  await page.evaluate(()=>{
    const audio=document.querySelector('audio');
    const seen=window.seen=[0];
    const events=window.playbackEvents=[];
    for(const type of ['playing','pause','ended','waiting','error']){
      audio.addEventListener(type,()=>events.push({type,at:audio.currentTime}));
    }
    // The monitor may pause at the exact duration before Chrome raises the
    // ended event. Check the clock, final frame and control state independently.
    window.previewFinished=()=>motion.stage.frame===479&&audio.paused&&!audio.seeking&&
      !audio.error&&Math.abs(audio.duration-audio.currentTime)<=1/48000&&
      document.querySelector('button').textContent==='Play';
    const observeFrame=()=>{
      if(motion.stage.frame!==seen.at(-1))seen.push(motion.stage.frame);
      if(!previewFinished())requestAnimationFrame(observeFrame);
    };
    requestAnimationFrame(observeFrame);
  });
  await page.click('button');
  try{
    await page.waitForFunction(()=>previewFinished()&&seen.at(-1)===479,{timeout:35000});
  }finally{
    state.preview=await page.evaluate(()=>{
      const audio=document.querySelector('audio');
      const absent=Array.from({length:480},(_,i)=>i).filter(i=>!seen.includes(i));
      return {start:seen[0],end:seen.at(-1),distinct:new Set(seen).size,absent,
        audioSeconds:audio.duration,audioTime:audio.currentTime,paused:audio.paused,
        endedFlag:audio.ended,events:playbackEvents,rate:audio.playbackRate};
    });
  }
  assert.ok(state.preview.events.some(e=>e.type==='playing'));
  assert.equal(state.preview.audioSeconds,16);
  assert.equal(state.preview.rate,1);
  assert.equal(state.preview.end,479);
}
async function deterministic(page) {
  const all=await page.evaluate(async()=>{
    const hashes=[],different=[],wrongTrack=[],grids=[];
    // Record a 64 x 36 grid of RGB block means at native 1920 x 1080.
    function blocks(bytes){
      const values=new Uint8Array(64*36*3);
      let i=0;
      for(let y=0;y<1080;y+=30)for(let x=0;x<1920;x+=30){
        let red=0,green=0,blue=0;
        for(let row=y;row<y+30;row++){
          const begin=(row*1920+x)*4;
          for(let j=begin;j<begin+120;j+=4){
            red+=bytes[j];green+=bytes[j+1];blue+=bytes[j+2];
          }
        }
        values[i++]=Math.round(red/900);
        values[i++]=Math.round(green/900);
        values[i++]=Math.round(blue/900);
      }
      return btoa(String.fromCharCode(...values));
    }
    for(let pass=0;pass<2;pass++)for(let n=0;n<480;n++){
      const f=pass?479-n:n;
      await motion.seek(f);
      const s=motion.stage;
      const ids=[...s.assets.entries()].filter(([,v])=>!!v).map(([k])=>k);
      const expected=MD_PLAN.assets.filter(a=>f>=a.start&&f<a.start+a.frames).map(a=>a.id);
      if(s.frame!==f||String(ids)!==String(expected))wrongTrack.push([f,ids,expected]);
      const bytes=s.c.getImageData(0,0,s.canvas.width,s.canvas.height).data;
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
      if(!pass){hashes.push(hash);grids.push(blocks(bytes));}
      else if(hash!==hashes[f])different.push(f);
    }
    return {hashes,different,wrongTrack,grids};
  });
  state.reseek={forward:all.hashes.length,reverse:480,unique:new Set(all.hashes).size,
    different:all.different,wrongTrack:all.wrongTrack};
  fs.writeFileSync(path.join(out,'canvas-sha256.json'),JSON.stringify(all.hashes,null,2)+'\n');
  assert.equal(all.different.length+all.wrongTrack.length,0);
  const decoded=execFileSync('ffmpeg',['-nostdin','-v','error','-protocol_whitelist','file','-f','mov',
    '-i',path.join(root,'master.mp4'),'-an','-vf','format=rgb24,scale=64:36:flags=area',
    '-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{maxBuffer:10000000});
  const bytes=64*36*3;
  assert.equal(decoded.length,bytes*480);
  const frames=all.grids.map((grid,frame)=>{
    const ref=Buffer.from(grid,'base64');
    let sum=0;
    for(let i=0;i<bytes;i++)sum+=Math.abs(ref[i]-decoded[frame*bytes+i]);
    return {frame,mae:Number((sum/bytes).toFixed(4))};
  });
  state.sourceComparison={grid:[64,36],frames:frames.length,worst:frames.reduce((a,b)=>a.mae>b.mae?a:b),
    mean:Number((frames.reduce((a,b)=>a+b.mae,0)/frames.length).toFixed(4))};
  fs.writeFileSync(path.join(out,'encoded-frames.json'),JSON.stringify(frames,null,2)+'\n');
  assert.ok(state.sourceComparison.worst.mae<4);
}
async function master(page) {
  await page.goto(local('review/index.html'));
  const input=await page.$('#file');
  await input.uploadFile(path.join(root,'master.mp4'));
  await page.waitForFunction(()=>document.querySelector('#hint').textContent.includes('SHA-256 verified'));
  await page.waitForFunction(()=>document.querySelector('#movie').readyState>=3);
  await page.screenshot({path:path.join(out,'review.png')});
  state.review=await page.evaluate(async()=>{
    const v=document.querySelector('#movie');
    v.muted=true;
    if(v.currentTime!==0)v.currentTime=0;
    const waits=[];
    v.addEventListener('waiting',()=>waits.push({seconds:v.currentTime,seeking:v.seeking,ready:v.readyState}));
    const end=new Promise((resolve,reject)=>{
      v.addEventListener('ended',resolve,{once:true});
      setTimeout(()=>reject(Error('Playback did not finish')),35000);
    });
    await v.play();
    await end;
    const q=v.getVideoPlaybackQuality();
    return {verified:document.querySelector('#hint').textContent.includes('SHA-256 verified'),
      seconds:v.duration,end:v.currentTime,width:v.videoWidth,height:v.videoHeight,rate:v.playbackRate,
      frames:q.totalVideoFrames,dropped:q.droppedVideoFrames,waits};
  });
  assert.ok(state.review.verified&&state.review.seconds===16&&state.review.end===16);
}
(async()=>{
  const browser=await puppeteer.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH,
    protocolTimeout:240000,args:['--mute-audio','--disable-background-networking','--disable-sync',
      '--disable-component-update','--disable-breakpad','--host-resolver-rules=MAP * ~NOTFOUND']});
  try{
    state.browser=await browser.version();
    const page=await browser.newPage();
    await observe(page);
    await screenTests(page);console.log('Viewport and projection checks completed.');
    await livePreview(page);console.log('Preview playback',state.preview);
    await deterministic(page);console.log('Canvas hashes',state.reseek);
    await master(page);console.log('Master playback',state.review);
    assert.equal(state.errors.length+state.blockedRequests,0);
    state.pass=true;
  }finally{
    await browser.close();
    fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(state,null,2)+'\n');
  }
})().catch(e=>{console.error(e);process.exitCode=1});

/* Real browser controls for the text-visibility pass. No images or fonts leave this page. */
const assert = require("node:assert/strict");
const path = require("node:path");
const {createRequire} = require("node:module");
const installInkProbe = require("../skills/motion-director/scripts/ink.cjs");

async function run(tools) {
  const puppeteer = createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
  const browser = await puppeteer.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH});
  try {
    const page = await browser.newPage();
    await page.setContent('<canvas width="860" height="540"></canvas>');
    for (const name of ["core","styles","type","effects","captions"]) {
      await page.addScriptTag({path:path.resolve(__dirname,
        "../skills/motion-director/assets/studio/"+name+".js")});
    }
    await page.evaluate(() => {
      const reads = ["title","occluder","number","md-caption-caption-1"]
        .map(id=>({id,start:1,end:14}));
      const stage = new MD.Stage(document.querySelector("canvas"),
        {fps:30,shots:[{frames:15,id:"shot"}],style:"alloy",qc:{reads}});
      const paint = s => {
        s.fill("#ffffff");
        const f=s.frame;
        const opts={size:136,weight:700,id:"title",align:"center",
                    color:f===2?"#aaa":f===3?"#fff":"#111"};
        const word="Motion 文字";
        const draw = t=>t.text(word,s.w/2,510,opts);
        if (f===5) {
          s.scope(c=>{
            c.beginPath();
            c.rect(s.w/2,0,s.w/2,s.h);
            c.clip();
            draw(s);
          });
        } else if (f===6) {
          s.scope(c=>{
            c.translate(s.w/2,510);
            c.rotate(.3);
            c.scale(.83,1.16);
            c.translate(-s.w/2,-510);
            draw(s);
          });
        } else if (f===7) {
          s.use("type.reel",{...opts,id:"number",x:s.w/2,y:510,from:1234,to:1678,p:1});
        } else if (f===8) {
          drawCaptions(s,{mode:"burn",position:"bottom",size:60,
            cues:[{id:"caption",start:0,end:14,text:word,lines:[word]}]});
        } else if (f===9) {
          s.use("fx.shutter",{samples:3,content:draw});
        } else if (f===10) {
          s.record("unsupported",{x:230,y:180,w:180,h:42,size:40},opts);
        } else if (f!==13) draw(s);
        // Paint after the call. None of the rectangles is in the geometry report.
        if (f===4) s.rect(0,0,s.w,s.h,"#464a54");
        if (f===11) s.rect(s.w/2,0,s.w/2,s.h,"#464a54");
        if (f===12) s.text(word,s.w/2,510,{...opts,id:"occluder",color:"#fff"});
      };
      window.motion = {stage,paint};
    });
    await page.evaluate(installInkProbe);
    const result = await page.evaluate(() => {
      const {stage,paint}=motion;
      const batch = [13,7,3,0,11,9,4,14,2,6,12,5,8,1,10,6,11,13];
      return batch.map(f=>{
        const audit=stage.draw(f,paint);
        const initial=stage.canvas.toDataURL();
        measureInk(audit);
        if (stage.canvas.toDataURL()!==initial || stage.frame!==f) throw Error("Probe changed source");
        return {f,boxes:audit.boxes};
      });
    });
    for(const repeated of [6,11,13]) {
      const [a,b] = result.filter(r=>r.f===repeated);
      assert.deepEqual(a,b);
    }
    const get=(f,id="title")=>result.find(r=>r.f===f).boxes.find(b=>b.id===id)?.ink;
    for(const f of [0,13,14]) assert.equal(get(f),undefined);
    for(const [f,id] of [[1],[6],[7,"number"],[8,"md-caption-caption-1"],[12,"occluder"]]) {
      const stats=get(f,id);
      assert(stats.pixels>64 && stats.weak<.03*stats.pixels,JSON.stringify([f,id,stats]));
    }
    assert.equal(get(2).weak,get(2).pixels);
    assert.equal(get(2).faint,0);
    for(const f of [3,4,12]) assert(get(f).faint>.90*get(f).pixels);
    for(const f of [5,11]) {
      const {pixels,faint}=get(f);
      assert(.3*pixels<faint && faint<.7*pixels);
    }
    for(const f of [9,10]) assert.equal(get(f).pixels,0);
    const summary = [1,2,3,4,5,6,11,12].map(f=>[f,get(f)]);
    console.log("18 source paintings unchanged. Core pixels, <1.2 and <3",JSON.stringify(summary));
  } finally {
    await browser.close();
  }
}

run(process.argv[2] || ".").catch(e=>{console.error(e); process.exitCode=1;});

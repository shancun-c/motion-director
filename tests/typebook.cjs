/* Run against a trusted gallery. Leave the machine's clipboard and installed fonts untouched. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {createRequire}=require("node:module");
const {pathToFileURL}=require("node:url");
const {execFileSync}=require("node:child_process");
const [base,tools]=process.argv.slice(2);
const executablePath=process.env.HYPERFRAMES_BROWSER_PATH,python=process.env.PYTHON||"python3";
if(!base||!tools||!executablePath)throw Error("Supply GALLERY_DIR WORKSPACE and HYPERFRAMES_BROWSER_PATH");
const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
const url=pathToFileURL(path.resolve(base,"index.html")).href;
const scripts=path.resolve(__dirname,"../skills/motion-director/scripts");

// Check role selection for all presets, a mixed heading, an unsupported character and a manual override.
async function parity(page){
  const jobs=await page.evaluate(()=>{
    const rows=[];
    const {styles,typebook}=MD_LIBRARY;
    for(const [id,look] of Object.entries(styles)){
      for(const typePair of [...Object.keys(typebook.pairs),"system",null]){
        for(const [title,subtitle] of [[look.title,look.subtitle],["海岸 01","FLOAT"],["Home","夜里"],["落日",""]]){
          rows.push({id,typePair,title,subtitle});
        }
      }
      rows.push({id,title:"月🐟",subtitle:"海岸"});
      rows.push({id,title:"宽窄",subtitle:"ON AIR",spacing:{display:0,sans:.223}});
      rows.push({id,title:"Set",subtitle:"标题",spacing:{display:-.08,sans:.3}});
      rows.push({id,title:"潮汐",subtitle:"海岸",overrides:{display:"thorn",sans:"marker"}});
    }
    return rows;
  });
  const expected=JSON.parse(execFileSync(python,["-S","-c",String.raw`
import json, sys
sys.path.insert(0,sys.argv[1])
import typebook
results=[]
for job in json.load(sys.stdin):
    plan=dict(style=job["id"],title=job["title"],subtitle=job["subtitle"])
    _,warnings=typebook.attach(plan,job.get("typePair") or "auto",spacing=job.get("spacing"),**job.get("overrides",{}))
    results.append(dict(roles={r:f['id'] for f in plan.get("fonts",[]) for r in f["roles"]},
                        lettering=plan.get("lettering"),warnings=len(warnings)))
print(json.dumps(results))
`,scripts],{input:JSON.stringify(jobs),encoding:"utf8"}));
  const actual=await page.evaluate(rows=>rows.map(item=>{
    const {roles,lettering,missing,fonts}=MDPlayer.types(item);
    return {roles,lettering:fonts.length?lettering:null,warnings:missing.length};
  }),jobs);
  assert.deepEqual(actual,expected);
  console.log("Matching browser and Studio pairings",actual.length);
}

// Two upright Han glyphs have vertical advance. Their horizontal anchors must stay put.
async function verticalSpacing(page){
  const samples=await page.evaluate(()=>{
    const canvas=document.createElement("canvas");
    return Object.entries(MD_LIBRARY.typebook.faces).filter(([,face])=>face.subset).map(([display])=>{
      const widths=[-.08,0,.30].map(tracking=>{
        const item={id:"current",kind:"looks",typePair:"current",overrides:{display},
          title:"海岸",subtitle:"HOME",spacing:{display:tracking}};
        const {draw}=MDPlayer.scene(canvas,item,true,1080);
        return draw(91).boxes;
      });
      return {display,widths};
    });
  });
  assert.equal(samples.length,8);
  for(const {display,widths} of samples){
    const [a,b,sub]=widths[1];
    for(const [i,tracking] of [-.08,0,.30].entries()){
      const [top,bottom,line]=widths[i];
      assert.deepEqual([top.text,bottom.text,line.text],["海","岸","HOME"]);
      assert.deepEqual([top.x,bottom.x],[a.x,b.x],display);
      assert.equal(line.y,sub.y,display);
      assert.ok(Math.abs(top.y+bottom.y-a.y-b.y)<.03,display);
      assert.ok(Math.abs(bottom.y-top.y-(b.y-a.y)-top.size*tracking)<.03,display);
      assert.ok(top.y+top.h<bottom.y && bottom.y+bottom.h<line.y,display);
    }
  }
  console.log("Upright title spacing verified for",samples.length,"faces at three settings");
}

// When tracking is wide, the left foot of the H used to touch the red tail at frame 103.
async function captionClearance(page){
  const checks=await page.evaluate(()=>{
    const canvas=document.createElement("canvas");
    const result=[];
    for(const subtitle of ["HOMEWARD","潮来潮去花开花落"]){
      const item={id:"current",kind:"looks",typePair:"current",title:"洄游",subtitle,
        spacing:{display:.3,sans:subtitle==="HOMEWARD" ? .201 : .3}};
      const {stage,draw}=MDPlayer.scene(canvas,item,true,1080);
      const calls=[],use=stage.use.bind(stage);
      stage.use=(id,options)=>{if(id==="shape.veiltail")calls.push(options);};
      for(let n=96;n<=110;n++){
        calls.length=0;
        const {x,y,w,h}=draw(n).boxes.find(b=>b.id==="tag");
        if(calls.length!==2)throw Error("Missing fish at frame "+n);
        stage.draw(n,s=>{
          s.fill("white");
          for(const fish of calls)use("shape.veiltail",fish);
        });
        const {data}=stage.c.getImageData(Math.floor(x)-3,Math.floor(y)-3,Math.ceil(w)+7,Math.ceil(h)+7);
        let hits=0;
        for(let i=1;i<data.length;i+=4)if(data[i]<226)hits++;
        result.push({subtitle,n,hits});
      }
    }
    return result;
  });
  assert.equal(checks.length,30);
  assert.deepEqual(checks.filter(c=>c.hits),[]);
  console.log("Two captions clear of the tail across the turn");
}

async function ui(page,tmp){
  const type=s=>page.$eval(s,n=>n.textContent);
  const value=s=>page.$eval(s,n=>n.value);
  const fill=(s,v)=>page.$eval(s,(node,text)=>{
    node.value=text;node.dispatchEvent(new Event("input",{bubbles:true}));
  },String(v));
  const frame=()=>value("#proof .position");
  const pixels=()=>page.$eval("#proof canvas",n=>n.toDataURL());
  const change=(s,v)=>page.select(s,v);
  const layout=async(width,height)=>{
    await page.setViewport({width,height,deviceScaleFactor:1});
    const [overflow,skew]=await page.evaluate(()=>{
      const c=document.querySelector("#proof canvas");
      return [document.body.scrollWidth-innerWidth,Math.abs(c.clientWidth/c.clientHeight-c.width/c.height)];
    });
    assert.equal(overflow,0,"Body width at "+width);
    assert.ok(skew<.02,"Canvas ratio at "+width);
    assert.ok(await page.evaluate(()=>{
      if(document.querySelector(".split-layer").hidden)return true;
      const [selection,reference]=[...document.querySelectorAll("#proof canvas")].map(c=>c.getBoundingClientRect());
      return ["left","top","width","height"].every(k=>Math.abs(selection[k]-reference[k])<.1);
    }),"Split view alignment at "+width);
  };
  await page.waitForSelector("#words-display");
  const count=await page.evaluate(()=>Array.from(document.fonts).filter(f=>f.status==="loaded").length);
  assert.equal(count,15);
  for(const s of [[1440,900],[810,866],[390,844],[320,680]])await layout(...s);
  assert.equal(await frame(),"86");
  assert.equal(await value("#words-display"),"洄游");
  const original=await pixels();
  await page.click("#compare-type");
  assert.equal(await frame(),"86");
  const system=await pixels();
  assert.notEqual(system,original);
  await page.click("#compare-type");
  assert.equal(await pixels(),original);
  await page.click("#split-type");
  const reference=()=>page.$eval(".split-layer canvas",c=>c.toDataURL());
  assert.ok(await reference()===system);
  await page.focus("#type-slider");
  await page.keyboard.press("ArrowRight");
  assert.equal(await value("#type-slider"),"51");
  assert.equal(await frame(),"86");
  await page.click("#proof .next");
  const next=await reference();
  assert.equal(await frame(),"87");
  assert.ok(next!==system);
  await page.click("#compare-type");
  assert.equal(await page.$eval(".split-layer",e=>e.hidden),true);
  assert.ok(await pixels()===next);
  await page.click("#compare-type");
  await page.click("#proof .back");
  assert.equal(await value("#type-slider"),"51");
  assert.ok(await reference()===system && await pixels()===original);
  const snapshot=()=>page.evaluate(()=>{
    const saved=HTMLAnchorElement.prototype.click;
    let data;
    try{
      HTMLAnchorElement.prototype.click=function(){data=this.href;};
      document.querySelector("#proof .still").click();
    }finally{HTMLAnchorElement.prototype.click=saved;}
    return data;
  });
  const proof=await snapshot();
  assert.match(proof,/^data:image\/png;base64,/);
  await page.click("#split-type");
  assert.ok(await snapshot()===proof,"The divider must stay out of the exported still");
  await page.click("#split-type");
  await fill("#type-slider",32);
  const adjust=(r,n)=>'#spacing-'+r+' [data-nudge="'+n+'"]';
  await page.click(adjust("display",1));
  assert.equal(await type(adjust("display",0)),"+0.025 em");
  assert.notEqual(await pixels(),original);
  await page.click("#compare-type");
  assert.equal(await page.$eval("#spacing-display",e=>e.hidden),true);
  await page.click("#compare-type");
  assert.equal(await type(adjust("display",0)),"+0.025 em");
  await page.click(adjust("display",0));
  assert.equal(await pixels(),original);
  await fill("#proof .position",91);
  await page.click('[data-pair="ledger"]');
  const alternative=await pixels();
  assert.equal(await frame(),"91");
  await change("#face-display","thorn");
  assert.equal(await frame(),"91");
  assert.notEqual(await pixels(),alternative);
  const custom=await pixels();
  await page.click("#compare-type");
  await page.click("#compare-type");
  assert.equal(await pixels(),custom);
  await page.click('[data-tall="true"]');
  await layout(375,812);
  assert.equal(await value("#type-slider"),"32");
  assert.equal(await frame(),"91");
  await fill("#words-display","風裡的島嶼");
  assert.match(await type("#font-warning"),/缺字/);
  await page.click("#use-type");
  assert.match(await page.evaluate(()=>window.copied),/fetch thorn .*--font-dir fonts/s);
  await fill("#words-display","海岸");
  await fill("#words-sans","It's home");
  await change("#face-sans","pretesto");
  await page.click(adjust("display",-1));
  await page.click(adjust("sans",1));
  assert.equal(await type(adjust("display",0)),"+0.003 em");
  assert.equal(await type(adjust("sans",0)),"+0.077 em");
  assert.equal(await type("#font-warning"),"");
  await page.click("#use-type");
  const cmd=await page.evaluate(()=>window.copied);
  // Parse as data. Never evaluate a copied command via a shell.
  const args=JSON.parse(execFileSync(python,["-S","-c","import sys,shlex,json; print(json.dumps(shlex.split(sys.argv[1])))",cmd],{encoding:"utf8"}));
  assert.deepEqual(args,["python3","$SKILL/scripts/studio.py","new","shot","--style","current",
    "--title=海岸","--subtitle=It's home","--type-pair","ledger","--title-font","thorn",
    "--subtitle-font","pretesto","--title-tracking","0.003","--subtitle-tracking","0.077","--portrait"]);
  execFileSync(python,["-S",path.join(scripts,"studio.py"),...args.slice(2)],{cwd:tmp});
  execFileSync(python,["-S",path.join(scripts,"studio.py"),"preview","shot","--out","proof",
    "--short-side","720","--silent"],{cwd:tmp});
  const preview=await page.browser().newPage();
  try{
    await preview.goto(pathToFileURL(path.join(tmp,"proof","preview.html")).href+"#frame=91");
    const exported=await preview.evaluate(async()=>{
      await motion.ready;await motion.seek(91);
      return motion.stage.canvas.toDataURL();
    });
    assert.equal(exported===await pixels(),true,"Offline proof pixels differ from the type desk");
  }finally{await preview.close();}
  await fill("#font-query","霞鹜");
  assert.ok(+await type("#font-count")>1);
  await page.click("#local-only");
  assert.equal(await type("#font-count"),"2");
  await fill("#font-query","");
  assert.equal(await type("#font-count"),"15");
  await page.click(".font-next");
  assert.equal((await page.$$(".font-entry")).length,3);
  await page.click(".font-prev");
  await page.click("#local-only");
  assert.equal(await type("#font-count"),"1061");
  await fill("#font-query","Iosevka-Regular");
  await page.click(".try-toggle");
  await layout(320,680);
  await page.click('.proof-actions button[data-try="sans"]');
  const collection=await page.evaluate(()=>window.copied);
  const proofArgs=JSON.parse(execFileSync(python,["-S","-c","import sys,shlex,json; print(json.dumps(shlex.split(sys.argv[1])))",
    collection],{encoding:"utf8"}));
  assert.deepEqual(proofArgs.slice(0,-1),["python3","$SKILL/scripts/typebook.py","proof","Iosevka-Regular",
    "--download","--index","0","--style","current","--role","sans","--title=海岸","--subtitle=It's home","--portrait","--out"]);
  assert.match(proofArgs.at(-1),/^proof-[0-9a-f]{8}-sans$/);
  await fill("#font-query","霞鹜漫黑");
  await page.click(".try-toggle");
  await page.click('.proof-actions button[data-try="display"]');
  assert.equal(await value("#face-display"),"marker");
  assert.equal(await frame(),"91");
  assert.equal(await value("#face-sans"),"pretesto");
  assert.equal(await type("#font-warning"),"");
  await fill("#font-query","<img src=x onerror=alert()>");
  assert.equal(await type("#font-count"),"0");
  assert.equal(await page.$("#font-rows img"),null);
  await page.click("#language");
  await layout(320,650);
  assert.equal(await value("#words-sans"),"It's home");
  await change("#scene-choice","resonance");
  await page.waitForFunction(()=>location.hash==="#type/resonance"&&document.querySelector("#pair-name").textContent.includes("Resonance"));
  await layout(896,720);
  assert.equal(await value("#words-display"),"海岸");
  await page.click("#reset-type");
  assert.equal(await value("#words-display"),"弦外之音");
  await page.goto(url+"#looks/current");
  await page.waitForSelector("dialog[open] #proof-type");
  await fill("dialog .position",102);
  await page.click("#proof-type");
  await page.waitForSelector("#words-display");
  assert.equal(await frame(),"102");
  assert.equal(await value("#scene-choice"),"current");
  await page.goto(url+"#type/cutout/tall");
  await page.waitForSelector(".proof.vertical #split-type");
  await page.click("#split-type");
  await layout(768,1366);
  await page.goto(url+"#type/current/wide");
  await page.waitForSelector(".proof:not(.vertical) #split-type");
  console.log("Split view, PNG, orientation, editing, navigation, glyph warnings, catalogue and offline pixel match passed");
}

(async()=>{
  const browser=await puppeteer.launch({executablePath,headless:true});
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"typebook-"));
  try{
    const page=await browser.newPage(),errors=[];
    page.setDefaultTimeout(9000);
    page.on("pageerror",e=>errors.push(e.message));
    await page.setRequestInterception(true);
    page.on("request",r=>{
      if(/^(file:|blob:|data:)/.test(r.url()))return r.continue();
      errors.push("External request "+r.url());return r.abort();
    });
    await page.evaluateOnNewDocument(()=>Object.defineProperty(navigator,"clipboard",{
      value:{writeText:async v=>{window.copied=v;}}
    }));
    await page.goto(url+"#type/current");
    await page.evaluate(()=>MD_TYPE.ready);
    await parity(page);
    await verticalSpacing(page);
    await captionClearance(page);
    await ui(page,tmp);
    await page.evaluateOnNewDocument(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        return kind==="webgl2"?null:get.call(this,kind,...args);
      };
    });
    await page.reload();
    await page.waitForSelector('#scene-choice option[disabled][value="resonance"]');
    await page.click('a[href="#looks"]');
    await page.waitForSelector(".no-gl");
    assert.equal((await page.$$(".styles .tile[href]")).length,7);
    assert.deepEqual(errors,[]);
    console.log("No external loads. Canvas styles remain usable without WebGL 2.");
  }finally{
    await browser.close();fs.rmSync(tmp,{recursive:true,force:true});
  }
})().catch(e=>{console.error(String(e).slice(0,500));console.error(e.stack?.split("\n").filter(l=>l.includes(".cjs:")).join("\n"));process.exitCode=1;});

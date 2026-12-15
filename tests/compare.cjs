/* Usage: node tests/compare.cjs TOOL_DIR COMPARISON_DIR... with a local Chrome path. */
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const [tools,...cases]=process.argv.slice(2);
const executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
assert.ok(tools && cases.length && executablePath,"Specify tools, at least one comparison and HYPERFRAMES_BROWSER_PATH");
const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
const screenSizes=[[1240,780],[740,720],[390,844],[320,620],[820,330]];

async function settled(page){
  await page.waitForSelector('#proof[aria-busy="false"]',{timeout:5000});
  assert.equal(await page.$eval("#notice",n=>n.textContent),"");
}

async function layouts(page){
  let runs=0;
  for(const [width,height] of screenSizes){
    await page.setViewport({width,height});
    for(const lang of ["en","zh-Hans"]){
      await page.click("#lang");
      await page.waitForFunction(l=>document.documentElement.lang===l,{},lang);
      for(const mode of ["wipe","delta","pair"]){
        const key='#modes [data-mode="'+mode+'"]';
        if(await page.$eval(key,n=>n.hidden))continue;
        await page.click(key);
        await settled(page);
        const info=await page.evaluate(()=>{
          const proof=document.querySelector("#proof");
          const images=Array.from(proof.querySelectorAll("img")).map(im=>{
            const rect=im.getBoundingClientRect();
            return {x:rect.left,y:rect.top,w:rect.width,h:rect.height,nw:im.naturalWidth,nh:im.naturalHeight};
          });
          return {mode:proof.dataset.mode,width:document.documentElement.scrollWidth,images};
        });
        const desc=JSON.stringify({width,height,lang,mode,info});
        assert.equal(info.width,width,desc);
        assert.equal(info.mode,mode,desc);
        assert.equal(info.images.length,mode==="delta"?1:2,desc);
        for(const box of info.images){
          assert.ok(box.w>40 && box.h>40 && box.nw>0 && box.x>=-1 && box.x+box.w<=width+1,desc);
          assert.ok(Math.abs(box.w-box.h*box.nw/box.nh)<2,desc);
        }
        if(mode==="wipe"){
          const x=await page.$eval("#seam",n=>{
            n.value=28;n.dispatchEvent(new Event("input"));
            return getComputedStyle(document.querySelector("#layers img+img")).clipPath;
          });
          assert.ok(x.includes("28%"),x);
        }
        runs++;
      }
    }
  }
  return runs;
}

async function edit(page){
  const text="F0 · 触点 / </script> & 张力";
  const valid=await page.evaluate(()=>{
    const btn=q=>document.querySelector(q);
    const input=btn("#comment");
    return input.value==="" && !input.disabled && btn("#save").disabled;
  });
  assert.ok(valid);
  await page.$eval("#comment",(el,note)=>{el.value=note;el.dispatchEvent(new Event("input"));},text);
  await page.click("#save");
  const payload=await page.evaluate(()=>window.exported);
  assert.equal(payload.notes.length,1);
  assert.equal(payload.notes[0].text,text);
  const inject=async input=>{
    return page.evaluate(async data=>{
      const f=document.querySelector("#file");
      const transfer=new DataTransfer();
      transfer.items.add(new File([JSON.stringify(data)],"notes.json",{type:"application/json"}));
      f.files=transfer.files;
      await f.onchange({target:f});
      return [document.querySelector("#notice").textContent,document.querySelector("#comment").value];
    },input);
  };
  for(const altered of [{a:"wrong hash"},{align:[0,-1]},{frames:[]},{notes:[payload.notes[0],payload.notes[0]]}]){
    const [error,note]=await inject({...payload,...altered});
    assert.ok(error.includes("不一致"),error);
    assert.equal(note,text);
  }
  const other={...payload,notes:[{...payload.notes[0],text:"changed"}]};
  assert.match((await inject(other))[0],/同帧/);
  await page.reload();
  await settled(page);
  assert.equal(await page.$eval("#comment",n=>n.value),"");
  const [msg,line]=await inject(payload);
  assert.ok(msg.includes("已载入"));
  assert.equal(line,text);
  if(payload.frames.length>1){
    await page.click("#next");
    await settled(page);
    assert.equal(await page.$eval("#comment",n=>n.value),"");
    await page.click("#marked");
    await settled(page);
    assert.equal(await page.$eval("#comment",n=>n.value),text);
  }
}

async function originalNotes(page){
  const targets=await page.evaluate(()=>MD_PAIRS.pairs.filter(row=>row.note));
  if(!targets.length)return;
  const navigate=async frame=>{
    await page.evaluate(n=>location.hash="frame="+n,frame);
    await page.waitForFunction(n=>document.querySelector("#headA output").textContent.startsWith(
      "F"+String(n).padStart(3,"0")+" ") && document.querySelector("#proof").ariaBusy==="false",{},frame);
  };
  for(const [i,row] of targets.entries()){
    await navigate(row.a);
    const state=await page.evaluate(async()=>{
      const $=id=>document.querySelector(id);
      const imgs=[...document.querySelectorAll("#patches img")];
      for(const img of imgs)await img.decode();
      const g=$("#a .plane").getBoundingClientRect();
      const p=$("#a .pin")?.getBoundingClientRect();
      return {txt:$("#observation").textContent,files:imgs.map(img=>img.getAttribute("src")),
        match:MD_PAIRS.a.width===MD_PAIRS.b.width && MD_PAIRS.a.height===MD_PAIRS.b.height,
        pin:p?[((p.x+p.width/2-g.x)/g.width)*MD_PAIRS.a.width-.5,
          ((p.y+p.height/2-g.y)/g.height)*MD_PAIRS.a.height-.5]:null,
        spill:document.documentElement.scrollWidth>innerWidth};
    });
    assert.equal(state.txt,row.note.text);
    assert.equal(state.spill,false);
    assert.deepEqual(state.files,row.note.point && state.match?[row.a_image,row.b_image]:[]);
    if(row.note.point){
      assert.ok(state.pin.every((n,i)=>Math.abs(n-row.note.point[i])<1));
      await page.click("#show-pin");
      assert.equal(await page.$(".pin"),null);
      await page.click("#show-pin");
    }else assert.equal(state.pin,null);
    if(targets.length>1){
      await page.click("#visit");
      await settled(page);
      assert.equal(await page.evaluate(()=>location.hash),"#frame="+targets[(i+1)%targets.length].a);
    }
  }
  const first=await page.evaluate(()=>MD_PAIRS.pairs[0].a);
  await navigate(first);
}

async function sample(page){
  const state=await page.evaluate(async()=>{
    const q=sel=>document.querySelector(sel);
    const pos=q("#position"),seen=[];
    const step=async n=>{
      pos.value=n;pos.dispatchEvent(new Event("input"));
      while(q("#proof").getAttribute("aria-busy")==="true")await new Promise(requestAnimationFrame);
      const row=MD_PAIRS.pairs[n];
      const match=["a","b"].every(k=>{
        const img=q("#"+k+" img");
        return img && img.getAttribute("src")===row[k+"_image"] && img.naturalWidth===MD_PAIRS[k].preview[0] &&
          img.naturalHeight===MD_PAIRS[k].preview[1];
      });
      if(!match || q("#notice").textContent || location.hash!=="#frame="+row.a)throw Error("Sample mismatch at "+n);
      seen.push(n);
    };
    for(let i=0;i<MD_PAIRS.pairs.length;i++)await step(i);
    for(let i=0;i<MD_PAIRS.pairs.length;i++){pos.value=i;pos.dispatchEvent(new Event("input"));}
    await step(0);
    return {frames:MD_PAIRS.pairs.length,seen:seen.length};
  });
  assert.equal(state.seen,state.frames+1);
  return state.frames;
}

(async()=>{
  const browser=await puppeteer.launch({headless:true,executablePath});
  try{
    const p=await browser.newPage();
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.on("request",r=>{if(/^https?:/i.test(r.url()))errors.push("Unexpected network request");});
    await p.evaluateOnNewDocument(()=>{
      const create=URL.createObjectURL.bind(URL);
      URL.createObjectURL=function(blob){
        window.exported=blob.text().then(JSON.parse);
        return create(blob);
      };
      HTMLAnchorElement.prototype.click=function(){if(!this.href.startsWith("blob:"))throw Error("Unexpected link");};
    });
    for(const folder of cases){
      await p.goto(pathToFileURL(path.resolve(folder,"index.html")).href);
      await settled(p);
      const layoutsChecked=await layouts(p);
      const frames=await sample(p);
      await originalNotes(p);
      await edit(p);
      assert.deepEqual(errors,[]);
      console.log(path.basename(folder),frames,"pairs,",layoutsChecked,"layout and mode checks, notes round trip");
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

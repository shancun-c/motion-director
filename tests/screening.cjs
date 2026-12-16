/* Test a generated gallery with local films. No site contents are uploaded. */
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const {statSync}=require("node:fs");
const {fileURLToPath,pathToFileURL}=require("node:url");
const path=require("node:path");
const closeBrowser=require("../skills/motion-director/scripts/close-browser.cjs");

const [base,tools]=process.argv.slice(2);
const executablePath=process.env.HYPERFRAMES_BROWSER_PATH;
if(!base || !tools || !executablePath)
  throw Error("Set HYPERFRAMES_BROWSER_PATH and run node tests/screening.cjs GALLERY_DIR WORKSPACE");
const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
const url=pathToFileURL(path.resolve(base,"index.html")).href;
const route=(id,index)=>"films/"+id+(index?"/"+(index+1):"");
const sizes=[[1280,800],[952,760],[764,780],[390,844],[320,620]];
function verify(link){
  const local=new URL(link,url);
  assert.equal(local.protocol,"file:",link);
  const metadata=statSync(fileURLToPath(local));
  assert.ok(metadata.isFile() && metadata.size>0,link);
}
async function go(page,film,index){
  const hash="#"+route(film.id,index);
  await page.evaluate(value=>location.hash=value,hash);
  await page.waitForFunction(src=>{
    const v=document.querySelector(".cinema video");
    return v && v.getAttribute("src")===src;
  },{},film.versions[index].movie);
}

async function layout(page,films,online){
  let count=0;
  for(const [width,height] of sizes){
    await page.setViewport({width,height});
    for(const lang of ["zh-Hans","en"]){
      if(await page.evaluate(()=>document.documentElement.lang)!==lang)await page.click("#language");
      for(const film of films){
        for(const [index,view] of film.versions.entries()){
          await go(page,film,index);
          const stats=await page.evaluate(async()=>{
            await Promise.all(Array.from(document.images,i=>{i.loading="eager";return i.decode();}));
            await document.fonts.ready;
            const q=sel=>document.querySelector(sel);
            const name=q(".film-info h1").textContent;
            const titles=Array.from(document.querySelectorAll(".synopsis h1, .synopsis i"),item=>{
              const style=getComputedStyle(item);
              return {face:item.dataset.face, family:style.fontFamily, weight:Number(style.fontWeight),
                fits:item.scrollWidth-item.clientWidth<=1, lang:item.lang};
            });
            const buttons=Array.from(document.querySelectorAll(".cinema button,.cinema a,#tabs a,.entries button,.extras a,.notebook a,.film-label button"));
            const overflow=buttons.filter(b=>{
              const box=b.getBoundingClientRect();
              return box.width>0 && (box.left<-.5 || box.right>innerWidth+.5) && !b.closest(".chapters,.switch");
            }).map(b=>b.outerHTML.slice(0,110));
            const b=q(".film-info").getBoundingClientRect(),a=q(".screenbox").getBoundingClientRect();
            return {titles,name,overflow,width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,
              overlap:Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5,
              clips:q(".cinema .film-links").scrollWidth-q(".cinema .film-links").clientWidth,
              movie:q("video").getAttribute("src"),buttons:document.querySelectorAll("[data-frame]").length,
              active:q(".film-index [aria-current]").getAttribute("href")};
          });
          assert.equal(stats.name,lang==="en"?film.name:film.zh);
          assert.equal(stats.titles[0].lang,lang);
          for(const title of stats.titles){
            const id=film.titleFonts?.[title.lang==="en"?"en":"zh"];
            assert.equal(title.face,id);
            if(id){
              assert.equal(title.family.replaceAll('"',''),(online?"MD_title_":"MD_local_")+id);
              assert.ok(title.fits && title.weight>0);
            }
          }
          assert.equal(stats.width,width,JSON.stringify({film:film.id,width,lang,stats}));
          assert.deepEqual(stats.overflow,[],JSON.stringify({film:film.id,width,lang,stats}));
          assert.equal(stats.clips,0);
          assert.ok(!stats.overlap);
          assert.equal(stats.movie,view.movie);
          assert.equal(stats.buttons,(view.chapters||[]).length);
          assert.equal(stats.active,"#films/"+film.id);
          count++;
        }
      }
    }
  }
  console.log(count,"film layouts within viewport");
}

async function transport(page,films){
  await page.setViewport({width:1280,height:800});
  let notes=0,chapters=0,versions=0;
  for(const film of films){
    for(const [index,view] of film.versions.entries()){
      await go(page,film,index);
      const sample=async()=>await page.$eval("video",v=>({
        width:v.videoWidth,height:v.videoHeight,time:v.currentTime,playing:!v.paused,seconds:v.duration
      }));
      // A chapter or a note can be the first action before loading any MP4 metadata.
      for(const note of view.notes || []){
        await page.click('[data-note="'+note.frame+'"]');
        await page.waitForFunction(()=>{const v=document.querySelector("video");return v.paused && !v.seeking && v.readyState>=2;});
        const position=await sample();
        assert.deepEqual([position.width,position.height],[view.width,view.height]);
        assert.ok(Math.abs(position.seconds-view.frames/view.fps)<.05);
        assert.equal(Math.floor(position.time*view.fps),note.frame,JSON.stringify({note,position}));
        notes++;
      }
      for(const part of view.chapters || []){
        await page.click('[data-frame="'+part.frame+'"]');
        await page.waitForFunction(()=>{const v=document.querySelector("video");return v.readyState>=2 && !v.seeking && !v.paused;});
        await page.$eval("video",v=>v.pause());
        const position=await sample();
        const delta=position.time*view.fps-part.frame;
        assert.ok(delta>=-.001 && delta<=view.fps*.5,JSON.stringify({id:film.id,part,position}));
        chapters++;
      }
    }
    if(film.versions.length<2)continue;
    // A version change preserves the paused frame. Reopen from the catalog for a fresh poster.
    await page.click('a[href="#library"]');
    await page.waitForSelector(".effects .tile");
    await go(page,film,0);
    await page.click(".start-film");
    await page.waitForFunction(()=>document.querySelector("video").currentTime>.4);
    await page.$eval("video",v=>{v.pause();v.currentTime=2.25;});
    await page.waitForFunction(()=>!document.querySelector("video").seeking);
    await page.click('[data-version="1"]');
    const target=film.versions[1];
    await page.waitForFunction(src=>{
      const v=document.querySelector("video");return v.getAttribute("src")===src && !v.seeking && v.readyState>=2;
    },{},target.movie);
    let state=await page.$eval("video",v=>[v.currentTime,v.paused,v.videoWidth]);
    assert.deepEqual(state,[Math.min(2.25,(target.frames-.5)/target.fps),true,target.width]);
    await page.click("#language");
    await page.waitForFunction(()=>document.querySelector("video").readyState>=2);
    assert.deepEqual(await page.$eval("video",v=>[v.currentTime,v.paused,v.videoWidth]),state);
    await page.$eval("video",v=>{v.currentTime=.2;return v.play();});
    await page.click('[data-version="0"]');
    await page.waitForFunction(src=>{
      const v=document.querySelector("video");
      return v.getAttribute("src")===src && v.readyState>=2 && !v.paused && v.currentTime>.25;
    },{},film.versions[0].movie);
    await page.$eval("video",v=>v.pause());
    versions++;
  }
  console.log(notes,"note cues,",chapters,"chapter starts,",versions,"format and language switches");
}

(async()=>{
  const browser=await puppeteer.launch({headless:true,executablePath});
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("request",r=>{if(r.url().startsWith("http"))errors.push("Unexpected network request");});
    page.setDefaultTimeout(5600);
    await page.goto(url);
    const media=await page.evaluate(()=>MD_LIBRARY.media);
    assert.ok(media.films.length);
    for(const film of media.films)for(const v of film.versions){
      for(const key of ["movie","poster","sheet","source","review","log","preview","compare","recheck","audition"])if(v[key])verify(v[key]);
      if(media.online&&v.lite)verify(v.lite.movie);
      for(const note of v.notes||[])verify(note.image);
    }
    for(const pair of Object.values(media.looks))for(const variant of Object.values(pair)){
      if(typeof variant==="string")verify(variant);
      else Object.values(variant).forEach(verify);
    }
    for(const r of media.resources||[])verify(r.file);
    await layout(page,media.films,media.online);
    await transport(page,media.films);
    assert.deepEqual(errors,[]);
  }finally{await closeBrowser(browser);}
})().catch(e=>{console.error(e);process.exitCode=1;});

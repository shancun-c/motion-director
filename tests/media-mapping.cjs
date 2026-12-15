/* Verify picture anchors against Chrome's decoded pixels with real clipping and transforms. */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const {createRequire} = require("node:module");

async function run(tools) {
  const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
  const browser=await puppeteer.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH});
  try {
    const page=await browser.newPage();
    await page.setContent("<canvas width='864' height='540'></canvas>");
    for(const name of ["core","styles"]) {
      await page.addScriptTag({path:path.resolve(__dirname,
        "../skills/motion-director/assets/studio/"+name+".js")});
    }
    const result=await page.evaluate(async()=>{
      const stage=new MD.Stage(document.querySelector("canvas"),
        {style:"alloy",fps:30,shots:[{id:"move",frames:60}]});
      const i=document.createElement("canvas");
      const ink=i.getContext("2d",{willReadFrequently:true});
      const image=new Image();
      const fail=s=>{throw Error(s);};
      let visible=0, clipped=0, protectedPoints=0, error=0, maps=0;
      const points=[[.3,.2],[.5,.5],[.7,.8],[.2,.75],[.75,.25]];
      for (const [width,height] of [[600,360],[360,600]]) {
        i.width=width; i.height=height;
        ink.fillStyle="#000"; ink.fillRect(0,0,width,height);
        ink.fillStyle="#ff0000";
        for(const [u,v] of points) ink.fillRect(u*width-6,v*height-6,12,12);
        image.src=i.toDataURL();
        await image.decode();
        stage.assets.set("plate",image);
        for(const fit of ["cover","contain"])for(let f=0;f<60;f++){
          stage.draw(f,s=>{
            const c=s.c,p=f/59;
            c.translate(s.w/2,s.h/2);
            c.rotate((p-.5)*.25);
            c.scale(.8+p*.2,.8+p*.2);
            const w=600+550*p,h=880-265*p;
            const options={x:-w/2,y:-h/2,w,h,fit,focus:[p,1-p],radius:180*p};
            const area=s.image("plate",options);
            maps++;
            if(Object.keys(structuredClone(area)).join()!=="x,y,w,h")fail("Rectangle changed");
            const matrix=c.getTransform();
            for(const [u,v] of points){
              const pt=area.project(u,v);
              const uv=area.unproject(pt.x,pt.y);
              error=Math.max(error,Math.abs(uv.u-u),Math.abs(uv.v-v));
              if(uv.visible!==pt.visible)fail("Visibility did not round trip");
              const {x,y}=matrix.transformPoint(pt);
              const red=c.getImageData(Math.floor(x),Math.floor(y),1,1).data;
              if(area.project(u,v,5).visible){
                if(red[0]<230 || red[1]>20)fail("Marker missed an interior pixel at "+f+" "+fit);
                visible++;
              }else if(!pt.visible){
                // Only require a solid absence well clear of anti-aliased edges.
                const near=[-5,0,5].some(a=>[-5,0,5].some(b=>area.unproject(pt.x+a,pt.y+b).visible));
                if(!near){
                  if(red[0]>200 && red[1]<40)fail("Cropped marker reported as visible");
                  clipped++;
                }
              }else protectedPoints++;
            }
          });
        }
      }
      const frame=stage.image("plate",{x:0,y:0,w:400,h:400,radius:500});
      if(!frame.unproject(200,200,200).visible || frame.unproject(25,25).visible ||
         frame.unproject(200,200,201).visible || frame.unproject(60,60,6).visible)
        fail("Rounded mask or margin");
      for(const invalid of [()=>frame.project(null,.5),()=>frame.unproject(0,NaN),
          ()=>frame.project(.5,.5,-1),()=>stage.image("missing")]){
        let caught=false;
        try{invalid();}catch(_){caught=true;}
        if(!caught)fail("Expected an exception");
      }
      stage.assets.set("absent",null);
      if(stage.image("absent")!==null)fail("Inactive asset should return null");
      return {maps,visible,clipped,protectedPoints,error};
    });
    console.log(result);
    assert.equal(result.maps,240);
    assert(result.error<1e-12 && result.visible>500 && result.clipped>100 && result.protectedPoints>0);
  } finally {await browser.close();}
}

run(process.argv[2]).catch(error=>{console.error(error);process.exitCode=1;});

/* Compare an exact mirror to actual backing pixels and differentiate the snow paths. */
"use strict";
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const path=require("node:path");

async function test(tools){
  const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
  const browser=await puppeteer.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH});
  try{
    const page=await browser.newPage();
    for(const name of ["core","styles","effects"])
      await page.addScriptTag({path:path.resolve(__dirname,"../skills/motion-director/assets/studio/"+name+".js")});
    const result=await page.evaluate(()=>{
      const plan={fps:30,shots:[{id:"weather",frames:90}],style:"ledger"};
      let mirrored=0,undisturbed=0,speeds=0,rejections=0,delta=0;
      for(const [w,h] of [[320,180],[180,320],[962,542],[720,1280],[1920,1080]]){
        const canvas=Object.assign(document.createElement("canvas"),{width:w,height:h});
        const stage=new MD.Stage(canvas,plan);
        const line=stage.h/2;
        stage.draw(0,s=>{
          const c=s.c;
          const pixels=c.createImageData(w,h);
          for(let i=0;i<pixels.data.length;i+=4){
            pixels.data[i]=(i/4)%241;
            pixels.data[i+1]=MD.noise(i)*255;
            pixels.data[i+2]=MD.noise(i,9)*255;
            pixels.data[i+3]=255;
          }
          c.putImageData(pixels,0,0);
          const cfg={line,w:s.w-100,x:40,amplitude:0,opacity:1};
          const {left,width}=s.use("fx.water",cfg);
          const actual=c.getImageData(0,0,w,h).data;
          for(let y=0;y<h;y++)for(let x=0;x<w;x++){
            const mirror=y>=h/2 && x>=left && x<left+width;
            const src=4*((mirror?h-1-y:y)*w+x);
            for(let j=0;j<4;j++)if(actual[4*(y*w+x)+j]!==pixels.data[src+j])
              throw Error("Mirror mismatch at "+[w,h,x,y,j]);
            if(mirror)mirrored++;
            else undisturbed++;
          }
          // With high distortion opaque water must still reach every edge.
          c.resetTransform();
          c.fillStyle="#ff0000";c.fillRect(0,0,w,h/2);
          c.fillStyle="#00ff00";c.fillRect(0,h/2,w,h/2);
          s.use("fx.water",{line:h/2,w,depth:h/2,opacity:1,amplitude:w,p:.72});
          const below=c.getImageData(0,h/2,w,h/2).data;
          for(let i=0;i<below.length;i+=4)
            if(below[i]!==255||below[i+1]!==0||below[i+2]!==0)throw Error("Gap at "+i);
        });
        const paint=s=>{
          s.fill("#426582");s.circle(s.w*.55,s.h*.35,170,"#fcd042");
          s.use("fx.water",{line});
          s.use("fx.snow",{count:131,seed:2});
        };
        stage.draw(17,paint);const before=canvas.toDataURL();
        stage.draw(89,paint);
        if(before===canvas.toDataURL())throw Error("Still surface");
        stage.draw(17,paint);
        if(before!==canvas.toDataURL())throw Error("Seek changed pixels");
        stage.draw(41,s=>{
          const snow=p=>s.use("fx.snow",{count:128,wind:-170,gust:57,p,seconds:1,opacity:0});
          const e=1e-5,a=snow(.4-e),b=snow(.4+e);
          snow(.4).forEach(({vx,vy},i)=>{
            const dx=(b[i].x-a[i].x)/(2*e),dy=(b[i].y-a[i].y)/(2*e);
            if(Math.hypot(dx,dy)>10000)return; // Exclude the hidden wrap.
            delta=Math.max(delta,Math.hypot(dx-vx,dy-vy));speeds++;
          });
          for(const [id,values] of [
            ["fx.water",[{},{line:0},{line,w:s.w*2},{line,span:line*2},{line,depth:0},
              {line,period:0},{line,opacity:1.1},{line,cycles:Infinity}]],
            ["fx.snow",[{seed:"3"},{radius:0},{count:1.5},{count:12001},{seconds:-1},
              {gust:-4},{wind:NaN},{exposure:3},{w:-1}]]
          ])for(const value of values){
            try{s.use(id,value);}catch{rejections++;continue;}
            throw Error("Invalid arguments accepted for "+id);
          }
        });
      }
      return {mirrored,undisturbed,speeds,delta,rejections};
    });
    assert(result.mirrored>1e6 && result.undisturbed>1e6);
    assert(result.speeds>630 && result.delta<.00001 && result.rejections===85);
    console.log("Water pixels, snow velocities and invalid settings",result);
  }finally{await browser.close();}
}
test(process.argv[2]).catch(error=>{console.error(error);process.exitCode=1;});

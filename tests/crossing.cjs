/* Independent screen-space checks on a moving opaque foreground wipe. */
"use strict";
const {createRequire}=require("node:module");
const path=require("node:path");
const assert=require("node:assert/strict");

async function verify(tools){
  const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
  const browser=await puppeteer.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH});
  try{
    const page=await browser.newPage();
    for(const name of ["core","styles","moves"]){
      await page.addScriptTag({path:path.resolve(__dirname,"../skills/motion-director/assets/studio/"+name+".js")});
    }
    const result=await page.evaluate(()=>{
      let decisions=0,checks=0,detail=0,rejections=0;
      for(const [w,h] of [[400,224],[225,400],[432,432]]){
        const canvas=Object.assign(document.createElement("canvas"),{width:w,height:h});
        const stage=new MD.Stage(canvas,{fps:30,shots:[{id:"beam",frames:21}],style:"alloy"});
        for(const angle of [0,Math.PI/2,Math.PI,3*Math.PI/2,.38,-.67,2.8]){
          const nx=Math.cos(angle),ny=Math.sin(angle);
          const span=Math.abs(nx)*stage.w+Math.abs(ny)*stage.h;
          const width=143,soft=26;
          for(let frame=0;frame<=20;frame++){
            const t=frame/20,position=(t-.5)*(span+width+2*soft);
            const draw=s=>{
              const initial=s.c.getTransform();
              const equals=m=>m.toString()===initial.toString();
              s.fill("#ff0000");
              const r=s.use("cut.crossing",{p:t,angle,width,soft,color:"#00ff00",
                content(layer){
                  if(!equals(layer.c.getTransform()))throw Error("Scene lost its origin");
                  layer.fill("#0000ff");layer.c.translate(102,40);
                },
                detail(z,q){
                  const m=z.c.getTransform();
                  if(Math.hypot(m.e/z.scale-q.x,m.f/z.scale-q.y)>.003)throw Error("Detached detail layer");
                  z.rect(-4,-q.length/2,8,q.length,"#ffff00");
                  detail++;
                }
              });
              if(!equals(s.c.getTransform()))throw Error("Leaked camera matrix");
              if(Math.abs(r.travel-position)>.000001)throw Error("Travel clock mismatch");
            };
            stage.draw(frame,draw);
            const data=stage.c.getImageData(0,0,w,h).data;
            for(let y=0;y<h;y+=5)for(let x=0;x<w;x+=5){
              const d=((x+.5-w/2)*nx+(y+.5-h/2)*ny)/stage.scale-position;
              const margin=2/stage.scale;
              const i=4*(y*w+x);
              if(Math.abs(d)>width/2+soft+margin){
                const expected=d<0?2:0;
                if(data[i+expected]!==255)throw Error("Unexpected scene at "+[w,h,x,y,d,frame,angle]);
              }else if(Math.abs(d)<width/2-margin){
                if(data[i+1]!==255)throw Error("Visible seam at "+[x,y,frame]);
              }else continue;
              decisions++;
            }
            checks++;
          }
        }
        for(const bad of [{content:0},{detail:1},{width:0},{angle:Infinity},{soft:-1}])
          try{stage.use("cut.crossing",{content(){},p:.3,...bad});}catch{rejections++;}
      }
      return {decisions,checks,detail,rejections};
    });
    assert(result.decisions>1e6 && result.checks===441 && result.detail===399 && result.rejections===15);
    console.log(result);
  }finally{await browser.close();}
}
verify(process.argv[2]).catch(error=>{console.error(error);process.exitCode=1;});

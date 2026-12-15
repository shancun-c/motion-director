/* Exercise real GPU programs across direct, remapped, exposed and resized stages. */
"use strict";
const assert=require("node:assert/strict");
const {createRequire}=require("node:module");
const path=require("node:path");

async function test(tools){
  const puppeteer=createRequire(path.resolve(tools,"package.json"))("puppeteer-core");
  const browser=await puppeteer.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH});
  try{
    const page=await browser.newPage(),errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(/Too many active WebGL|context lost|GL_INVALID/i.test(m.text()))errors.push(m.text());});
    for(const name of ["core","styles","effects","surface"])
      await page.addScriptTag({path:path.resolve(__dirname,"../skills/motion-director/assets/studio/"+name+".js")});
    const result=await page.evaluate(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      const targets=new Set();
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        if(kind==="webgl2")targets.add(this);
        return original.call(this,kind,...args);
      };
      const canvas=document.createElement("canvas");
      const plan={fps:30,style:"alloy",shots:[{id:"clip",frames:72}]};
      const fragment="uniform float value; void main(){result=vec4(gl_FragCoord.xy/resolution,value,1.);}";
      const flat="void main(){result=vec4(.2,.4,.6,1.);}";
      let reads=0,shaderCalls=0,maxError=0;
      const paint=layer=>{
        shaderCalls++;
        layer.use("surface",{fragment,uniforms:{value:layer.frame/71}});
      };
      function check(stage,x,y,expected){
        const data=stage.c.getImageData(x,y,1,1).data;
        for(const [k,v] of expected.entries()){
          const error=Math.abs(data[k]-v);
          if(error>4)throw Error(JSON.stringify({x,y,at:stage.frame,k,v,got:data[k]}));
          maxError=Math.max(maxError,error);
        }
        reads++;
      }
      for(const [w,h] of [[96,54],[60,106],[128,72]]){
        Object.assign(canvas,{width:w,height:h});
        const stage=new MD.Stage(canvas,plan);
        for(const f of [...Array(72).keys(),70,9,22,0,71]){
          for(const mode of ["remap","expose"]){
            stage.draw(f,s=>{
              const view=Object.assign(Object.create(s),{frame:f});
              if(mode==="expose")view.use("fx.shutter",{content:paint,samples:5,exposure:1});
              else paint(view);
            });
            for(const [x,y] of [[0,0],[w-1,h-1],[13,27]])
              check(stage,x,y,[255*(x+.5)/w,255*(1-(y+.5)/h),255*f/71,255]);
          }
        }
        stage.draw(5,s=>s.use("surface",{fragment:flat}));
        check(stage,0,0,[51,102,153,255]);
      }
      if([...targets].some(c=>original.call(c,"webgl2").isContextLost()))throw Error("Lost a program");
      return {contexts:targets.size,shaderCalls,reads,maxError};
    });
    assert.deepEqual(errors,[]);
    assert.equal(result.contexts,3); // Two programs on the target, one on the exposure canvas.
    assert.equal(result.shaderCalls,1386);
    assert.equal(result.reads,1389);
    console.log(result);
  }finally{await browser.close();}
}
test(process.argv[2]||"work").catch(err=>{console.error(err);process.exitCode=1;});

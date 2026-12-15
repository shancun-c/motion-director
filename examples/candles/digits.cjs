// Reference glyphs only. This file never reads the scene, its layout, or the movie.
"use strict";
const path=require("node:path");
const puppeteer=require(path.resolve(process.argv[2],"node_modules/puppeteer-core"));
(async()=>{
  const browser=await puppeteer.launch({headless:true,executablePath:process.env.HYPERFRAMES_BROWSER_PATH,
    args:["--mute-audio","--disable-background-networking","--disable-sync",
      "--disable-component-update","--host-resolver-rules=MAP * ~NOTFOUND"]});
  try {
    const page=await browser.newPage();
    const ref=await page.evaluate(()=>{
      const canvas=document.createElement("canvas");
      canvas.width=256;canvas.height=60;
      const c=canvas.getContext("2d",{willReadFrequently:true});
      c.font='600 50px "SFMono-Regular", Menlo, Consolas, "Noto Sans Mono CJK SC", monospace';
      c.textAlign="right";c.textBaseline="alphabetic";c.letterSpacing="0px";
      const charWidth=c.measureText("00000").width/5;
      if (!(charWidth>18 && charWidth<39) ||
          Math.abs(c.measureText("1.294").width-5*charWidth)>.05)
        throw Error("A compatible monospaced face is required to verify the numbers.");
      const cells=Array.from({length:5},(_,i)=>{
        const left=-Math.round((5-i)*charWidth),right=-Math.round((4-i)*charWidth);
        return {left,right,top:-43,bottom:7,masks:{}};
      });
      for(const digit of " 0123456789.") {
        c.clearRect(0,0,canvas.width,canvas.height);
        c.fillText(digit.repeat(5),220,45);
        for(const {left,right,top,bottom,masks} of cells) {
          const rgba=c.getImageData(220+left,45+top,right-left,bottom-top).data;
          let pixels="";
          for (let i=3;i<rgba.length;i+=4) pixels+=rgba[i]>=118?"1":"0";
          masks[digit]=pixels;
        }
      }
      return {advance:charWidth,cells};
    });
    console.log(JSON.stringify(ref));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

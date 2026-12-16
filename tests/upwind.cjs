/* Run without the browser. Look for drift, stretched glyphs or broken normals. */
"use strict";
const assert = require("node:assert/strict");
require("../skills/motion-director/assets/studio/core.js");
require("../examples/upwind/cloth.js");
require("../examples/upwind/regatta.js");
require("../examples/upwind/scene.js");

function normals({vertices:d,indices}){
  assert.equal(d.length%8,0);
  assert.equal(indices.length%3,0);
  assert(d.every(Number.isFinite));
  assert(indices.every(p=>p<d.length/8));
  for(let i=0;i<d.length;i+=8)assert(Math.abs(Math.hypot(d[i+5],d[i+6],d[i+7])-1)<1e-5);
}
for(const p of Object.values(regatta.build()).flat())normals(p);
for(const part of Object.values(loft))if(part.vertices)normals(part);

const nx=160,ny=94,row=(nx+1)*8;
let worstX=0,worstY=0,meanX=0,meanY=0,count=0;
function cloth(frame,{offset=0,wind=.8}){
  const mesh=loft.cloth(frame/30+offset,wind);
  if(frame%6===0)normals(mesh);
  const d=mesh.vertices;
  assert.equal(d.length,row*(ny+1));
  function error(p,q,step){
    const x=d[q]-d[p],y=d[q+1]-d[p+1],z=d[q+2]-d[p+2];
    return Math.abs(Math.sqrt(x*x+y*y+z*z)/step-1);
  }
  for(let j=0;j<=ny;j++){
    assert.equal(d[j*row],0);
    assert(Math.abs(d[j*row+1]-(1-j*2/ny))<.012);
    for(let i=1;i<=nx;i++){
      const p=row*j+i*8,dx=error(p,p-8,3.4/nx);
      worstX=Math.max(worstX,dx);
      meanX+=dx;
      if(j){
        const dy=error(p,p-row,2/ny);
        worstY=Math.max(worstY,dy);
        meanY+=dy;
      }
    }
  }
  count++;
}
globalThis.sail=(s,cam,flags)=>flags.forEach(f=>cloth(s.frame,f));
for(let frame=0;frame<210;frame++){
  const stage={frame,tall:false,at:(start,n,curve)=>MD.progress(frame,start,n,curve)};
  stage.use=(id,o)=>{assert.equal(id,"fx.shutter");o.content(stage);};
  drawFrame(stage);
}
meanX/=count*nx*(ny+1);
meanY/=count*nx*ny;
console.log({count,worstX,worstY,meanX,meanY});
assert.equal(count,270);
assert(worstX<.1 && worstY<.05);
assert(meanX<.01 && meanY<.001);
const first=loft.cloth(2.25,.87).vertices.slice();
loft.cloth(0,.5);
assert.deepEqual(loft.cloth(2.25,.87).vertices,first);

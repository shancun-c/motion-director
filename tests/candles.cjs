// Run with Node and the root of an installed skill. No npm dependencies.
"use strict";
const assert=require("node:assert/strict");
const path=require("node:path");
const fs=require("node:fs");
const assets=path.resolve(process.argv[2] || "skills/motion-director","assets");
for (const name of ["core","styles","charts"]) require(path.join(assets,"studio",name+".js"));

const plot={x:10,y:20,w:300,h:100,domain:[-5,5],body:.6,wick:4};
const open={open:-3,high:5,low:-4,close:1};
const close={open:3,high:4,low:-5,close:-1};
const flat={open:0,high:4,low:-3,close:0};
const rows=Object.freeze([open,close,flat].map(Object.freeze));
const ctx={save(){},restore(){},beginPath(){}};
const s=new MD.Stage({width:1920,height:1080,getContext:()=>ctx},
  {fps:30,style:"phase",shots:[{id:"test",frames:90}]});
let rects=[];
s.rect=(...r)=>rects.push(r);
const paint=o=>{
  rects=[];
  const bars=s.use("chart.candles",{...plot,values:rows,p:1,...o});
  return {bars,rects};
};
const result=paint({up:"red",down:"green",flat:"silver",guide:"white"});
assert.deepEqual(result.bars.map(b=>[b.i,b.x,b.kind,b.color,b.left,b.right,b.width,b.openY,b.highY,b.lowY,b.closeY]),[
  [0,60,"up","red",30,90,60,100,20,110,60],
  [1,160,"down","green",130,190,60,40,30,120,80],
  [2,260,"flat","silver",230,290,60,70,30,100,70]
]);
assert.deepEqual(result.rects[0],[10,69,300,2,"white"]);
assert.deepEqual(result.rects.slice(-3),[
  [258,30,4,38,"silver"],[258,72,4,28,"silver"],[230,68,60,4,"silver"]
]);
assert.equal(paint({p:0}).rects.length,0);
assert.deepEqual(paint({p:1/3}).bars,paint({}).bars.slice(0,1));
assert.deepEqual(paint({p:1/3-Number.EPSILON}).bars,[]);
assert.equal(paint({p:2}).bars.length,3);
assert.equal(paint({p:-1}).bars.length,0);
for (const v of [-5,5]) {
  const {bars,rects}=paint({values:[],body:1,current:[v],guide:"white"});
  assert.equal(bars[0].highY,v===5?20:120);
  assert.equal(bars[0].kind,"flat");
  for (const [x,y,w,h] of rects) assert.ok(x>=10&&y>=20&&x+w<=310&&y+h<=120&&w>0&&h>0);
}
const tiny=paint({values:[],current:[1,1.005]});
assert.ok(Math.abs(tiny.rects.at(-1)[3]-.05)<1e-10);
const a=Object.freeze([0,4,1,-1,3,-5,2]);
const b=Object.freeze([0,4,1,5,1,2,3]);
for (const p of [0,1/6,2/6,.4999999]) {
  assert.deepEqual(paint({current:a,p}),paint({current:b,p}));
}
assert.notDeepEqual(paint({current:a,p:.5}),paint({current:b,p:.5}));
let checked=0;
for (const length of [1,2,4,7,26,51,63,90,281]) {
  const p=Object.freeze(Array.from({length},(_,i)=>Math.round(10*MD.noise(i,11))-5));
  for(let i=length-1;i>=0;--i) {
    const prefix=p.slice(0,i+1);
    const expected=paint({current:prefix});
    const actual=paint({current:p,p:i/Math.max(1,length-1)});
    assert.deepEqual(actual,expected);
    const {open,high,low,close,seen}=actual.bars.at(-1);
    assert.deepEqual([open,high,low,close,seen],[p[0],Math.max(...prefix),Math.min(...prefix),p[i],i+1]);
    if (i>0) assert.equal(paint({current:p,p:i/(length-1)-Number.EPSILON}).bars.at(-1).seen,i);
    ++checked;
  }
}
// The shared Studio clock may also drive an entire, evenly sampled current bar.
const timed={current:a,p:undefined,start:11,frames:7,hold:false};
for (const frame of [11,17,14,10,18]) {
  s.frame=frame;
  if (frame<11 || frame>17) assert.equal(paint(timed).bars,undefined);
  else assert.deepEqual(paint(timed),paint({current:a.slice(0,frame-10)}));
}
for(const theme of MD.styles.values()){
  s.theme=theme;
  assert.deepEqual(paint({}).bars.map(b=>b.color),[theme.accent,theme.second,theme.ink]);
}
const bad=[
  {values:[]},{values:null},{values:[null]},{values:Array(1)},
  {values:[open,{...close,low:0}]},{values:[{...open,high:0}]},
  {values:[{...flat,open:"0"}]},{values:[{...open,low:NaN}]},
  {values:[{...close,high:6}]},{current:null},{current:[]},{current:[2,undefined]},
  {current:[2,Infinity]},{current:[2,,3]},{current:[0,6],p:0},{current:"3"},
  {domain:[0,0]},{domain:[4,2]},{domain:[NaN,5]},{domain:[0,Infinity]},
  {domain:[-1e308,1e308]},{domain:undefined},{domain:[-5,5,7]},
  {w:0},{h:-1},{x:"0"},{y:Infinity},{x:1e308,w:1e308},{body:0},{body:1.01},
  {body:NaN},{wick:0},{wick:61},{wick:Infinity},{guide:1},{up:""},{flat:null},{p:NaN}
];
for (const o of bad) {
  assert.throws(()=>paint(o));
  assert.deepEqual(rects,[],"Invalid input painted a partial chart");
}
const items=JSON.parse(fs.readFileSync(path.join(assets,"library/catalog.json"),"utf8"))
  .components.filter(i=>i.id==="chart.candles");
assert.equal(items.length,1);
assert.equal(items[0].source,"studio/charts.js");
assert.match(fs.readFileSync(path.join(assets,items[0].example),"utf8"),/s\.use\("chart\.candles"/);
console.log(checked+" live prefixes, "+bad.length+" malformed inputs, scales, colors, dojis and catalog passed.");

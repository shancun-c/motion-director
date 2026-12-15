/* Offline comparison. A and B change together, only after the requested pictures decode. */
(() => {
  "use strict";
  const $=q=>document.querySelector(q);
  const all=q=>Array.from(document.querySelectorAll(q));
  const data=MD_PAIRS, {a,b,pairs}=data;
  const messages={
    title:["帧对照","Compare"],
    side:["并排","Side by side"],
    wipe:["划像","Wipe"],
    delta:["差异 ×4","Difference ×4"],
    guides:["5% 参考线","5% guides"],
    notes:["本组批注","Notes on this pair"],
    export:["导出批注","Export"],
    import:["载入批注","Import"],
    marked:["下一条批注","Next note"],
    memory:["批注暂存在当前页面，离开前请导出 JSON。","Notes stay on this page. Export the JSON before leaving."],
    info:["来源与测量方式","Sources and method"],
    help:["箭头切换抽样帧。A 和 B 以选定帧对齐，按时间取 B 中最近的帧。误差为 B 相对理想时刻的舍入量。参考线仅表示四边各 5%。请在原尺寸核对文字和细节，并另行听审。",
      "Use the arrow keys to step through sampled frames. B uses the nearest frame after aligning the chosen anchors. The offset shows rounding on B. Guides mark a 5% inset on every edge. Check fine detail at native size and audition sound separately."],
    deltaHelp:["差异图逐通道显示两张导出 PNG 的 RGB 绝对差乘四，封顶 255。缩图和压缩都会改变结果。",
      "The difference view multiplies each absolute channel difference between exported PNGs by four, clipping at 255. Resizing and compression affect it."],
    waiting:["正在解码这组图片…","Loading this pair…"],
    error:["图片无法解码，请检查对照目录是否完整。","An image failed to decode. Check the comparison folder."],
    invalid:["批注与这组文件、对齐点或抽样不一致。已保留本页内容。","The notes do not match the movies, alignment or samples. Nothing was changed."],
    conflict:["有内容不同的同帧批注。请先导出本页批注，刷新后再载入。","Conflicting notes on a frame. Export this page first, then reload and import."],
    imported:["批注已载入","Notes imported"],
    caption:["记录要改的位置、原因和复测结果","Where, why and what changed on recheck"],
    sample:["选择抽样帧","Select a sample"],
    seam:["左右移动分割线","Move the wipe line"],
    prev:["上一组","Previous pair"],
    next:["下一组","Next pair"],
    source:["源尺寸","Native"],
    proof:["对照尺寸","Proof"],
    align:["对齐点","Anchors"],
    rounding:["取帧误差","Rounding"],
    flags:["A 版审片提示","Review cues on A"],
    visit:["下一条原片批注 →","Next A note →"],
    original:["A 版批注","Note on A"],
    originalPatch:["标记附近 · 原尺寸取样","Near the pin · native PNGs"],
    scaledPatch:["标记附近 · 缩小后取样","Near the pin · resized PNGs"],
    pin:["在 A 版显示标记","Show pin on A"],
    picture:["画面","Picture"],copy:["文案","Text"],timing:["节奏","Timing"],sound:["声音","Sound"],
    fallback:["对照所选时刻的视觉重点、留白和文字。","Compare the focal point, spacing and type at this moment."],
    shots:["对照位置","Frame pairs"]
  };
  let lang=0,index=0,desired=0,mode="pair",serial=0,dirty=false;
  const text=k=>messages[k][lang];
  const marks=new Map();
  const originals=pairs.flatMap((row,i)=>row.note?[i]:[]);
  const proof=$("#proof"),position=$("#position"),seam=$("#seam"),jump=$("#jump"),comment=$("#comment");
  const number=n=>String(n).padStart(3,"0");
  const ratio=info=>info.preview[0]/info.preview[1];
  const seconds=(n,info)=>{
    const [top,bottom=1]=info.fps.split("/").map(Number);
    return (n*bottom/top).toFixed(3);
  };
  const size=info=>info.width+" × "+info.height;
  const sameShape=a.width*b.height===b.width*a.height;
  const notice=message=>$("#notice").textContent=message;
  const sid=k=>k==="a"?"A":"B";
  const closeFrame=()=>Number(new URLSearchParams(location.hash.slice(1)).get("frame")??-1);
  const record=info=>info.label+"   /   "+info.file+"\n"+text("source")+" "+size(info)+"   ·   "+info.fps+" fps"+
    "   ·   "+info.frames+" f   /   "+text("proof")+" "+info.preview.join(" × ")+"\nSHA-256   "+info.sha256;
  position.max=String(pairs.length-1);
  position.disabled=pairs.length===1;
  $("#modes [data-mode=wipe]").hidden=!sameShape;
  $("#modes [data-mode=delta]").hidden=!data.difference_factor;
  $("#linkD").hidden=!data.difference_factor;
  for(const row of pairs){
    const option=document.createElement("option");
    option.value=String(jump.options.length);
    option.textContent=(row.note?"✎ ":row.flags?.length?"• ":"")+"F"+number(row.a)+"  /  F"+number(row.b)+(row.shot?"    "+row.shot:"");
    jump.add(option);
  }

  function layout(){
    const pair=mode==="pair";
    const pile=pair && innerWidth<=640 && (ratio(a)>1 || ratio(b)>1);
    const mixed=(ratio(a)>1)!==(ratio(b)>1);
    const width=proof.clientWidth, height=innerHeight;
    const space=width-parseFloat(getComputedStyle(proof).columnGap);
    const weight=info=>mixed?Math.sqrt(ratio(info)):ratio(info);
    const key=info=>String(weight(info))+"fr";
    proof.style.setProperty("--a",pair?key(a):"1fr");
    proof.style.setProperty("--b",pair?key(b):"1fr");
    proof.classList.toggle("pile",pile);
    if(pair){
      const target=info=>pile?width:space*weight(info)/(weight(a)+weight(b));
      const shared=Math.min(Math.max(target(a)/ratio(a),target(b)/ratio(b)),Math.max(180,height*.56));
      for(const [id,info] of [["a",a],["b",b]]){
        const limit=height*(ratio(info)>1 ? .28 : .38);
        const h=Math.floor(pile ? Math.min(width/ratio(info),Math.max(160,limit)) : shared);
        $("#"+id).style.setProperty("--pair-height",h+"px");
        const plane=$("#"+id+" .plane");
        if(!plane)continue;
        const w=Math.min(target(info),ratio(info)*h);
        plane.style.width=w+"px";
        plane.style.height=w/ratio(info)+"px";
      }
    }else{
      const w=Math.min(width,Math.max(240,height*.59)*ratio(a));
      $("#stack").style.width=w+"px";$("#stack").style.height=w/ratio(a)+"px";
    }
  }
  function counters(){
    $("#count").textContent=marks.size+" / "+pairs.length;
    $("#marked").disabled=!marks.size || (marks.size===1 && marks.has(index));
    $("#save").disabled=!marks.size;
  }
  function labels(){
    document.documentElement.lang=lang?"en":"zh-Hans";
    document.title="Motion Director · "+text("title");
    $("#lang").textContent=lang?"中文":"EN";
    all("[data-label]").forEach(node=>node.textContent=text(node.dataset.label));
    for(const key of ["prev","next","seam","jump","position","comment"]){
      const tag={jump:"sample",position:"sample",comment:"notes"}[key]||key;
      $("#"+key).setAttribute("aria-label",text(tag));
    }
    comment.placeholder=text("caption");
    $("#help").textContent=text("help")+(data.difference_factor?" "+text("deltaHelp"):"");
    $("#record").textContent=record(a)+"\n\n"+record(b)+"\n\n"+text("align")+"   A "+data.align[0]+" / B "+data.align[1];
    $("#headA span").textContent=a.label;
    $("#headB span").textContent=b.label;
    showInfo();
    layout();
  }
  function comparePatch(row,point){
    const patches=$("#patches");
    patches.replaceChildren();
    const show=point && a.width===b.width && a.height===b.height;
    $("#from-pin").hidden=!show;
    if(!show)return;
    const native=a.preview[0]===a.width && a.preview[1]===a.height;
    $("#patch-source").textContent=text(native?"originalPatch":"scaledPatch");
    const w=Math.min(244,a.width),h=Math.min(132,a.height);
    const x=Math.min(a.width-w,Math.max(0,point[0]-w/2));
    const y=Math.min(a.height-h,Math.max(0,point[1]-h/2));
    for(const key of ["a","b"]){
      const tile=document.createElement("div"),label=document.createElement("b");
      const crop=document.createElement("span"),image=new Image();
      label.textContent=sid(key)+"   /   F"+number(row[key]);
      crop.style.aspectRatio=w+"/"+h;
      Object.assign(image.style,{left:-x/w*100+"%",top:-y/h*100+"%",width:a.width/w*100+"%",height:a.height/h*100+"%"});
      image.alt=label.textContent;
      image.src=row[key+"_image"];
      crop.append(image);
      tile.append(label,crop);
      patches.append(tile);
    }
  }
  function originalNote(row){
    const note=row.note,point=note?.point;
    $("#from-review").hidden=!originals.length;
    $("#visit").hidden=originals.length===1 && !!note;
    const position=note?(originals.indexOf(index)+1)+" / "+originals.length:originals.length;
    $("#origin").textContent=text("original")+" · "+position+
      (note?" · "+text(note.kind)+(point?"   "+point.join(", ")+" px":""):"");
    $("#observation").textContent=note?.text||"";
    comparePatch(row,point);
    $("#pin-switch").hidden=!point || mode!=="pair";
    $("#a .pin")?.remove();
    const plane=$("#a .plane");
    if(point && plane && mode==="pair" && $("#show-pin").checked){
      const pin=document.createElement("span");
      pin.className="pin";
      pin.style.left=(point[0]+.5)*100/a.width+"%";
      pin.style.top=(point[1]+.5)*100/a.height+"%";
      plane.append(pin);
    }
  }
  function showInfo(){
    const row=pairs[index];
    for(const k of ["a","b"]){
      const info=data[k];
      $("#head"+sid(k)+" output").textContent="F"+number(row[k])+"  ·  "+seconds(row[k],info)+" s";
      $("#link"+sid(k)).href=row[k+"_image"];
    }
    if(row.difference)$("#linkD").href=row.difference;
    $("#counter").textContent=String(index+1)+" / "+pairs.length;
    $("#shot").textContent=(row.shot||text("shots"))+"   /   "+text("rounding")+" "+row.delta_ms+" ms";
    $("#expected").textContent=row.expect||text("fallback");
    $("#flags").textContent=row.flags?.length?text("flags")+" · "+row.flags.join(", "):"";
    originalNote(row);
    $("#prev").disabled=desired===0;
    $("#next").disabled=desired===pairs.length-1;
    counters();
  }
  async function load(src,label){
    const img=new Image();
    img.alt=label;img.src=src;
    await img.decode();
    return img;
  }
  function plane(image){
    const frame=document.createElement("div");
    frame.className="plane";
    frame.append(image);
    return frame;
  }
  async function draw(n,requestMode=mode){
    const ticket=++serial;
    desired=Math.max(0,Math.min(n,pairs.length-1));
    const row=pairs[desired];
    position.value=jump.value=String(desired);
    proof.setAttribute("aria-busy","true");
    comment.disabled=true;
    const timeout=setTimeout(()=>{if(ticket===serial)notice(text("waiting"));},250);
    try{
      const images=await (requestMode==="delta"?
        Promise.all([load(row.difference,"Δ "+row.a)]):
        Promise.all([load(row.a_image,a.label+" F"+row.a),load(row.b_image,b.label+" F"+row.b)]));
      if(ticket!==serial)return;
      index=desired;mode=requestMode;
      $("#a").replaceChildren();$("#b").replaceChildren();$("#layers").replaceChildren();
      if(mode==="pair"){
        $("#a").append(plane(images[0]));
        $("#b").append(plane(images[1]));
      }else $("#layers").append(...images);
      proof.dataset.mode=mode;
      all("#modes button").forEach(node=>
        node.setAttribute("aria-pressed",String(node.dataset.mode===mode)));
      comment.value=marks.get(index)||"";
      notice("");showInfo();layout();
      const hash="#frame="+row.a;
      if(location.hash!==hash)try{history.replaceState(null,"",hash);}catch{}
    }catch{
      if(ticket!==serial)return;
      desired=index;
      position.value=jump.value=String(index);
      notice(text("error"));
    }finally{
      clearTimeout(timeout);
      if(ticket===serial){proof.setAttribute("aria-busy","false");comment.disabled=false;}
    }
  }
  function walk(offset){
    draw(desired+offset);
  }
  for(const node of all("#modes button"))node.onclick=()=>draw(desired,node.dataset.mode);
  $("#prev").onclick=()=>walk(-1);
  $("#next").onclick=()=>walk(1);
  $("#visit").onclick=()=>draw(originals.find(i=>i>desired)??originals[0]);
  $("#show-pin").onchange=()=>originalNote(pairs[index]);
  $("#guides").onchange=()=>proof.classList.toggle("guides",$("#guides").checked);
  $("#lang").onclick=()=>{lang=1-lang;labels();};
  jump.onchange=()=>draw(Number(jump.value));
  position.oninput=()=>draw(Number(position.value));
  seam.oninput=()=>$("#stack").style.setProperty("--at",seam.value+"%");
  window.addEventListener("resize",layout);
  window.addEventListener("keydown",e=>{
    if(e.altKey || e.shiftKey || e.ctrlKey || e.metaKey || e.target.closest("input,textarea,select"))return;
    if(e.key==="ArrowLeft" || e.key==="ArrowRight"){
      e.preventDefault();walk(e.key==="ArrowLeft"?-1:1);
    }
  });
  function hash(){
    const target=closeFrame();
    const i=pairs.findIndex(row=>row.a===target);
    draw(i<0?(originals[0]??0):i);
  }
  window.addEventListener("hashchange",hash);

  const key="motion-director/notes-1";
  const identity={a:a.sha256,b:b.sha256,align:data.align,frames:pairs.map(p=>[p.a,p.b])};
  comment.oninput=()=>{
    const line=comment.value;
    if(line.trim())marks.set(index,line);
    else marks.delete(index);
    dirty=true;counters();
  };
  $("#marked").onclick=()=>{
    const keys=[...marks.keys()].sort((x,y)=>x-y);
    if(keys.length)draw(keys.find(i=>i>index)??keys[0]);
  };
  $("#save").onclick=()=>{
    const notes=Array.from(marks,([i,line])=>({a:pairs[i].a,b:pairs[i].b,text:line})).sort((x,y)=>x.a-y.a);
    const src=JSON.stringify({format:key,...identity,notes},null,2)+"\n";
    const file=URL.createObjectURL(new Blob([src],{type:"application/json"}));
    const link=document.createElement("a");
    link.download="notes-"+a.sha256.slice(0,8)+"-"+b.sha256.slice(0,8)+".json";
    link.href=file;link.click();dirty=false;
    setTimeout(()=>URL.revokeObjectURL(file),15000);
  };
  $("#import").onclick=()=>$("#file").click();
  $("#file").onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    e.target.value="";
    try{
      if(file.size>32*1024*1024)throw Error();
      const input=JSON.parse(await file.text());
      if(input.format!==key || Object.keys(identity).some(k=>JSON.stringify(input[k])!==JSON.stringify(identity[k])) ||
        !Array.isArray(input.notes) || input.notes.length>pairs.length)throw Error();
      const add=new Map();
      for(const row of input.notes){
        const i=pairs.findIndex(p=>p.a===row.a && p.b===row.b);
        if(i<0 || add.has(i) || typeof row.text!=="string" || !row.text.trim() || row.text.length>1600)throw Error();
        if(marks.has(i) && marks.get(i)!==row.text){notice(text("conflict"));return;}
        add.set(i,row.text);
      }
      for(const [i,note] of add)marks.set(i,note);
      comment.value=marks.get(index)||"";
      counters();notice(text("imported")+" · "+add.size);
    }catch{notice(text("invalid"));}
  };
  window.addEventListener("beforeunload",e=>{
    if(dirty && marks.size){e.preventDefault();e.returnValue=true;}
  });
  labels();hash();
})();

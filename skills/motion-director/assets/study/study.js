/* Static local analysis viewer. The optional source is opened with a blob URL in this page. */
(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const {measured:rows,estimates:est,fps,frames,source,tracking}=MD_STUDY;
  const {cuts,shots,audio}=est;
  const [w,h]=source.proxy, slider=$("position"), video=document.querySelector("video");
  const text={
    room:["动作研究","Motion studies"],title:["运动与节奏","Motion & rhythm"],
    measure:["当前帧","At this frame"],timing:["节奏","Timing"],
    legend:["墨色为帧间差异，橙线为候选切点，蓝线为声音起音。","Ink measures picture change. Orange marks candidate cuts. Blue marks attacks."],
    shots:["候选镜头","Candidate shots"],select:["点击区间，查看轨迹并设置重演范围。","Choose a range to inspect and set the take."],
    take:["重演这一段","Rebuild this take"],in:["入点","First frame"],out:["出点（不含）","End, exclusive"],
    attach:["载入本机原片","Open local clip"],
    local:["可选。仅在当前浏览器对照，不上传。","Optional. The clip stays on this device."],
    wrong:["时长不匹配。请核对原片。","Duration mismatch. Check the clip."],
    fail:["浏览器无法播放原片。","This browser could not play that clip."],
    ready:["用时间轴对照原片，浏览器定位可能有偏差。","Scrub for comparison. Browser seeks are approximate."],
    limit:["颜色区域与像素差来自缩小后的画面。切点、整体位移和声音落点均为估计。物体身份、图层、镜头参数和原始缓动未知。重演前请核对轨迹与素材使用权。",
           "Color areas and frame differences use downscaled pictures. Cuts, field motion and attacks are estimates. Layer identity, camera settings and original easing remain unknown. Verify the path and rights before reuse."],
    visible:["可见","Visible"],edge:["接触边界","Edge"],ambiguous:["多个候选","Ambiguous"],missing:["未匹配","Missing"],
    none:["未测","—"],pitch:["颜色区域中心","Color centroid"],field:["全局位移估计","Field estimate"],difference:["平均帧差","Mean change"],
    roll:["尺度与转角","Scale and angle"],coverage:["跟踪点支持","Feature inliers"],unit:["缩略画面","proxy"],
    blind:["蓝色曲线仅连接连续可见的颜色区域。遇到边缘、遮挡或候选冲突时断开。","Blue joins consecutive color matches. The path breaks at edge, missing and ambiguous frames."],
    untracked:["本次没有指定跟踪色。白色十字标记帧间差异的中心。","No target color. A cross marks the center of picture change."],
    selectError:["请在单个镜头内选择至少两个连续可见的匹配帧。","Select two or more consecutive matches inside a single shot."],
    name:["镜头","Shot"],active:["匹配","matched"],onset:["起音","attack"],offset:["相对入点","from in-point"]
  };
  let lang=0,frame=0,active=-1,sourceURL=null;
  const t=k=>text[k][lang];
  const percent=n=>(Math.abs(n)<.0005?0:100*n).toFixed(1)+"%";
  const format=n=>(n>0?"+":"")+n;
  const usable=r=>r.target?.status==="visible";
  const findShot=f=>shots.findIndex(s=>s.start<=f && f<s.end);
  function palette(node,values,full){
    node.replaceChildren();
    for(const entry of values) {
      const swatch=document.createElement(full?"div":"i");
      swatch.style.flexGrow=full?entry.fraction*100:1;
      swatch.style.backgroundColor=entry.color;
      swatch.title=entry.color+"  "+percent(entry.fraction);
      node.append(swatch);
    }
  }
  function canvas(id,width,height) {
    const el=$(id);
    el.width=width*2; el.height=height*2;
    const c=el.getContext("2d");
    c.scale(2,2);
    return c;
  }
  function plot(row,shot){
    const c=canvas("view",w,h);
    c.fillStyle="#142020"; c.fillRect(0,0,w,h);
    c.strokeStyle="#2b3a39"; c.lineWidth=.65;
    c.beginPath();
    for(let i=1;i<=9;i++){
      c.moveTo(i*w/10,0);c.lineTo(i*w/10,h);
      c.moveTo(0,i*h/10);c.lineTo(w,i*h/10);
    }
    c.stroke();
    let pen=false;
    c.strokeStyle="#73b9ea"; c.lineWidth=1.1; c.beginPath();
    for(let i=shot.start;i<shot.end;i++){
      const item=rows[i];
      if(!usable(item)){pen=false;continue;}
      const {x,y}=item.target;
      if(pen)c.lineTo(x*w,y*h);else c.moveTo(x*w,y*h);
      pen=true;
    }
    c.stroke();
    if(row.changeCenter){
      const [a,b]=row.changeCenter,x=a*w,y=b*h;
      c.beginPath();c.moveTo(x-5,y);c.lineTo(x+5,y);c.moveTo(x,y-5);c.lineTo(x,y+5);
      c.strokeStyle="#f5f4df";c.stroke();
    }
    if(usable(row)){
      const {x,y,d}=row.target;
      c.fillStyle="#ff8e56";c.strokeStyle="#ff8e56";
      c.beginPath();c.arc(x*w,y*h,2.2,0,Math.PI*2);c.fill();
      c.beginPath();c.arc(x*w,y*h,d*Math.min(w,h)/2,0,Math.PI*2);c.stroke();
    }
  }
  function ruler(){
    const width=Math.max(120,$("wave").clientWidth), c=canvas("wave",width,114);
    const dx=width/frames;
    c.fillStyle="#e7e5dc"; c.fillRect(0,0,width,114);
    c.fillStyle="#253632";
    for(const row of rows){
      const height=Math.min(74,Math.sqrt(row.change)*112);
      c.fillRect(row.frame*dx,75-height,Math.max(1,dx),height);
    }
    c.fillStyle="#236b96";
    for(const item of audio.onsets)c.fillRect(item.frame*dx,81,1.8,30*item.strength);
    c.fillStyle="#c2421d";
    for(const i of cuts)c.fillRect(i*dx,0,1.8,112);
    c.fillStyle="#141614"; c.fillRect((frame+.5)*dx-1,0,2,114);
  }
  function display(f,updateVideo=true){
    frame=Math.max(0,Math.min(frames-1,Math.round(f)));
    slider.value=frame;
    if(updateVideo && sourceURL && video.readyState>=1){
      video.pause();
      video.currentTime=(frame+.25)/fps;
    }
    const i=findShot(frame),shot=shots[i],row=rows[frame],field=row.field;
    if(i!==active){
      active=i;
      for(const item of $("shots").children)item.setAttribute("aria-current",String(Number(item.dataset.i)===i));
    }
    $("time").textContent="F "+frame+"   /   "+(frame/fps).toFixed(3)+" s";
    palette($("palette"),row.palette,true);
    const pairs=[
      ["difference",percent(row.change)],
      ["pitch",usable(row)?percent(row.target.x)+" × "+percent(row.target.y):t(row.target?.status||"none")],
      ["field",field?percent(field.dx)+" / "+percent(field.dy):"—"],
      ["roll",field?field.scale.toFixed(4)+"×   "+field.degrees.toFixed(2)+"°":"—"],
      ["coverage",field?field.n+" / "+field.matches:"—"]
    ];
    $("stats").replaceChildren();
    for(const [key,value] of pairs){
      const dt=document.createElement("dt"),dd=document.createElement("dd");
      dt.textContent=t(key);dd.textContent=value;
      $("stats").append(dt,dd);
    }
    plot(row,shot);
    ruler();
  }
  function suggest(){
    const a=$("cut-in").valueAsNumber,b=$("cut-out").valueAsNumber;
    const ok=Number.isInteger(a) && Number.isInteger(b) && a>=0 && b<=frames && b-a>=2 &&
      findShot(a)===findShot(b-1) && rows.slice(a,b).every(usable);
    $("command").textContent=ok?'python3 "$SKILL/scripts/study.py" rebuild study.json --start '+a+" --end "+b+" --out take":t("selectError");
  }
  function choose(s){
    $("cut-in").value=s.start;$("cut-out").value=s.end;
    display(s.start);suggest();
  }
  function render(){
    document.documentElement.lang=lang?"en":"zh-CN";
    $("language").textContent=lang?"中文":"EN";
    document.querySelectorAll("[data-t]").forEach(el=>{el.textContent=t(el.dataset.t);});
    $("spec").textContent=frames+" f  /  "+fps+" fps  /  "+w+" × "+h+" "+t("unit");
    $("file-note").textContent=t(sourceURL?"ready":"local");
    $("blind").textContent=t(tracking.color?"blind":"untracked");
    $("take").hidden=!tracking.color;
    $("shots").replaceChildren();
    shots.forEach((s,i)=>{
      const node=document.createElement("button");
      node.className="item"; node.dataset.i=i;
      node.innerHTML="<b></b><span></span><div class='colors'></div><span></span><span></span>";
      const [name,span,pal,attack,coverage]=node.children;
      name.textContent=t("name")+" "+String(i+1).padStart(2,"0");
      span.textContent=s.start+"–"+(s.end-1)+" · "+s.seconds.toFixed(2)+"s";
      palette(pal,s.palette,false);
      attack.title=t("offset");
      attack.textContent=s.nearestAttack?t("onset")+" "+format(s.nearestAttack.offset)+"f":"—";
      coverage.textContent=tracking.color?s.matches.reduce((n,[a,b])=>n+b-a,0)+" "+t("active"):s.fieldPairs+" / "+(s.end-s.start-1);
      node.onclick=()=>choose(s);
      $("shots").append(node);
    });
    active=-1; display(frame,false);suggest();
  }
  slider.max=frames-1;
  slider.oninput=()=>display(+slider.value);
  $("prev").onclick=()=>display(frame-1);
  $("next").onclick=()=>display(frame+1);
  $("cut-in").oninput=$("cut-out").oninput=suggest;
  $("language").onclick=()=>{lang=1-lang;render();};
  $("wave").onpointerdown=e=>{
    const rect=$("wave").getBoundingClientRect();
    display(Math.floor((e.clientX-rect.left)/rect.width*frames));
  };
  $("file").onchange=()=>{
    const file=$("file").files[0];
    if(!file)return;
    if(sourceURL)URL.revokeObjectURL(sourceURL);
    sourceURL=URL.createObjectURL(file);
    video.hidden=false;
    video.src=sourceURL;
  };
  video.onloadedmetadata=()=>{
    $("file-note").textContent=t(Math.abs(video.duration-frames/fps)>.15?"wrong":"ready");
    display(frame);
  };
  video.onerror=()=>{$("file-note").textContent=t("fail");video.hidden=true;};
  video.ontimeupdate=()=>{if(!video.paused)display(Math.floor(video.currentTime*fps),false);};
  video.onseeked=()=>{if(!video.seeking)display(Math.floor(video.currentTime*fps),false);};
  window.addEventListener("resize",ruler);
  render();
  choose(shots[0]);
})();

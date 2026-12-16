/* All previews run the same drawing functions as the export. */
(() => {
  "use strict";
  const {catalog,tracks}=MD_LIBRARY;
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const stamp=(n,fps=30)=>{
    const pair=k=>String(k).padStart(2,"0");
    return [Math.floor(n/(fps*60)),Math.floor(n/fps)%60,n%fps].map(pair).join(":");
  };
  // Same role selection and glyph checks as typebook.attach. Never mix two families in one line.
  function types(item) {
    const {pairs,faces}=MD_LIBRARY.typebook;
    const pair=item.typePair??item.id, spec=pairs[pair], lettering={pair};
    const roles={}, fonts=[], missing=[];
    if(spec)for(const [role,value] of [["display",item.title],["sans",item.subtitle]]){
      if(!value)continue;
      const han=Array.from(value).some(c=>c.codePointAt(0)>=0x2e80);
      const key=item.overrides?.[role]||spec[role][han?"han":"latin"];
      const required=role==="display" && item.id==="press"?value+" "+value.toUpperCase():value;
      if(MD_TYPE.unavailable || !MD_TYPE.covers(key,required)){
        const chars=Array.from(new Set([...required].filter(c=>!MD_TYPE.covers(key,c)))).join("");
        missing.push({role,key,chars});
        continue;
      }
      const face=faces[key];
      roles[role]=key;
      lettering[role]={weight:face.weight,tracking:item.spacing?.[role]??spec[role].tracking[han?0:1]};
      let entry=fonts.find(f=>f.id===key);
      if(!entry){entry={id:key,roles:[]};fonts.push(entry);}
      entry.roles.push(role);
    }
    return {roles,fonts,lettering,missing};
  }
  let gl;
  function available(id){
    if(id!=="resonance"&&id!=="fx.filaments")return true;
    if(gl==null){
      const ctx=document.createElement("canvas").getContext("webgl2");
      gl=!!ctx;
      ctx?.getExtension("WEBGL_lose_context")?.loseContext();
    }
    return gl;
  }
  // A rapid style change can reuse a canvas before the previous fonts arrive.
  const liveStage=new WeakMap();
  function scene(canvas,item,tall,short=540){
    const look=item.kind==="looks";
    const width=tall?short:short*16/9,height=tall?short*16/9:short;
    canvas.width=width;canvas.height=height;
    const frames=look?120:catalog.timing.frames;
    const plan={width,height,fps:30,style:look?item.id:item.style,
      title:item.title,subtitle:item.subtitle,shots:[{id:item.id,frames}]};
    if(look){
      const {fonts,lettering}=types(item);
      if(fonts.length)Object.assign(plan,{fonts,lettering});
    }
    const score=tracks[look?"look-"+item.id:item.score];
    const stage=new MD.Stage(canvas,plan,score.peaks);
    const paint=(look?MD.looks:MD_DEMOS).get(item.id);
    const draw=n=>stage.draw(MD.clamp(Math.round(n),0,frames-1),paint);
    let pending;
    if(MD_LIBRARY.media.online){
      liveStage.set(canvas,stage);
      const fonts=(plan.fonts||[]).map(({id})=>
        MD_LIBRARY.typebook.faces[id].weight+" 16px "+MD_TYPE.stack(id));
      if(fonts.some(font=>!document.fonts.check(font))){
        canvas.setAttribute("aria-busy","true");
        pending=Promise.all(fonts.map(font=>document.fonts.load(font))).then(loaded=>{
          if(!loaded.every(matches=>matches.length))return false;
          if(liveStage.get(canvas)===stage && canvas.isConnected)draw(stage.frame);
          return true;
        },()=>false).finally(()=>{
          if(liveStage.get(canvas)===stage)canvas.removeAttribute("aria-busy");
        });
      }else canvas.removeAttribute("aria-busy");
    }
    return {draw,stage,score,frames,pending};
  }

  let rollover=()=>{};
  function haltPreview(){rollover();rollover=()=>{};}
  function card(button,item,tall){
    const canvas=button.querySelector("canvas");
    const player=scene(canvas,item,tall,tall?252:324);
    const poster=item.poster??(item.kind==="looks"?86:46);
    player.draw(poster);
    let request=0;
    const stop=()=>{
      if(request){
        cancelAnimationFrame(request);
        request=0;
        player.draw(poster);
      }
    };
    button.addEventListener("pointerenter",event=>{
      if(event.pointerType==="touch" || reduce.matches)return;
      haltPreview();rollover=stop;
      const start=performance.now();
      let last=-1;
      const frame=now=>{
        if(!button.isConnected)return stop();
        const n=Math.floor((now-start)*.03);
        if(n>=player.frames)return stop();
        if(n!==last)player.draw(n);
        last=n;
        request=requestAnimationFrame(frame);
      };
      request=requestAnimationFrame(frame);
    });
    button.addEventListener("pointerleave",stop);
    return player;
  }

  function inspect(root,item,tall,ui){
    const canvas=root.querySelector(".viewer canvas");
    const player=scene(canvas,item,tall,720);
    const score=new Audio(player.score.src);
    score.preload="auto";
    const bar=root.querySelector(".position"),counter=root.querySelector(".timecode");
    const go=root.querySelector(".go"),sound=root.querySelector(".volume");
    const {text,icon,notice}=ui;
    let muted=true,playing=false,request=0,start=0,generation=0;
    const last=player.frames-1;
    bar.max=last;
    const state=()=>{
      const playLabel=playing?text("暂停","Pause"):text("播放","Play");
      go.setAttribute("aria-label",playLabel);go.title=playLabel;
      go.innerHTML=icon(playing?"pause":"play");
      const label=muted?text("打开声音","Enable audio"):text("静音","Mute");
      sound.setAttribute("aria-label",label);sound.title=label;
      sound.innerHTML=icon(muted?"mute":"sound");
      sound.setAttribute("aria-pressed",String(!muted));
    };
    const show=n=>{
      n=MD.clamp(Math.round(n),0,last);
      if(player.stage.frame!==n)player.draw(n);
      ui.reference?.draw(n);
      counter.textContent=stamp(n)+" / "+stamp(last);
      bar.value=String(n);
      bar.setAttribute("aria-valuetext",stamp(n));
      bar.style.setProperty("--played",100*n/last+"%");
    };
    const pause=()=>{
      playing=false;generation++;
      cancelAnimationFrame(request);score.pause();state();
    };
    const tick=()=>{
      if(!playing)return;
      const t=muted?(performance.now()-start)*.001:score.currentTime;
      const frame=Math.floor(t*30);
      show(frame);
      if(frame>last || (!muted&&score.ended)){show(last);pause();return;}
      request=requestAnimationFrame(tick);
    };
    const play=async ()=>{
      if(playing){pause();return;}
      if(player.stage.frame>=last)show(0);
      const current=++generation;
      playing=true;
      state();
      start=performance.now()-player.stage.frame*1000/30;
      if(!muted) {
        try{
          score.currentTime=player.stage.frame/30;
          await score.play();
        }catch(error){
          if(current!==generation)return;
          pause();notice(error.message);return;
        }
      }
      if(current===generation)tick();
    };
    const step=d=>{pause();show(player.stage.frame+d);};
    go.onclick=play;
    canvas.onclick=play;
    bar.oninput=()=>{pause();show(Number(bar.value));};
    root.querySelector(".back").onclick=()=>step(-1);
    root.querySelector(".next").onclick=()=>step(1);
    root.querySelector(".reset").onclick=()=>{pause();show(0);play();};
    const still=root.querySelector(".still");
    still.disabled=!!player.pending;
    player.pending?.then(ok=>{
      if(liveStage.get(canvas)!==player.stage||!canvas.isConnected)return;
      still.disabled=!ok;
      if(!ok)notice(text("字体未加载，暂时无法导出 PNG。请刷新重试。","Font unavailable. Reload before exporting a PNG."));
    });
    still.onclick=()=>{
      pause();
      const output=document.createElement("canvas");
      const full=scene(output,item,tall,1080);
      full.draw(player.stage.frame);
      const a=document.createElement("a");
      a.href=output.toDataURL("image/png");
      a.download=item.id+"-"+player.stage.frame+".png";
      a.click();
    };
    sound.onclick=()=>{
      const wasPlaying=playing;
      pause();muted=!muted;state();
      if(wasPlaying || !muted)play();
    };
    const key=e=>{
      if(e.target.matches("input,textarea,select") || e.ctrlKey || e.metaKey || e.altKey)return;
      if(e.key===" " && e.target.tagName!=="BUTTON"){e.preventDefault();play();}
      if(e.key==="ArrowLeft" || e.key==="ArrowRight"){
        e.preventDefault();step(e.key==="ArrowLeft"?-1:1);
      }
    };
    root.addEventListener("keydown",key);
    show(ui.frame??(reduce.matches?(item.poster??46):0));
    state();
    if(ui.frame==null&&!reduce.matches)play();
    return {pause,step,get frame(){return player.stage.frame;},clear(){
      pause();score.removeAttribute("src");score.load();
      root.removeEventListener("keydown",key);
    }};
  }
  globalThis.MDPlayer={stamp,card,inspect,scene,haltPreview,types,available};
})();

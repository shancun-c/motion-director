/* Motion Director · screening room and working library */
(() => {
  "use strict";
  const {catalog,styles,sounds,media}=MD_LIBRARY;
  const online=media.online;
  const $=selector=>document.querySelector(selector);
  const page=$("#page"),dialog=$("#detail"),status=$("#status"),tabs=$("#tabs");
  const h=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const q=value=>"'"+String(value).replaceAll("'","'\\''")+"'";
  const icon=id=>'<svg class="icon" aria-hidden="true" focusable="false"><use href="#i-'+id+'"/></svg>';
  const count=n=>String(n).padStart(2,"0");
  const filters={looks:"",library:"",sounds:""};
  const formats={looks:false,library:false};
  const copy={title:"",subtitle:""};
  const first=media.films.length?"films":"looks";
  function startLite(){
    const requested=new URLSearchParams(location.search).get("quality");
    if(requested==="hd"||requested==="lite")return requested==="lite";
    const network=navigator.connection;
    // A short script transfer can be much faster than a sustained movie download.
    if(network?.saveData || (network?.downlink>0 && network.downlink<6))return true;
    // Reuse a same-origin transfer. Ignore cache hits and avoid a separate speed test.
    const url=new URL("program.js",document.baseURI).href;
    const script=performance.getEntriesByType?.("resource").find(r=>r.name.split("?")[0]===url);
    if(script?.transferSize>16384 && script.encodedBodySize>0 && script.responseStart>0){
      const ms=script.responseEnd-script.responseStart;
      return ms>0 && script.encodedBodySize*8/ms<6000;
    }
    return false;
  }
  let preferLite=online && location.protocol!=="file:" && startLite();
  const cover={"type.mask":53,"type.stagger":52,"type.track":39,"type.reel":64,
    "cut.iris":33,"cut.shutters":37,"cut.match":22,"camera.dolly":35,"camera.parallax":48,
    "chart.trace":88,"chart.waterfall":82,"chart.bracket":75,"chart.units":66,
    "ui.cursor":49,"ui.waveform":37,"ui.picker":68,"ui.trim":62,"shape.pen":56,
    "shape.fold":75,"shape.morph":31,"fx.gather":59,"audio.pulse":34,"audio.reeds":42};
  let locale="zh",tab=null,search="",version=0,filmIndex=0,focus=null,deck=null,voice=null;
  if(online && new URLSearchParams(location.search).get("lang")==="en")locale="en";
  let timer=0,currentCard=null,noticeTimer=0;
  const text=(zh,en)=>locale==="zh"?zh:en;
  const name=item=>text(item.zh,item.name);
  const short=item=>text(item.detail,item.description);
  const menu=()=>[
    ...(media.films.length?[["films",text("放映室","Films"),media.films.length]]:[]),
    ["looks",text("视觉风格","Styles"),Object.keys(styles).length],
    ["type",text("试字","Type"),Object.keys(MD_LIBRARY.typebook.faces).length],
    ["library",text("动效库","Motion"),catalog.components.length],
    ["sounds",text("声音","Sounds"),sounds.length]
  ];
  function notice(message){
    (dialog.open?dialog:document.body).append(status);
    clearTimeout(noticeTimer);status.textContent=message;status.classList.add("show");
    noticeTimer=setTimeout(()=>status.classList.remove("show"),2600);
  }
  async function copyText(value){
    try{
      await navigator.clipboard.writeText(value);
    }catch{
      const area=document.createElement("textarea");
      area.className="scratch";area.value=value;
      (dialog.open?dialog:document.body).append(area);
      area.select();
      let copied=false;
      try{copied=document.execCommand("copy");}catch{}
      if(!copied){
        area.className="fallback";area.select();
        area.onblur=()=>area.remove();return;
      }
      area.remove();
    }
    notice(text("已复制","Copied"));
  }
  const button=(cls,label,graphic)=>'<button type="button" class="'+cls+'" title="'+h(label)+
    '" aria-label="'+h(label)+'">'+icon(graphic)+'</button>';
  const swatches=t=>[t.paper,t.ink,t.accent,t.second].map(color=>
    '<i title="'+color+'" style="background:'+color+'"></i>').join("");
  const shape=tall=>tall?"9:16":"16:9";
  const switcher=(tall,cls="")=>'<div class="switch '+cls+'" role="group" aria-label="'+text("画幅","Aspect ratio")+'">'+
    [false,true].map(v=>'<button data-tall="'+v+'" aria-pressed="'+(v===tall)+'">'+shape(v)+'</button>').join("")+'</div>';
  function header(){
    document.documentElement.lang=text("zh-Hans","en");
    tabs.setAttribute("aria-label",text("目录","Sections"));
    tabs.innerHTML=menu().map(([id,title,n])=>'<a href="#'+id+'"'+(id===tab?' aria-current="page"':"")+
      '>'+title+' <small>'+count(n)+'</small></a>').join("");
    const lang=$("#language");
    lang.textContent=text("EN","中文");
    lang.lang=text("en","zh-Hans");
    lang.title=text("Switch to English","切换到中文");
  }
  function headline(zh,en,no,aside=""){
    return '<section class="heading"><div><span class="kicker">'+no+'</span><h1>'+text(zh,en)+'</h1></div>'+aside+'</section>';
  }
  function monitor(label){
    return '<div class="monitor"><div class="viewer"><canvas aria-label="'+h(label)+
      '"></canvas></div><div class="transport">'+button("go",text("播放","Play"),"play")+
      button("back",text("上一帧","Previous frame"),"step")+button("next",text("下一帧","Next frame"),"step")+
      '<input type="range" min="0" value="0" step="1" class="position" aria-label="'+text("定位帧","Frame")+'">'+
      '<output class="timecode"></output>'+button("volume",text("声音","Audio"),"mute")+button("reset",text("重播","Replay"),"reset")+
      '</div></div>';
  }
  const glNeeded=()=>text("这个画面需要 WebGL 2","This scene needs WebGL 2");
  function stopMedia(){
    clearTimeout(timer);
    MDPlayer.haltPreview();
    deck?.clear();deck=null;
    voice?.pause();voice=null;
    const video=page.querySelector("video");
    video?.pause();
    if(online && video){
      video.onerror=null;
      video.removeAttribute("src");
      video.load();
    }
  }
  function items(section){
    if(section==="looks")return Object.entries(styles).map(([id,props])=>{
      const t=MD.styles.get(id);
      return {kind:section,id,...props,name:t.name,zh:t.zh,description:t.idea,detail:t.concept,
        title:copy.title||props.title,subtitle:copy.subtitle||(copy.title?"":props.subtitle)};
    });
    return catalog.components.map(item=>({...item,kind:"library",
      title:text(item.title,item.english),poster:cover[item.id]}));
  }
  function displayGrid(){
    const grid=$("#grid");
    if(!grid)return;
    MDPlayer.haltPreview();
    const looks=tab==="looks", tall=formats[tab];
    const words=search.trim().toLowerCase().split(/\s+/);
    const list=items(tab).filter(entry=>{
      if(looks)return true;
      const group=entry.id.split(".")[0];
      const full=[entry.id,entry.name,entry.zh,entry.tags,entry.detail,entry.description,entry.style,
        ...entry.required,...entry.optional,...Object.values(catalog.groups[group])].join(" ").toLowerCase();
      return (!filters.library || group===filters.library) && words.every(query=>full.includes(query));
    });
    grid.className="grid "+(looks?"styles":"effects")+(tall?" tall":"");
    grid.innerHTML=list.map(item=>{
      const detail=looks?'<span class="swatches" aria-hidden="true">'+swatches(MD.styles.get(item.id))+'</span>':
        '<span class="ref">'+h(item.id)+'</span>';
      return '<a class="tile" href="#'+tab+'/'+item.id+'"><span class="art"><canvas aria-hidden="true"></canvas>'+
        '<i class="open">'+icon("link")+'</i></span><span class="caption"><strong>'+h(name(item))+'</strong>'+
        detail+'</span></a>';
    }).join("");
    if(!list.length){
      grid.innerHTML='<div class="empty"><p>'+text("没有匹配的动效","No matching motions")+'</p>'+
        '<button class="underline" id="clear">'+text("清除筛选","Clear filters")+'</button></div>';
      $("#clear").onclick=()=>{filters.library="";search="";browse();};
    }
    grid.querySelectorAll(".tile").forEach((button,i)=>{
      const item=list[i];
      if(!MDPlayer.available(item.id)){
        button.removeAttribute("href");
        button.querySelector(".art").innerHTML='<span class="no-gl">'+glNeeded()+'</span>';
        return;
      }
      MDPlayer.card(button,item,tall);
      if(looks&&MDPlayer.types(item).missing.length){
        const warning=document.createElement("small");
        warning.textContent=text("含系统字体","Uses system type");
        button.querySelector(".caption").append(warning);
      }
    });
    const results=$("#results");
    if(results)results.textContent=count(list.length);
  }
  function filterBar(groups){
    const all=[["",text("全部","All")],...Object.entries(groups).map(([id,t])=>[id,name(t)])];
    return '<div class="filters" role="group" aria-label="'+text("类别","Category")+'">'+all.map(([id,label])=>
      '<button data-filter="'+id+'" aria-pressed="'+(filters[tab]===id)+'">'+label+'</button>').join("")+'</div>';
  }
  function connectFilters(next){
    page.querySelectorAll("[data-filter]").forEach(node=>{
      node.onclick=()=>{
        filters[tab]=node.dataset.filter;
        page.querySelectorAll("[data-filter]").forEach(x=>x.setAttribute("aria-pressed",String(x===node)));
        next();
      };
    });
  }
  function browse(){
    const looks=tab==="looks";
    const switchHTML=switcher(formats[tab],"on-page");
    if(looks){
      page.innerHTML=headline("视觉风格","Style studies",text("方向试排","TYPE TEST"),switchHTML)+
        '<div class="tools titles"><label>'+text("主标题","Title")+'<input id="copy" type="text" maxlength="80" value="'+h(copy.title)+
        '" placeholder="'+text("输入同一标题比较各个风格","Test a title across all styles")+'"></label>'+
        '<label>'+text("副标题","Subtitle")+'<input id="sub" type="text" maxlength="70" value="'+h(copy.subtitle)+
        '" placeholder="'+text("选填","Optional")+'"></label>'+
        '<button class="bare" id="restore">'+icon("reset")+text("还原","Reset")+'</button></div><section id="grid"></section>';
      const update=e=>{
        if(e?.isComposing)return;
        copy.title=$("#copy").value.trim();
        copy.subtitle=$("#sub").value.trim();
        clearTimeout(timer); timer=setTimeout(displayGrid,110);
      };
      for(const id of ["#copy","#sub"]){
        $(id).oninput=update;
        $(id).oncompositionend=update;
      }
      $("#restore").onclick=()=>{copy.title="";copy.subtitle="";browse();};
    }else{
      const placeholder=text("按功能、名称或参数查找","Search by motion, name or parameter");
      page.innerHTML=headline("动效库","Motion library",text("组件检索","COMPONENTS"),
        '<div class="search-tools"><label class="search">'+icon("search")+
        '<input id="search" type="search" aria-label="'+placeholder+'" placeholder="'+placeholder+'" value="'+h(search)+
        '"><output id="results" aria-live="polite"></output></label>'+switchHTML+'</div>')+
        filterBar(catalog.groups)+'<section id="grid"></section>';
      $("#search").oninput=e=>{
        if(!e.isComposing){search=e.target.value;displayGrid();}
      };
      connectFilters(displayGrid);
    }
    page.querySelectorAll("[data-tall]").forEach(node=>node.onclick=()=>{
      formats[tab]=node.dataset.tall==="true";
      page.querySelectorAll("[data-tall]").forEach(n=>n.setAttribute("aria-pressed",String(n===node)));
      displayGrid();
    });
    displayGrid();
  }

  function linksFor(item,tall){
    const look=item.kind==="looks";
    const lang=!look&&locale!=="zh"?" --lang "+locale:"";
    const title=look?" --title "+q(item.title)+" --subtitle "+q(item.subtitle):"";
    const cmd='python3 "$SKILL/scripts/'+(look?'studio.py" new shot --style ':'library.py" new ')+
      item.id+(look?"":" shot")+lang+title+(tall?" --portrait":"");
    const prompt=look?text(
      "用 $motion-director 的 "+item.id+" 风格制作 "+shape(tall)+" 片头。主标题「"+item.title+"」"+
      (item.subtitle?"，副标题「"+item.subtitle+"」":"")+"。先给我看真实样帧，再提供可编辑工程。",
      "Use $motion-director to design a "+shape(tall)+" "+item.id+" title for “"+item.title+"”"+
      (item.subtitle?" with subtitle “"+item.subtitle+"”":"")+". Show rendered frames first and keep the source editable."):
      text("用 $motion-director 单独制作一个 "+shape(tall)+" 的 "+item.id+" 动效。给我可拖动预览、参数说明和可编辑工程。",
        "Use $motion-director to make a "+shape(tall)+" "+item.id+" shot. Include a seekable preview, parameter notes and source.");
    return {cmd,prompt};
  }
  function showDetail(id,orient=formats[tab]){
    const item=items(tab).find(x=>x.id===id);
    if(!item){location.hash=tab;return;}
    if(!MDPlayer.available(id)){notice(glNeeded());location.hash=tab;return;}
    MDPlayer.haltPreview();
    deck?.clear();
    const tall=orient,look=tab==="looks",t=MD.styles.get(look?id:item.style);
    const {cmd,prompt}=linksFor(item,tall);
    const help=text("复制调用语","Copy prompt"),code=text("复制命令","Copy command");
    const section=(label,body)=>'<div><dt>'+label+'</dt><dd>'+h(body)+'</dd></div>';
    const info=look?[
      section(text("用字","Type"),MDTypography.summary(item,text)),
      section(text("构图","Layout"),text(t.layout,t.grid)),
      section(text("运动","Motion"),text(t.rhythm,t.motion)),
      section(text("转场","Transition"),text(t.transition,t.cut)),
      section(text("声音","Sound"),text(t.audio,t.sound))
    ].join(""):[
      section(text("必填","Required"),item.required.join(", ")||text("默认读取工程包络或画布","Project peaks or stage defaults")),
      section(text("选填","Optional"),item.optional.join(", ")),
      section(text("组件实现","Source"),item.source),
    ].join("");
    const proof=look&&!copy.title&&!copy.subtitle&&media.looks[id]?.[tall?"tall":"wide"];
    const movie=proof?.movie||proof;
    focus={id,tall};
    if(!dialog.open)currentCard=document.activeElement;
    dialog.className=tall?"vertical":"";
    dialog.innerHTML='<div class="dbar"><span class="ref">'+h(id)+'</span>'+switcher(tall)+
      button("close",text("关闭","Close"),"close")+'</div>'+
      '<div class="detail-body">'+monitor(name(item))+'<div class="notes"><h2 id="detail-title">'+h(name(item))+'</h2><p>'+h(short(item))+'</p>'+
      (look?'<div class="palette">'+[t.paper,t.ink,t.accent,t.second].map(a=>'<button data-color="'+a+
        '" title="'+text("复制颜色","Copy color")+'"><i style="background:'+a+'"></i>'+a+'</button>').join("")+'</div>':"")+
      '<dl class="'+(look?'':'parameters')+'">'+info+'</dl><div class="action-row">'+
      '<button id="prompt" class="dark">'+icon("copy")+help+'</button>'+
      '<button class="still bare">'+icon("save")+'PNG</button>'+
      (look?'<a id="proof-type" class="bare" href="#type/'+item.id+'">'+text("在这一帧试字","Try other type")+icon("link")+'</a>':"")+
      (movie?'<a href="'+h(movie)+'" target="_blank" rel="noopener">'+icon("link")+'MP4</a>':"")+
      (proof?.source?'<a href="'+h(proof.source)+'" download>'+icon("save")+text("源码包","Source ZIP")+'</a>':"")+
      (proof?.review?'<a href="'+h(proof.review)+'" target="_blank" rel="noopener">'+icon("link")+text("审片台","Review")+'</a>':"")+
      '</div><details><summary>'+text("工程命令与示例","Project command and example")+'</summary>'+
      '<pre>'+h(cmd)+'</pre><button id="command" class="bare">'+icon("copy")+code+'</button>'+
      (item.code?'<pre class="source" tabindex="0">'+h(item.code)+'</pre><button id="source" class="bare">'+icon("copy")+
        text("复制代码","Copy JS")+'</button>':'<p class="font-list">'+h(MDTypography.summary(item,text))+'</p>')+
      '</details></div></div>';
    if(!dialog.open)dialog.showModal();
    document.body.classList.add("reading");
    dialog.scrollTop=0;
    const close=dialog.querySelector(".close");
    close.onclick=()=>{location.hash=tab;};
    close.focus({preventScroll:true});
    dialog.querySelectorAll("[data-tall]").forEach(btn=>btn.onclick=()=>{
      const next=btn.dataset.tall==="true";
      if(next!==tall)showDetail(id,next);
    });
    dialog.querySelectorAll("[data-color]").forEach(b=>b.onclick=()=>copyText(b.dataset.color));
    $("#prompt").onclick=()=>copyText(prompt);
    $("#command").onclick=()=>copyText(cmd);
    if(item.code)$("#source").onclick=()=>copyText(item.code);
    deck=MDPlayer.inspect(dialog,item,tall,{text,icon,notice});
    if(look)$("#proof-type").onclick=()=>MDTypography.set(item,tall,deck.frame);
  }
  function closeDetail(){
    if(!dialog.open)return;
    deck?.clear();deck=null;
    document.body.append(status);
    dialog.close();dialog.innerHTML="";focus=null;
    document.body.classList.remove("reading");
    if(currentCard?.isConnected)currentCard.focus({preventScroll:true});
  }
  dialog.addEventListener("cancel",e=>{e.preventDefault();location.hash=tab;});
  dialog.addEventListener("click",e=>{
    if(e.target===dialog){
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) location.hash=tab;
    }
  });

  function soundRows(){
    voice?.pause();voice=null;
    const rows=sounds.filter(v=>!filters.sounds || v.group===filters.sounds);
    const wave=peaks=>'<svg viewBox="0 0 '+peaks.length*4+' 54" preserveAspectRatio="none" aria-hidden="true"><path d="'+
      peaks.map((v,i)=>"M"+(4*i+2)+" "+(26-Math.sqrt(v)*25).toFixed(1)+"v"+(Math.sqrt(v)*50+2).toFixed(1)).join("")+
      '" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>';
    $("#bank").innerHTML=rows.map(entry=>'<article class="cue">'+
      '<button class="audition" aria-label="'+h(text("播放","Play")+" "+name(entry))+'">'+icon("play")+'</button>'+
      '<div class="cue-id"><strong>'+h(name(entry))+'</strong><small class="ref">'+h(entry.id)+'</small></div>'+
      '<div class="wave">'+wave(entry.peaks)+'<span>'+wave(entry.peaks)+'</span><input type="range" min="0" max="1000" value="0" step="1" aria-label="'+
        h(text("试听定位","Seek")+" "+name(entry))+'"></div>'+
      '<span class="cue-length">'+entry.seconds.toFixed(2)+' s</span>'+
      button("event",text("复制声音事件","Copy event"),"copy")+
      '<a download href="'+h(entry.src)+'" aria-label="'+h(text("下载","Download")+" "+name(entry))+'">'+icon("save")+
      '<span>WAV</span></a></article>').join("");
    page.querySelectorAll(".cue").forEach((row,i)=>{
      const sound=rows[i];
      const toggle=row.querySelector(".audition"),bar=row.querySelector("input");
      const file=new Audio();file.preload="none";file.src=sound.src;
      const draw=()=>{
        const time=file.ended?0:file.currentTime/sound.seconds;
        row.querySelector(".wave").style.setProperty("--at",time*100+"%");
        bar.value=String(Math.round(time*1000));
        if(!file.paused)requestAnimationFrame(draw);
      };
      const state=()=>{
        const on=!file.paused;
        row.classList.toggle("playing",on);
        toggle.innerHTML=icon(on?"pause":"play");
        toggle.setAttribute("aria-label",(on?text("暂停","Pause"):text("播放","Play"))+" "+name(sound));
      };
      file.onplay=()=>{state();draw();};
      file.onpause=state;
      file.onended=()=>{state();draw();};
      const play=()=>{
        if(voice!==file)voice?.pause();
        voice=file;
        file.play().catch(e=>{if(e.name!=="AbortError")notice(e.message);});
      };
      toggle.onclick=()=>{if(file.paused)play();else file.pause();};
      bar.oninput=()=>{
        file.currentTime=Number(bar.value)/1000*sound.seconds;
        row.querySelector(".wave").style.setProperty("--at",Number(bar.value)/10+"%");
      };
      bar.onchange=play;
      row.querySelector(".event").onclick=()=>copyText(JSON.stringify({at:0,sound:sound.id,gainDb:sound.gainDb}));
    });
  }
  function soundBank(){
    const groups={ui:{zh:"操作",name:"Interface"},transition:{zh:"转场",name:"Transitions"},
      foley:{zh:"拟音",name:"Foley"},rhythm:{zh:"节奏",name:"Rhythm"},instrument:{zh:"乐器",name:"Instruments"}};
    page.innerHTML=headline("声音","Sound bank",text("合成音色","SYNTHESIZED"),
      '<span class="audio-meta">48 kHz &nbsp; / &nbsp; 16 bit &nbsp; / &nbsp; '+text("立体声","STEREO")+'</span>')+
      filterBar(groups)+'<section id="bank"></section>';
    connectFilters(soundRows);soundRows();
  }

  function resources(){
    if(!media.resources?.length)return "";
    return '<section class="extras">'+media.resources.map(item=>
      '<a target="_blank" rel="noopener" href="'+h(item.file)+'"><strong>'+h(name(item))+icon("link")+
      '</strong><span>'+h(short(item))+'</span></a>').join("")+'</section>';
  }

  function notebook(film,view){
    const links=(film.components||[]).map(id=>{
      const effect=catalog.components.find(item=>item.id===id);
      return '<a href="#library/'+id+'">'+h(name(effect))+icon("right")+'</a>';
    });
    if(!view.notes?.length && !links.length)return "";
    const entries=(view.notes||[]).map(item=>
      '<button type="button" data-note="'+item.frame+'"><span class="slice"><img '+(online?'loading="lazy" ':'')+'src="'+h(item.image)+
      '" alt=""><small>F'+String(item.frame).padStart(3,"0")+'</small></span><strong>'+h(name(item))+
      '</strong><span>'+h(short(item))+'</span></button>');
    return '<section class="notebook"><div class="film-label"><h2>'+text("导演手记","Director’s notes")+'</h2>'+
      (entries.length?'<span>'+text("点选下图，暂停到对应时刻","Select an image to cue the film")+'</span>':"")+
      '</div><div class="entries'+(view.height>view.width?' upright':'')+'">'+entries.join("")+'</div>'+
      (links.length?'<div class="film-links"><b>'+text("片中动效","Moves in this film")+'</b>'+links.join("")+'</div>':"")+
      '</section>';
  }

  function filmTitle(film,lang,tag){
    const id=film.titleFonts?.[lang],value=lang==="zh"?film.zh:film.name;
    const face=id&&!MD_TYPE.unavailable?MD_LIBRARY.typebook.faces[id]:null;
    const style=face?' data-face="'+h(id)+'" style="font-family:'+h(online?'"MD_title_'+id+'"':MD_TYPE.stack(id))+
      ';font-weight:'+face.weight+'"':"";
    return '<'+tag+' lang="'+(lang==="zh"?"zh-Hans":"en")+'"'+style+'>'+h(value)+'</'+tag+'>';
  }

  function screen(resume){
    const list=media.films,film=list[filmIndex];
    const view=film.versions[version];
    const isTall=view.width<view.height;
    const secs=view.frames/view.fps;
    const gcd=(a,b)=>b===0?a:gcd(b,a%b);
    const ratio=v=>name(v)||[v.width,v.height].map(n=>n/gcd(v.width,v.height)).join(":");
    const stream=()=>online && view.lite && preferLite?view.lite:view;
    const metrics=()=>stream().width+" × "+stream().height+" &nbsp;·&nbsp; "+view.fps+" fps &nbsp;·&nbsp; "+secs+" s";
    const quality=online && view.lite?
      '<div class="quality" role="group" aria-label="'+text("播放清晰度","Playback quality")+'">'+
      '<button data-quality="lite" aria-pressed="'+preferLite+'">'+text("流畅","Lite")+'</button>'+
      '<button data-quality="hd" aria-pressed="'+!preferLite+'">'+text("高清","HD")+'</button></div>':"";
    const choices=film.versions.length===1?"":
      '<div class="switch" role="group" aria-label="'+text("版本","Version")+'">'+film.versions.map((v,i)=>
        '<button data-version="'+i+'" aria-pressed="'+(i===version)+'">'+h(ratio(v))+'</button>').join("")+'</div>';
    const titles={review:text("审片台","Review"),sheet:text("关键帧","Stills"),compare:text("对照","Compare"),
      recheck:text("复查","Recheck"),audition:text("分轨试听","Audio desk"),
      preview:text("预览工程","Preview"),source:text("源码包","Source ZIP"),log:text("修正记录","Log")};
    const nav='<div class="film-switches">'+button("earlier",text("上一部","Previous film"),"left")+
      button("later",text("下一部","Next film"),"right")+'</div>';
    const webLinks=online?'<a href="'+h(online.repo)+'" target="_blank" rel="noopener">GitHub'+icon("link")+'</a>'+
      '<a href="'+h(online.release)+'" target="_blank" rel="noopener">'+text("原片与下载","Originals & downloads")+icon("link")+'</a>':"";
    page.innerHTML='<section class="cinema"><div class="screenbox">'+
      '<div class="screen'+(isTall?' vertical-film':'')+'"><video playsinline preload="none" aria-label="'+
      h(name(film))+'" poster="'+h(view.poster)+'" src="'+h(stream().movie)+'"></video>'+
      '<button class="start-film" aria-label="'+h(text("播放","Play")+" "+name(film))+'">'+icon("play")+'</button></div>'+
      '<div class="chapters">'+(view.chapters||[]).map((part,i)=>{
        const next=view.chapters[i+1]?.frame??view.frames;
        return '<button data-frame="'+part.frame+'" style="flex-grow:'+(next-part.frame)+'"><span class="rule"></span><span>'+
          h(name(part))+'</span></button>';
      }).join("")+'</div></div>'+
      '<div class="film-info"><div class="strip-head"><span class="kicker">'+count(filmIndex+1)+' / '+count(list.length)+
      '</span><span>'+h(text(film.category,film.genre))+'</span></div><div class="synopsis">'+filmTitle(film,locale,"h1")+
      (film.name!==film.zh?filmTitle(film,text("en","zh"),"i"):"")+'<p>'+h(short(film))+'</p></div>'+
      '<div class="access"><div class="metrics"><span>'+metrics()+'</span>'+quality+'</div><div class="action-row"><a class="dark" href="'+h(stream().movie)+
      '" target="_blank" rel="noopener">'+text("打开成片","Open MP4")+icon("link")+'</a>'+choices+'</div>'+
      '<div class="film-links">'+webLinks+Object.entries(titles).filter(([k])=>view[k]).map(([k,label])=>
        '<a target="_blank" rel="noopener" href="'+h(view[k])+'">'+label+icon("link")+'</a>').join("")+
      '</div></div></div></section>'+
      '<div class="film-label"><h2>'+text("作品","Films")+'</h2>'+nav+'</div>'+
      '<div class="film-index">'+list.map((entry,i)=>'<a href="#films/'+entry.id+'"'+(filmIndex===i?' aria-current="true"':'')+
        '><img '+(online?'loading="lazy" ':'')+'src="'+h(entry.thumbnail||entry.versions[0].poster)+'" alt=""><div><span>'+count(i+1)+'</span><strong>'+h(name(entry))+
        '</strong><small>'+h(text(entry.category,entry.genre))+'</small></div></a>').join("")+'</div>'+
      notebook(film,view)+resources();
    const video=page.querySelector("video");
    const trigger=page.querySelector(".start-film");
    function play(){
      if(online && video.error)video.load();
      trigger.hidden=true;
      video.controls=true;
      video.play().catch(error=>{if(error.name!=="AbortError"){trigger.hidden=false;notice(error.message);}});
    }
    trigger.onclick=play;
    video.onended=()=>{trigger.hidden=false;video.controls=false;};
    video.onerror=()=>{
      trigger.hidden=false;
      notice(online?text("影片加载失败，请重试或打开成片。","Video unavailable. Retry or open the MP4."):
        text("无法打开本地影片，请核对路径和格式","Check local video path and format"));
    };
    if(quality){
      page.querySelectorAll("[data-quality]").forEach(btn=>btn.onclick=()=>{
        const lite=btn.dataset.quality==="lite";
        if(lite===preferLite)return;
        const time=video.currentTime,playing=!video.paused,resumeHere=video.controls&&!video.ended;
        preferLite=lite;
        page.querySelectorAll("[data-quality]").forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));
        page.querySelector(".metrics span").innerHTML=metrics();
        page.querySelector(".action-row .dark").href=stream().movie;
        video.preload="none";
        video.src=stream().movie;
        video.load();
        if(resumeHere)cue(time,playing);
      });
    }
    const parts=Array.from(page.querySelectorAll("[data-frame]"));
    function cue(seconds,running){
      const when=MD.clamp(seconds,0,(view.frames-.5)/view.fps);
      trigger.hidden=true;video.controls=true;
      if(!running)video.pause();
      if(video.readyState===0)video.preload="auto";
      video.currentTime=when;
      if(running)play();
    }
    parts.forEach(node=>node.onclick=()=>cue(Number(node.dataset.frame)/view.fps,true));
    page.querySelectorAll("[data-note]").forEach(node=>node.onclick=()=>{
      // Seek inside the desired frame, never to the rounding boundary of two frames.
      cue((Number(node.dataset.note)+.5)/view.fps,false);
      video.scrollIntoView({block:"center"});
      video.focus({preventScroll:true});
    });
    function progress(){
      const n=video.currentTime*view.fps;
      parts.forEach((node,i)=>{
        const end=Number(parts[i+1]?.dataset.frame??view.frames);
        const start=Number(node.dataset.frame);
        node.style.setProperty("--seen",MD.clamp((n-start)/(end-start))*100+"%");
        const current=n>=start && n<end;
        node.classList.toggle("current",current);
        if(current)node.setAttribute("aria-current","step");
        else node.removeAttribute("aria-current");
      });
    }
    progress();video.ontimeupdate=video.onseeked=progress;
    page.querySelectorAll("[data-version]").forEach(btn=>btn.onclick=()=>{
      const index=Number(btn.dataset.version);
      if(version!==index)location.hash="films/"+film.id+(index?"/"+(index+1):"");
    });
    if(resume){
      video.muted=resume.muted;
      cue(resume.time,resume.playing);
    }
    const visit=step=>{location.hash="films/"+list[(filmIndex+step+list.length)%list.length].id;};
    page.querySelector(".earlier").onclick=()=>visit(-1);
    page.querySelector(".later").onclick=()=>visit(1);
  }

  function route(force=false){
    const [current,sub,variant]=location.hash.slice(1).split("/");
    const next=menu().some(([k])=>k===current)?current:first;
    const changed=tab!==next;
    const selected=Math.max(0,media.films.findIndex(item=>item.id===sub));
    const filmChanged=next==="films" && filmIndex!==selected;
    const index=Number(variant)-1;
    const requested=next==="films" && Number.isInteger(index) && media.films[selected].versions[index]?index:0;
    const versionChanged=next==="films" && version!==requested;
    const detailId=(next==="looks"||next==="library")?sub:"";
    if(!detailId || changed || force)closeDetail();
    if(changed || force || filmChanged || versionChanged || next==="type"){
      const previous=page.querySelector("video");
      const resume=!changed && !filmChanged && previous?.controls && !previous.ended
        ? {time:previous.currentTime,playing:!previous.paused,muted:previous.muted}:null;
      stopMedia();
      tab=next;
      if(tab==="films"){filmIndex=selected;version=requested;}
      document.title="Motion Director · "+menu().find(([k])=>k===tab)[1];
      header();
      if(tab==="films")screen(resume);
      else if(tab==="sounds")soundBank();
      else if(tab==="type")deck=MDTypography.open(page,sub,{text,h,q,name,notice,icon,button,copyText,
        headline,switcher,monitor,glNeeded,shape:force?null:variant});
      else browse();
      if(changed || filmChanged)scrollTo(0,0);
    }
    if(detailId)showDetail(detailId);
  }
  $("#language").onclick=()=>{locale=text("en","zh");route(true);};
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){deck?.pause();voice?.pause();page.querySelector("video")?.pause();MDPlayer.haltPreview();}
  });
  MD_TYPE.ready.catch(error=>{
    MD_TYPE.unavailable=true;
    notice(error.message);
  }).then(()=>{
    window.addEventListener("hashchange",()=>route());
    route();
  });
})();

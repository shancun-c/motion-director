/* Try a pairing at a fixed frame, then use the same recipe in studio.py. */
(() => {
  "use strict";
  const {styles,typebook:{faces,pairs,catalog}}=MD_LIBRARY;
  const ids=Object.keys(styles), faceIDs=Object.keys(faces);
  const roles=["display","sans"], fields={display:"title",sans:"subtitle"};
  const state={query:"",category:"",local:false,offset:0};
  const label=id=>faces[id].source.replace(/[_-](Regular|Bold|Medium|Black|SemiBold)$/," $1")
    .replace("SpaceGrotesk","Space Grotesk").replace("PublicSans","Public Sans").replace("KodeMono","Kode Mono");
  const system=t=>t("系统字体","System");
  function set(item,tall=false,frame=86){
    const {id,title,subtitle}=item;
    Object.assign(state,{id,title,subtitle,tall,frame,typePair:id,overrides:{},spacing:{},previous:null,split:null});
  }
  function summary(item,t){
    const {roles:keys}=MDPlayer.types(item);
    return roles.filter(r=>item[fields[r]]).map(r=>keys[r]?label(keys[r]):system(t)).join(" · ");
  }
  function open(page,route,ui){
    const {text:t,h,q,name,notice,icon,button,copyText,headline,switcher,monitor,glNeeded}=ui;
    const $=s=>page.querySelector(s);
    const opt=(id,caption,active=false,off=false)=>'<option value="'+h(id)+'"'+(active?" selected":"")+
      (off?" disabled":"")+'>'+h(caption)+'</option>';
    const titleOf=id=>name(MD.styles.get(id));
    const roleName=r=>r==="display"?t("主标题","Title"):t("副标题","Subtitle");
    const requested=ids.includes(route)?route:state.id||ids[0];
    if(!MDPlayer.available(requested))notice(glNeeded());
    const id=MDPlayer.available(requested)?requested:ids[0];
    if(id!==state.id)set({id,...styles[id]},state.tall);
    if(["wide","tall"].includes(ui.shape))state.tall=ui.shape==="tall";
    const item=()=>({kind:"looks",id,title:state.title.trim()||styles[id].title,
      subtitle:state.subtitle.trim(),typePair:state.typePair,overrides:state.overrides,spacing:state.spacing});
    const faceField=r=>'<div class="font-field"><label for="words-'+r+'">'+roleName(r)+'</label>'+
      '<div class="tracking" id="spacing-'+r+'" hidden><span>'+t("字距","Tracking")+'</span>'+
      [-1,0,1].map((d,i)=>'<button type="button" data-nudge="'+d+'" aria-label="'+roleName(r)+" "+
        [t("缩小字距","tighter"),t("恢复默认字距","reset tracking"),t("加大字距","looser")][i]+'">'+
        ["−","","+"][i]+'</button>').join("")+'</div>'+
      '<input type="text" id="words-'+r+'" maxlength="'+(r==="display"?80:70)+'" value="'+h(state[fields[r]])+
      '" placeholder="'+h(r==="display"?styles[id].title:t("选填","Optional"))+'">'+
      '<select id="face-'+r+'" aria-label="'+roleName(r)+t("字体"," typeface")+'"></select>'+
      '<span class="font-optics" id="metrics-'+r+'"></span></div>';
    page.innerHTML=headline("画面试字","Type in motion","FREE-FONT",'<div class="proof-head">'+
      '<label>'+t("画面","Scene")+'<select id="scene-choice">'+ids.map(k=>
        opt(k,titleOf(k),id===k,!MDPlayer.available(k))).join("")+'</select></label>'+switcher(state.tall)+'</div>')+
      '<section id="proof" class="proof'+(state.tall?" vertical":"")+'">'+monitor(titleOf(id))+
      '<aside class="type-controls"><div class="type-mode"><b id="pair-name"></b>'+
      '<button class="bare" id="compare-type"></button><button class="bare" id="reset-type">'+icon("reset")+t("还原","Reset")+'</button></div>'+
      roles.map(faceField).join("")+'<div class="type-status" aria-live="polite"><p id="font-note"></p>'+
      '<p id="font-warning" role="status"></p></div><div class="action-row">'+
      '<button id="use-type" class="dark">'+icon("copy")+t("复制工程命令","Copy command")+'</button>'+
      '<button class="still bare">'+icon("save")+'PNG</button></div></aside></section>'+
      '<div class="film-label proof-label"><h2>'+t("同帧对照","Compare at this frame")+'</h2>'+
      '<span>'+t("切换搭配，保留画面与文案","Change the type, keep the shot and copy")+'</span></div>'+
      '<div class="pair-list"></div><section id="font-index"></section>';
    // Keep the reference out of the export canvas. Both layers use the transport's absolute frame.
    const viewer=$("#proof .viewer");
    viewer.insertAdjacentHTML("beforeend",'<div class="split-layer" hidden>'+
      '<canvas aria-hidden="true"></canvas><span aria-hidden="true"></span>'+
      '<input id="type-slider" type="range" min="0" max="100" step="1" aria-label="'+
      t("拖动分界线，左为系统字，右为选定字体","Drag the divider. System on the left, selection on the right")+'"></div>');
    $("#proof .monitor").insertAdjacentHTML("beforeend",'<div class="split-tools">'+
      '<button id="split-type" class="bare" type="button"><span aria-hidden="true">↔</span>'+
      t("分屏对照","Split view")+'</button><span class="split-hint">'+
      t("左侧系统字，右侧所选字体","System left · Selection right")+'</span></div>');
    const layer=$(".split-layer"),slider=$("#type-slider"),toggle=$("#split-type");
    const divide=value=>{
      slider.value=value;
      slider.setAttribute("aria-valuetext",t("系统字 ","System ")+value+"% · "+t("所选字体 ","Selection ")+(100-value)+"%");
      layer.style.setProperty("--split",value+"%");
      layer.querySelector("span").hidden=value===0||value===100;
    };
    slider.oninput=()=>{state.split=Number(slider.value);divide(state.split);};
    toggle.onclick=()=>{
      state.split=state.split===null?50:null;
      update();
    };
    let deck;
    const update=()=>{
      const shot=item(), choice=MDPlayer.types(shot), pair=state.typePair;
      const custom=roles.some(r=>shot[fields[r]]&&(state.overrides[r]||r in state.spacing));
      if(deck){state.frame=deck.frame;deck.clear();}
      $("#proof").classList.toggle("vertical",state.tall);
      const canCompare=choice.fonts.length>0,split=canCompare&&state.split!==null;
      $(".split-tools").hidden=!canCompare;
      layer.hidden=$(".split-hint").hidden=!split;
      toggle.setAttribute("aria-pressed",String(split));
      if(split)divide(state.split);
      const reference=split?MDPlayer.scene(layer.querySelector("canvas"),{...shot,typePair:"system"},state.tall,720):null;
      deck=MDPlayer.inspect($("#proof"),shot,state.tall,{text:t,icon,notice,frame:state.frame,reference});
      $("#pair-name").textContent=pair==="system"?system(t):titleOf(pair)+(custom?t(" · 自选"," · Custom"):
        pair===id?t(" · 推荐"," · Recommended"):t(" · 对照"," · Alternative"));
      $("#compare-type").textContent=pair==="system"?t("返回选字","Show pairing"):t("对照系统字","Compare system");
      $("#compare-type").setAttribute("aria-pressed",String(pair==="system"));
      for(const r of roles){
        const select=$("#face-"+r),line=shot[fields[r]],key=choice.roles[r],font=choice.lettering[r];
        const preferred=MDPlayer.types({...shot,typePair:pair==="system"?id:pair,overrides:{}}).roles[r];
        const options=faceIDs.filter(k=>!line||faces[k].subset||MD_TYPE.covers(k,line));
        // Keep a chosen face visible if an edit just introduced an unsupported character.
        const chosen=state.overrides[r];
        if(chosen&&!options.includes(chosen))options.unshift(chosen);
        select.innerHTML=opt("",pair==="system"?system(t):preferred?label(preferred)+t(" · 默认"," · Auto"):system(t),!chosen)+
          options.map(k=>opt(k,label(k)+(!line||MD_TYPE.covers(k,line)?"":t(" · 需补字"," · Needs source")),chosen===k)).join("");
        select.disabled=!line||!!MD_TYPE.unavailable;
        $("#metrics-"+r).innerHTML=font?'<a href="type/'+h(faces[key].notice)+'" target="_blank" rel="noopener" title="'+
          t("字体许可","Font license")+'">'+font.weight+' · '+t("许可","License")+' ↗</a>':line?system(t):"";
        const space=$("#spacing-"+r),input=$("#words-"+r);
        space.hidden=!font;
        input.style.fontFamily=font?MD_TYPE.stack(key):"";
        input.style.fontWeight=font?font.weight:"";
        input.style.letterSpacing=font?font.tracking+"em":"";
        if(!font)continue;
        const normal=MDPlayer.types({...shot,spacing:{}}).lettering[r].tracking;
        const value=(font.tracking>0?"+":"")+font.tracking.toFixed(3)+" em";
        for(const b of space.querySelectorAll("button")){
          const delta=Number(b.dataset.nudge);
          if(delta===0){
            b.textContent=value;
            b.title=t("点按恢复默认字距","Reset to default spacing");
            b.setAttribute("aria-label",roleName(r)+" "+value+" · "+b.title);
          }
          b.disabled=(delta<0&&font.tracking<=-.08)||(delta>0&&font.tracking>=.3);
          b.onclick=event=>{
            const step=event.shiftKey ? .001 : .01;
            const next=Math.min(.3,Math.max(-.08,Number((font.tracking+delta*step).toFixed(3))));
            if(delta===0||next===normal)delete state.spacing[r];
            else state.spacing[r]=next;
            update();
          };
        }
        space.classList.toggle("adjusted",r in state.spacing);
      }
      const affected=choice.missing;
      $("#font-note").textContent=pair==="system"?t("系统字体会随设备改变。","System type varies by device."):
        custom?t("点击字距数值可恢复这行的默认间距。","Click a tracking value to restore that line’s default."):t(pairs[pair].zh,pairs[pair].en);
      $("#font-warning").textContent=MD_TYPE.unavailable?t("字体载入失败，当前使用系统字体。","Fonts failed to load. Showing system type."):
        affected.map(m=>roleName(m.role)+" · "+label(m.key)+t(" 缺字「"," missing “")+m.chars+
          t("」，本行预览使用系统字体。","”. This line uses system type.")).join(" ");
      const missing=Array.from(new Set(affected.map(m=>m.key)));
      const unavailable=missing.some(key=>!faces[key].subset)||!!MD_TYPE.unavailable;
      if(missing.length&&!unavailable)$("#font-warning").textContent+=t(
        "补字命令需联网和 fontTools，原版也可能缺字。","Fetching originals needs a connection and fontTools. Coverage may vary.");
      const use=$("#use-type");
      use.disabled=unavailable&&pair!=="system";
      use.innerHTML=icon("copy")+(missing.length&&!unavailable?t("复制补字与建项命令","Copy fetch & build commands"):
        t("复制工程命令","Copy command"));
      use.onclick=()=>{
        const flags=roles.filter(r=>shot[fields[r]]&&state.overrides[r])
          .map(r=>" --"+fields[r]+"-font "+state.overrides[r]).join("")+
          roles.filter(r=>shot[fields[r]]&&r in state.spacing)
            .map(r=>" --"+fields[r]+"-tracking "+state.spacing[r]).join("");
        const fetch=missing.length?'python3 "$SKILL/scripts/typebook.py" fetch '+missing.join(" ")+' --out fonts &&\n':"";
        copyText(fetch+'python3 "$SKILL/scripts/studio.py" new shot --style '+id+
          ' --title='+q(shot.title)+' --subtitle='+q(shot.subtitle)+' --type-pair '+pair+flags+
          (state.tall?" --portrait":"")+(missing.length?" --font-dir fonts":""));
      };
      for(const btn of page.querySelectorAll("[data-pair]")){
        const k=btn.dataset.pair, sample=btn.querySelector("b");
        const proof={...shot,typePair:k,overrides:{},spacing:{}}, candidate=MDPlayer.types(proof);
        const face=candidate.roles.display;
        btn.setAttribute("aria-pressed",String(k===pair&&!custom));
        btn.title=summary(proof,t);
        sample.textContent=shot.title;
        sample.style.fontFamily=face?MD_TYPE.stack(face):MD.styles.get(id).display;
        sample.style.fontWeight=face?faces[face].weight:500;
        sample.style.letterSpacing=(candidate.lettering.display?.tracking||0)+"em";
      }
    };
    const options=[id,"system",...ids.filter(k=>k!==id)];
    $(".pair-list").innerHTML=options.map(k=>'<button data-pair="'+k+'"><b></b><span>'+
      (k==="system"?system(t):titleOf(k)+(id===k?t(" · 推荐"," · Best fit"):""))+'</span></button>').join("");
    function choose(k){
      if(k==="system"&&state.typePair!=="system")state.previous={typePair:state.typePair,overrides:state.overrides,spacing:state.spacing};
      state.typePair=k;state.overrides={};state.spacing={};update();
    }
    $("#compare-type").onclick=()=>{
      if(state.typePair!=="system")choose("system");
      else {Object.assign(state,state.previous||{typePair:id,overrides:{},spacing:{}});update();}
    };
    page.querySelectorAll("[data-pair]").forEach(b=>b.onclick=()=>choose(b.dataset.pair));
    page.querySelectorAll("[data-tall]").forEach(b=>b.onclick=()=>{
      state.tall=b.dataset.tall==="true";
      page.querySelectorAll("[data-tall]").forEach(c=>c.setAttribute("aria-pressed",String(c===b)));
      update();
    });
    $("#scene-choice").onchange=e=>{
      const next=e.target.value;
      const custom=state.title!==styles[id].title||state.subtitle!==styles[id].subtitle;
      set({id:next,...(custom?{title:state.title,subtitle:state.subtitle}:styles[next])},state.tall,deck.frame);
      location.hash="type/"+next;
    };
    $("#reset-type").onclick=()=>{
      set({id,...styles[id]},state.tall);
      for(const r of roles)$("#words-"+r).value=state[fields[r]];
      update();
    };
    for(const r of roles){
      const input=$("#words-"+r);
      input.oncompositionend=input.oninput=e=>{
        if(e.isComposing)return;
        state[fields[r]]=input.value;
        update();
      };
      $("#face-"+r).onchange=e=>{
        if(state.typePair==="system")state.typePair=id;
        state.overrides[r]=e.target.value;
        update();
      };
    }
    update();
    index($("#font-index"),ui,opt,(r,key)=>{
      if(state.typePair==="system")state.typePair=id;
      state.overrides[r]=key;
      update();
      $("#proof").scrollIntoView({block:"start"});
      $("#face-"+r).focus({preventScroll:true});
    });
    return {pause:()=>deck.pause(),clear(){state.frame=deck.frame;deck.clear();}};
  }

  function index(container,ui,opt,apply){
    const {text:t,icon,h,button}=ui, $=s=>container.querySelector(s);
    const available=new Map(faceIDs.map(id=>[faces[id].source,id]));
    const pageSize=12;
    const classes={"宋体":"Song","黑体":"Gothic","楷体":"Kai","艺术体":"Display","手绘体":"Hand drawn","":"—"};
    const search=t("查找字体、字族或许可标签","Find a face, family or license label");
    const link=(href,title)=>'<a href="'+h(href)+'" target="_blank" rel="noopener noreferrer">'+h(title)+icon("link")+'</a>';
    container.innerHTML='<div class="film-label"><h2>'+t("字体目录","Font index")+'</h2>'+
      link(catalog.source+'/tree/'+catalog.commit,"jaywcjlove/free-font")+'</div>'+
      '<div class="index-tools"><label class="search">'+icon("search")+
      '<input id="font-query" type="search" aria-label="'+search+'" placeholder="'+search+'" value="'+h(state.query)+'">'+
      '<output id="font-count" aria-live="polite"></output></label>'+
      '<select id="font-class" aria-label="'+t("字体分类","Category")+'">'+opt("",t("全部分类","All categories"))+
      Object.entries(classes).map(([zh,en])=>opt(zh||"-",t(zh||"未分类",zh?en:"Unclassified"),(zh||"-")===state.category)).join("")+
      '</select><label><input type="checkbox" id="local-only"'+(state.local?' checked':'')+'>'+
      t("仅内置","Included only")+'</label></div><div id="font-rows"></div>'+
      '<div class="index-foot"><p>'+t("可离线检索 "+catalog.entries.length+" 条记录。仅内置 "+faceIDs.length+
        " 款可直接试用，中文为子集。目录标签来自上游，使用其他字体前请核对原始许可。",
        "Search "+catalog.entries.length+" entries offline. Only the "+faceIDs.length+
        " included faces can be tried here. Chinese fonts are subsets. Verify original licenses before using any other listing.")+
        ' <a href="type/free-font-MIT.txt" target="_blank" rel="noopener">'+t("目录许可","Index license")+'</a></p>'+
      '<div class="film-switches">'+button("font-prev",t("上一页","Previous page"),"left")+
      '<output id="font-page"></output>'+button("font-next",t("下一页","Next page"),"right")+'</div></div>';
    function option(row,entry,id){
      const asset=row.path.split("/").pop(),ttc=asset.toLowerCase().endsWith(".ttc");
      const actions=entry.querySelector(".proof-actions");
      const msg=id?t("把这款字放回上方的同一帧。","Apply this face at the current frame."):
        t("先核对原字体许可。运行命令会联网下载这一份文件，使用当前画幅、文案和场景默认搭配生成本地工程。需要 fontTools。",
          "Check the license first. Running the command fetches one file and uses your format, copy and the scene’s default pairing for a local project. Requires fontTools.")+
        (ttc?t(" 这是字体集合。仅在允许提取时使用，默认选择第 0 款并重命名。"," This command extracts and renames TTC member 0. Only run it if permitted."):"");
      const action=r=>r==="display"?t("主标题","Title"):t("副标题","Subtitle");
      actions.innerHTML='<p>'+h(msg)+(id?"":" "+(row.home?link(row.home,t("字体来源","Typeface source")):""))+'</p>'+
        '<div class="action-row">'+roles.map(r=>'<button type="button" class="bare" data-try="'+r+'">'+
          (id?icon("play")+action(r):icon("copy")+action(r)+t("试排命令"," proof command"))+'</button>').join("")+'</div>';
      for(const btn of actions.querySelectorAll("button")){
        const r=btn.dataset.try;
        btn.onclick=()=>{
          if(r==="sans"&&!state.subtitle.trim()){
            ui.notice(t("请先填写副标题。","Enter a subtitle first."));
            document.querySelector("#words-sans").focus();
            return;
          }
          if(id){apply(r,id);return;}
          const title=state.title.trim()||styles[state.id].title;
          const cmd='python3 "$SKILL/scripts/typebook.py" proof '+ui.q(row.name)+' --download'+
            (ttc?' --index 0':'')+' --style '+state.id+' --role '+r+' --title='+ui.q(title)+
            ' --subtitle='+ui.q(state.subtitle.trim())+(state.tall?' --portrait':'')+
            ' --out proof-'+row.gitBlob.slice(0,8)+'-'+r;
          ui.copyText(cmd);
        };
      }
    }
    function render(reset=false){
      if(reset)state.offset=0;
      const words=state.query.trim().toLowerCase().split(/\s+/);
      const rows=catalog.entries.filter(row=>{
        if(state.local&&!available.has(row.name))return false;
        if(state.category&&(row.type||"-")!==state.category)return false;
        const text=[row.name,row.familyName,row.type,row.path,row.license,available.get(row.name)].join(" ").toLowerCase();
        return words.every(w=>text.includes(w));
      }).sort((a,b)=>Number(available.has(b.name))-Number(available.has(a.name)));
      $("#font-count").textContent=rows.length;
      const pages=Math.ceil(rows.length/pageSize);
      $("#font-page").textContent=(pages?1+state.offset/pageSize:0)+" / "+pages;
      $(".font-prev").disabled=!state.offset;
      $(".font-next").disabled=state.offset+pageSize>=rows.length;
      const visible=rows.slice(state.offset,state.offset+pageSize);
      $("#font-rows").innerHTML=visible.map(row=>{
        const id=available.get(row.name);
        const path=row.path.split("/").map(encodeURIComponent).join("/");
        const badge=id?'<a class="face-notice" target="_blank" rel="noopener" href="type/'+h(faces[id].notice)+'">'+
          t("内置许可","License")+'</a>':(row.byte/1048576).toFixed(1)+" MiB";
        const trial=id?t("立即试字","Try here"):t("试排命令","Get command");
        return '<div class="font-entry"><div>'+link(catalog.source+"/blob/"+catalog.commit+"/docs/"+path,row.name)+
          '<small>'+h(row.familyName||row.path.split("/").pop())+'</small></div><span>'+
          h(t(row.type||"—",classes[row.type]||row.type))+'</span><span>'+
          h(row.license||t("未标明","Unspecified"))+'</span><span class="try-face">'+badge+
          '<button class="try-toggle" type="button" aria-expanded="false" aria-label="'+h(trial+" · "+row.name)+'"'+
          (id&&MD_TYPE.unavailable?" disabled":"")+'>'+trial+'</button></span>'+
          '<aside class="proof-actions" hidden></aside></div>';
      }).join("")||'<div class="no-match">'+t("没有匹配项","No matching fonts")+'</div>';
      container.querySelectorAll(".font-entry").forEach((entry,i)=>{
        const btn=entry.querySelector(".try-toggle"),actions=entry.querySelector(".proof-actions");
        btn.onclick=()=>{
          const reveal=actions.hidden;
          for(const e of container.querySelectorAll(".try-toggle[aria-expanded=true]")){
            e.setAttribute("aria-expanded","false");
            e.closest(".font-entry").querySelector(".proof-actions").hidden=true;
          }
          if(reveal){
            option(visible[i],entry,available.get(visible[i].name));
            btn.setAttribute("aria-expanded","true");
            actions.hidden=false;
          }
        };
      });
    }
    $("#font-query").oncompositionend=$("#font-query").oninput=e=>{
      if(!e.isComposing){state.query=e.target.value;render(true);}
    };
    $("#font-class").onchange=e=>{state.category=e.target.value;render(true);};
    $("#local-only").onchange=e=>{state.local=e.target.checked;render(true);};
    for(const step of [-1,1])$(step===1?".font-next":".font-prev").onclick=()=>{
      state.offset+=step*pageSize;render();container.scrollIntoView({block:"start"});
    };
    render();
  }
  globalThis.MDTypography={set,open,summary};
})();

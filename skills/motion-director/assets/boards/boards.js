(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const {items,round}=MD_PROOFS;
  let english=MD_PROOFS.lang==="en",only=false;
  const t=(zh,en)=>english?en:zh;
  function node(root,tag,name,text) {
    const el=document.createElement(tag);
    if(name)el.className=name;
    if(text!==undefined)el.textContent=text;
    root.append(el);
    return el;
  }
  function link(root,href,label,css){
    const a=node(root,"a",css,label);
    a.href=href;
    return a;
  }
  function mark(root,name,x,y,w,h){
    const box=node(root,"i",name);
    Object.assign(box.style,{left:x*100+"%",top:y*100+"%",width:w*100+"%",height:h*100+"%"});
  }
  function render(){
    const here=$("items");
    here.replaceChildren();
    document.documentElement.lang=english?"en":"zh-CN";
    $("mode").textContent=round?t("方向试排","Directions"):t("镜头样张","Proofs");
    $("lang").textContent=t("EN","中文");
    $("safe").textContent=t("安全区","Safe area");
    $("boxes").textContent=t("布局框","Bounds");
    $("flags").textContent=t("只看提示","Flags only");
    document.querySelector("h1").textContent=round?items[0].title:t("逐镜检查","Shot proofs");
    for (const [n,item] of items.entries()) {
      const {layout:{width,height,frames},key,coverage,warnings}=item;
      if(only&&!warnings.length)continue;
      const section=node(here,"article"),top=node(section,"div","row");
      const info=node(top,"div","info");
      node(info,"span","id",String(n+1).padStart(2,"0"));
      node(info,"h2",null,round?key:item.title);
      node(info,"span","dim",width+" × "+height+"  /  "+frames.length+" "+t("张","stills"));
      const links=node(top,"div","links");
      link(links,key+"/preview.html",t("连续预览 ↗","Preview ↗"));
      link(links,key+"/audit.json",t("检查记录","Audit"));
      if(round)link(links,"source/"+key+"/scene.js",t("场景代码","Scene"));
      const grid=node(section,"div","grid"+(height>width?" tall":""));
      for(const {frame:f,shot,boxes} of frames){
        const flags=warnings.filter(w=>w.frame<=f && f<w.end_frame);
        if(only&&!flags.length)continue;
        const figure=node(grid,"figure");
        const png=key+"/frame-"+f+".png";
        const art=link(figure,key+"/preview.html#frame="+f,undefined,"art");
        const img=node(art,"img");
        img.src=png;img.width=width;img.style.aspectRatio=width+"/"+height;
        img.alt=shot+" · "+f;img.loading="lazy";
        const [l,u,r,b]=coverage.safe;
        mark(art,"safe",l,u,1-r-l,1-u-b);
        for(const box of boxes){
          const hot=flags.some(w=>w.subjects?.includes(box.id));
          mark(art,"box"+(hot?" hot":""),box.x/width,box.y/height,box.w/width,box.h/height);
        }
        const cap=node(figure,"figcaption");
        node(cap,"span",null,(round?"":shot+" · ")+"F"+f+"  "+(f/item.fps).toFixed(2)+" s");
        link(cap,png,"PNG ↗");
        if(!round)node(figure,"p","note",item.shots.find(s=>s.id===shot)?.expect);
        for(const w of flags)node(figure,"p","issue",w.message);
      }
    }
    if(!here.children.length)node(here,"article",null,t("抽取画面的布局未报异常。","No layout flags in these samples."));
    document.querySelector("footer").textContent=t(
      "点击画面可从该帧试看。检查只覆盖选中的源画面和已登记的区域。确认方向后，再验收成片与声音。",
      "Open any still to preview from that frame. Checks cover registered bounds in selected source frames. Review the master and sound separately.");
  }
  for(const id of ["safe","boxes","flags"]){
    $(id).onclick=()=>{
      const on=$(id).getAttribute("aria-pressed")!=="true";
      $(id).setAttribute("aria-pressed",String(on));
      if(id==="flags"){only=on;render();}
      else document.body.classList.toggle(id==="safe"?"safe-mode":"box-mode",on);
    };
  }
  $("lang").onclick=()=>{english=!english;render();};
  render();
})();

/* Local typefaces. The online gallery registers its own faces in its stylesheet. */
(() => {
  "use strict";
  if(!globalThis.MD_FONT_FILES)return;
  const faces=MD_FONT_FILES, stacks=new Map(), names=new Map();
  const family=id=>"MD_local_"+id;
  for(const face of faces){
    const css='"'+family(face.id)+'"';
    stacks.set(face.id,css);
    names.set(css,face);
  }
  const ready=Promise.all(faces.map(async entry=>{
    if(entry.css)return;
    const bytes=atob(entry.data),buffer=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++)buffer[i]=bytes.charCodeAt(i);
    delete entry.data;
    try{
      const face=new FontFace(family(entry.id),buffer,{weight:String(entry.weight),style:entry.style});
      document.fonts.add(await face.load());
    }catch(error){
      throw Error("Browser rejected font "+entry.id+" · "+error.message);
    }
  })).then(async()=>{await document.fonts.ready;});
  function stack(id){
    if(!stacks.has(id))throw Error("Unknown local font "+id);
    return stacks.get(id);
  }
  function theme(base,selection=faces){
    const result={...base};
    for(const face of selection){
      for(const role of face.roles??[])result[role]=stack(face.id)+", "+base[role];
    }
    return Object.freeze(result);
  }
  function contains(ranges,point){
    let lo=0,hi=ranges.length;
    while(lo<hi){
      const m=Math.floor((lo+hi)/2),[left,right]=ranges[m];
      if(point<left)hi=m;
      else if(point>right)lo=m+1;
      else return true;
    }
    return false;
  }
  function check(usage,css,text,frame){
    const face=names.get(css.split(",")[0].trim());
    if(!face)return;
    if(!usage.has(face.id))usage.set(face.id,{seen:new Set(),missing:new Set()});
    const {seen,missing}=usage.get(face.id);
    for(const char of text){
      if(char==="\n" || char==="\t" || char==="\r")continue;
      const cp=char.codePointAt(0);
      if(seen.has(cp))continue;
      seen.add(cp);
      if(contains(face.ranges,cp))continue;
      if(face.strict){
        const code=cp.toString(16).toUpperCase().padStart(4,"0");
        throw Error("Font "+face.id+" missing U+"+code+" at frame "+frame);
      }
      missing.add(cp);
    }
  }
  const stats=usage=>Array.from(usage,([id,row])=>({id,points:row.seen.size,missing:[...row.missing]}));
  function covers(id,text){
    const face=names.get(stack(id));
    return Array.from(text).every(c=>"\n\r\t".includes(c)||contains(face.ranges,c.codePointAt(0)));
  }
  globalThis.MD_TYPE={ready,theme,stack,stats,check,covers};
})();

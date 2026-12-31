/* Preview-only editor. Export a variants.py batch, never rewrite the source plan. */
(() => {
  "use strict";
  const form=document.querySelector("#property-form");
  if (!form) return;
  const schema=motion.stage.plan.parameters, source={...motion.stage.plan.props};
  const fields=document.querySelector("#property-fields"), status=document.querySelector("#property-status");
  const id=document.querySelector("#variant-id"), download=document.querySelector("#export-variant");
  const rows=[];
  let props={...source};
  function check(spec,input) {
    let value=input.value;
    if (spec.type==="boolean") return input.checked;
    if (spec.type==="text") {
      if (!value || [...value].length>spec.maxLength || /[\u0000-\u001f\uD800-\uDFFF]/u.test(value)) throw Error("Enter 1–"+spec.maxLength+" characters");
      return value;
    }
    if (spec.type==="color") {
      if (!/^#[0-9a-f]{6}$/i.test(value)) throw Error("Choose a six-digit color");
      return value;
    }
    value=input.valueAsNumber;
    if (!Number.isFinite(value) || value<spec.min || value>spec.max ||
        (spec.type==="integer" && !Number.isInteger(value))) throw Error("Enter "+spec.min+" to "+spec.max+(spec.type==="integer"?" (whole number)":""));
    return value;
  }
  function read() {
    const draft={};
    let error="";
    for (const {name,spec,input,hint} of rows) {
      try {
        draft[name]=check(spec,input);
        if (spec.type==="color" && draft[name].toLowerCase()===source[name].toLowerCase()) draft[name]=source[name];
        input.setAttribute("aria-invalid","false");
        hint.textContent=hint.dataset.help;
      } catch(e) {
        input.setAttribute("aria-invalid","true");
        hint.textContent=e.message;
        error ||= name+": "+e.message;
      }
    }
    // Mirror the portable variants.py ID restriction, including Windows devices.
    const validId=/^[a-z][a-z0-9-]{0,39}$/.test(id.value) &&
      !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(id.value);
    id.setCustomValidity(validId?"":"Use a portable lowercase variant ID");
    id.setAttribute("aria-invalid",String(!validId));
    download.disabled=!!error || !validId;
    if(error) {status.value=error+" · Last valid preview kept"; return false;}
    if (JSON.stringify(props)!==JSON.stringify(draft)) {
      props=draft;
      motion.updatePreviewProps(props);
    }
    status.value=validId?"Editing a local preview · Source unchanged":"Choose a portable lowercase variant ID";
    return validId;
  }
  for(const [name,spec] of Object.entries(schema)) {
    const label=document.createElement("label"), title=document.createElement("span");
    const input=document.createElement("input"), hint=document.createElement("span");
    label.className="property-field"; title.textContent=name; hint.className="property-hint";
    input.id="prop-"+name; hint.id=input.id+"-hint";
    input.setAttribute("aria-describedby",hint.id);
    input.type={text:"text",color:"color",boolean:"checkbox",number:"number",integer:"number"}[spec.type];
    if (input.type==="number") {
      input.min=spec.min; input.max=spec.max;
      input.step=spec.type==="integer"?"1":"any";
      hint.dataset.help=spec.min+" – "+spec.max;
    } else hint.dataset.help=spec.type==="text"?"Up to "+spec.maxLength+" characters":"";
    if(spec.type==="boolean") input.checked=source[name]; else input.value=source[name];
    hint.textContent=hint.dataset.help;
    label.append(title,input,hint); fields.append(label);
    rows.push({name,spec,input,hint});
    input.addEventListener("input",read);
  }
  id.addEventListener("input",read);
  document.querySelector("#reset-properties").onclick=()=>{
    for(const {name,spec,input} of rows) {
      if(spec.type==="boolean") input.checked=source[name]; else input.value=source[name];
    }
    read();
  };
  form.addEventListener("submit",e=>{
    e.preventDefault();
    if (!read()) return;
    const blob=new Blob([JSON.stringify([{id:id.value,props}],null,2)+"\n"],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");
    link.href=url; link.download=id.value+".json"; document.body.append(link);
    link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.value="Batch JSON downloaded · Run variants.py to create an editable project";
  });
  read();
})();

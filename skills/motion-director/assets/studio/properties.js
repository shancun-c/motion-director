/* Preview-only editor. Export a variants.py batch, never rewrite the source plan. */
(() => {
  "use strict";
  const form=document.querySelector("#property-form");
  if (!form) return;
  const schema=motion.stage.plan.parameters, source={...motion.stage.plan.props};
  const fields=document.querySelector("#property-fields"), status=document.querySelector("#property-status");
  const id=document.querySelector("#variant-id"), download=document.querySelector("#export-variant");
  const rows=[], eventRows=[];
  const initialEvents=motion.stage.plan.events ?? [];
  let props={...source}, offsets=Object.fromEntries(initialEvents.map(e=>[e.id,e.offset]));
  function check(spec,input) {
    let value=input.value;
    if (spec.type==="boolean") return input.checked;
    if (spec.type==="choice") {
      if (!spec.options.includes(value)) throw Error("Select a declared option");
      return value;
    }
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
    const eventDraft={};
    for (const {event,input,hint,max} of eventRows) {
      const n=input.valueAsNumber;
      const valid=Number.isInteger(n) && n>=0 && n<=max;
      input.setAttribute("aria-invalid",String(!valid));
      hint.textContent=valid?hint.dataset.help:"Enter whole frame 0–"+max;
      if (!valid) error ||= event.id+": "+hint.textContent;
      else eventDraft[event.id]=n;
    }
    // Mirror the portable variants.py ID restriction, including Windows devices.
    const validId=/^[a-z][a-z0-9-]{0,39}$/.test(id.value) &&
      !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(id.value);
    id.setCustomValidity(validId?"":"Use a portable lowercase variant ID");
    id.setAttribute("aria-invalid",String(!validId));
    download.disabled=!!error || !validId;
    if(error) {status.value=error+" · Last valid preview kept"; return false;}
    if (JSON.stringify(props)!==JSON.stringify(draft) || JSON.stringify(offsets)!==JSON.stringify(eventDraft)) {
      props=draft;
      offsets=eventDraft;
      motion.updatePreviewProps(props,initialEvents.map(e=>({...e,offset:offsets[e.id]})));
    }
    status.value=validId?"Editing a local preview · Source unchanged":"Choose a portable lowercase variant ID";
    return validId;
  }
  for(const [name,spec] of Object.entries(schema)) {
    const label=document.createElement("label"), title=document.createElement("span");
    const input=document.createElement(spec.type==="choice"?"select":"input"), hint=document.createElement("span");
    label.className="property-field"; title.textContent=name; hint.className="property-hint";
    input.id="prop-"+name; hint.id=input.id+"-hint";
    input.setAttribute("aria-describedby",hint.id);
    if(spec.type==="choice") {
      for(const option of spec.options)input.append(new Option(option,option));
    } else input.type={text:"text",color:"color",boolean:"checkbox",number:"number",integer:"number"}[spec.type];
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
  if (initialEvents.length) {
    const heading=document.createElement("h3");
    heading.textContent="Animation event timing";
    fields.append(heading);
  }
  for (const event of initialEvents) {
    const label=document.createElement("label"), title=document.createElement("span");
    const input=document.createElement("input"), hint=document.createElement("span");
    const max=motion.stage.plan.shots.find(s=>s.id===event.shot).frames-1;
    label.className="property-field"; title.textContent=event.id; hint.className="property-hint";
    input.id="event-"+event.id; hint.id=input.id+"-hint";
    input.setAttribute("aria-describedby",hint.id);
    input.type="number"; input.min=0; input.max=max; input.step=1; input.value=event.offset;
    hint.dataset.help=event.shot+" · local frame 0–"+max; hint.textContent=hint.dataset.help;
    label.append(title,input,hint);fields.append(label);eventRows.push({event,input,hint,max});
    input.addEventListener("input",read);
  }
  id.addEventListener("input",read);
  document.querySelector("#reset-properties").onclick=()=>{
    for(const {name,spec,input} of rows) {
      if(spec.type==="boolean") input.checked=source[name]; else input.value=source[name];
    }
    for (const {event,input} of eventRows) input.value=event.offset;
    read();
  };
  form.addEventListener("submit",e=>{
    e.preventDefault();
    if (!read()) return;
    const blob=new Blob([JSON.stringify([{id:id.value,props,...(initialEvents.length?{events:offsets}:{})}],null,2)+"\n"],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const link=document.createElement("a");
    link.href=url; link.download=id.value+".json"; document.body.append(link);
    link.click(); link.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.value="Batch JSON downloaded · Run variants.py to create an editable project";
  });
  read();
})();

/* Wall-clock playback is confined to preview.html. The renderer seeks directly. */
(() => {
  "use strict";
  const {stage,seek,ready} = window.motion;
  const toggle = document.querySelector("#play"), range = document.querySelector("#frame-slider");
  const output = document.querySelector("#frame-status"), score = document.querySelector("audio");
  const byId = id => document.getElementById(id);
  const rail=byId("shot-rail"), playhead=byId("playhead"), select=byId("shot-select");
  const markerSelect=byId("marker-select"), previous=byId("prev-shot"), next=byId("next-shot");
  const summary=byId("shot-summary"), expect=byId("shot-expect");
  const count = stage.frames;
  let playing=false, start=0, request=0, desired=0, drawing=false, session=0;
  let pendingDraft=null;
  range.max = count-1;
  // All indices are on the resolved plan's absolute frame clock. Track widths
  // remain proportional even for single-frame cuts; the select is the full-size
  // keyboard alternative for short segments.
  let first=0, active=-1;
  const shots=stage.plan.shots.map((shot,index) => {
    const span={shot,start:first,end:first+shot.frames-1,index};
    first+=shot.frames;
    const button=document.createElement("button");
    button.type="button";
    button.style.flexGrow=String(shot.frames);
    button.textContent=shot.id;
    button.title=shot.id+" · F"+span.start+"–F"+span.end;
    button.setAttribute("aria-label",button.title);
    button.onclick=()=>go(span.start);
    rail.insertBefore(button,playhead);
    const option=document.createElement("option");
    option.value=String(index);
    option.textContent=shot.id+" · F"+span.start+"–F"+span.end;
    select.append(option);
    return {...span,button};
  });
  const markers=[];
  for (const item of stage.plan.qc?.reads ?? []) {
    markers.push({frame:item.start,label:"Read start · "+item.id},
                 {frame:item.end-1,label:"Read end · "+item.id});
  }
  for (const item of stage.plan.qc?.cues ?? [])
    markers.push({frame:item.frame,label:"Audio cue · "+item.id});
  let cut=0;
  for(const shot of stage.plan.shots){
    cut+=shot.frames;
    const t=stage.plan.transitions?.find(item=>item.after===shot.id);
    if(t) markers.push({frame:cut-t.out,label:"Dip start · "+shot.id},
      {frame:cut,label:"Dip cut · "+shot.id},{frame:cut+t.in-1,label:"Dip end · "+shot.id});
  }
  function updateMarkers() {
    markerSelect.replaceChildren(new Option("Jump to marker…",""));
    const all=[...markers,...(stage.plan.events ?? []).map(event=>({
      frame:stage.event(event.id),label:"Animation event · "+event.id}))];
    all.sort((a,b)=>a.frame-b.frame);
    for (const item of all) {
    const option=document.createElement("option");
    option.value=String(item.frame);
    option.textContent="F"+item.frame+" · "+item.label;
      markerSelect.append(option);
    }
    byId("marker-label").hidden=!all.length;
  }
  updateMarkers();
  // Read-only review: both burned and sidecar cues use the compiled
  // half-open frame intervals, never an approximate wall-clock conversion.
  const track=globalThis.MD_REVIEW_CAPTIONS;
  const captionSelect=byId("caption-select"), after=byId("caption-after");
  let lastVisible=null;
  if (track) {
    byId("caption-inspector").hidden=false;
    byId("caption-info").textContent=track.mode+" · "+track.cues.length+" cues · "+track.warnings.length+" review candidates — timing only, not audio transcription";
    for (const cue of track.cues) {
      const warnings=track.warnings.filter(w=>w.cue===cue.id);
      const label="F"+cue.start+"–"+(cue.end-1)+" · "+cue.cps+" chars/s · "+cue.text+
        (warnings.length?" · "+warnings.map(w=>w.code).join(", "):"");
      captionSelect.append(new Option(label,String(cue.id)));
    }
    const selected=()=>track.cues.find(c=>String(c.id)===captionSelect.value);
    const refresh=()=>{after.disabled=selected().end>=count;};
    captionSelect.onchange=()=>{refresh();go(selected().start);};
    byId("caption-first").onclick=()=>go(selected().start);
    byId("caption-last").onclick=()=>go(selected().end-1);
    after.onclick=()=>go(selected().end);
    refresh();
  }
  // These are already quantized PCM peak bins from the exact mastered score,
  // not transcript confidence, stereo loudness, or inferred voice activity.
  const peaks=globalThis.MD_PEAKS, wave=byId("waveform"), cueRail=byId("wave-cues");
  const audioReview=Boolean(score && Array.isArray(peaks) && peaks.length===count);
  const waveCues=[];
  if (audioReview) {
    byId("audio-review").hidden=false;
    const bins=Math.min(1000,count), bars=[];
    for(let i=0;i<bins;i++){
      const lo=Math.floor(i*count/bins), hi=Math.floor((i+1)*count/bins);
      let peak=0;
      for(let f=lo;f<hi;f++)peak=Math.max(peak,peaks[f]);
      const x=(i+.5)*1000/bins, height=48*peak;
      if(height>0)bars.push("M"+x+" "+(50-height)+"V"+(50+height));
    }
    byId("wave-bars").setAttribute("d",bars.join(" "));
    cueRail.hidden=!track;
    for(const cue of track?.cues ?? []){
      const span=document.createElement("span");
      span.style.left=cue.start/count*100+"%";
      span.style.width=(cue.end-cue.start)/count*100+"%";
      cueRail.append(span); waveCues.push({cue,span});
    }
    wave.onclick=e=>{
      if(!e.detail){ range.focus(); return; }
      const rect=wave.getBoundingClientRect();
      go(Math.floor((e.clientX-rect.left-wave.clientLeft)/wave.clientWidth*count));
    };
    // The decoded local score follows manual paused scrubbing as well as play.
    score.addEventListener("loadedmetadata",()=>{if(!playing)score.currentTime=desired/stage.fps;});
  }
  function syncAudio(frame){
    if(!audioReview)return;
    byId("wave-cursor").style.left="calc("+((frame+.5)/count*100)+"% - 1px)";
    byId("audio-frame").value="F"+frame+" · "+(frame/stage.fps).toFixed(2)+" s · "+
      (peaks[frame]>0?(20*Math.log10(peaks[frame])).toFixed(1)+" dBFS mono":"zero mono peak");
    for(const {cue,span} of waveCues)span.classList.toggle("active",cue.start<=frame && frame<cue.end);
  }
  function syncCaptions(frame) {
    if (!track) return;
    const visible=track.cues.filter(c=>c.start<=frame && frame<c.end);
    const key=visible.map(c=>c.id).join(",");
    if (key===lastVisible) return;
    lastVisible=key;
    byId("caption-now").textContent=visible.length?visible.map(c=>"Cue "+c.id+": "+c.text).join("\n"):"No caption at this frame";
  }
  function spanAt(frame) {
    return shots.find(span=>frame<=span.end) ?? shots[shots.length-1];
  }
  function go(frame) {
    stop();
    const target=MD.clamp(frame,0,count-1);
    if(score && score.readyState>=1)score.currentTime=target/stage.fps;
    show(target);
  }
  function sync(frame) {
    syncCaptions(frame);
    syncAudio(frame);
    playhead.style.left="calc("+((frame+.5)/count*100)+"% - 1px)";
    const span=spanAt(frame);
    if (active===span.index) return;
    if (active>=0) shots[active].button.removeAttribute("aria-current");
    active=span.index;
    span.button.setAttribute("aria-current","true");
    select.value=String(active);
    previous.disabled=active===0;
    next.disabled=active===shots.length-1;
    summary.textContent=(active+1)+" / "+shots.length+" · F"+span.start+"–F"+span.end+
      " · "+(span.shot.frames/stage.fps).toFixed(2)+" s";
    expect.textContent=span.shot.expect;
  }
  select.onchange=()=>go(shots[Number(select.value)].start);
  previous.onclick=()=>{ const span=spanAt(desired); if(span.index>0)go(shots[span.index-1].start); };
  next.onclick=()=>{ const span=spanAt(desired); if(span.index+1<shots.length)go(shots[span.index+1].start); };
  byId("shot-start").onclick=()=>go(spanAt(desired).start);
  byId("shot-mid").onclick=()=>{ const span=spanAt(desired); go(span.start+Math.floor(span.shot.frames/2)); };
  byId("shot-end").onclick=()=>go(spanAt(desired).end);
  markerSelect.onchange=()=>{ if(markerSelect.value!=="")go(Number(markerSelect.value)); markerSelect.value=""; };
  function stop() {
    session++;
    cancelAnimationFrame(request);
    playing=false;
    score?.pause();
    toggle.textContent="Play";
  }
  function fail(error) {
    stop();
    output.value=error.message;
    console.error(error);
  }
  async function show(frame) {
    desired=frame;
    range.value=frame;
    if (drawing) return;
    drawing=true;
    try {
      // While an image is decoding, coalesce rapid slider events into the newest ask.
      await ready;
      while (stage.frame!==desired || pendingDraft!==null) {
        const refresh=pendingDraft!==null;
        if (refresh) {
          stage.plan.props=pendingDraft.props;
          if (pendingDraft.events) stage.plan.events=pendingDraft.events;
          pendingDraft=null;
          updateMarkers();
        }
        await seek(desired,refresh);
      }
      output.value=stage.shot.id + "   " + (stage.frame/stage.fps).toFixed(2) +
        " s   ·   " + stage.frame + " / " + (count-1);
      const dip=stage.transition();
      if(dip) output.value+="   ·   Dip "+Math.round(dip.opacity*100)+"%";
      sync(stage.frame);
    } catch (error) { fail(error); }
    finally { drawing=false; }
  }
  function tick() {
    const elapsed = score ? score.currentTime : (performance.now()-start)*.001;
    const frame = Math.floor(stage.fps*elapsed);
    show(score?.ended ? count-1 : MD.clamp(frame,0,count-1));
    // Chrome can report currentTime === duration before the final audio event.
    if (score ? score.ended : frame >= count) return stop();
    request=requestAnimationFrame(tick);
  }
  async function play() {
    if (playing) return stop();
    const id=++session;
    playing=true;
    toggle.textContent="Pause";
    if (desired === count-1) show(0);
    start=performance.now()-1000*desired/stage.fps;
    if (score) {
      const seconds=desired/stage.fps;
      if (score.currentTime !== seconds) score.currentTime=seconds;
      try { await score.play(); }
      catch (error) {
        if (id===session) fail(error);
        return;
      }
    }
    if (id===session) tick();
  }
  score?.addEventListener("ended",() => {
    if (playing && score.ended) {
      show(count-1);
      stop();
    }
  });
  score?.addEventListener("error",() => fail(Error("Cannot play score.wav")));
  toggle.onclick=play;
  range.oninput=() => go(Number(range.value));
  document.addEventListener("keydown", e => {
    // Native select controls must retain their keyboard navigation; space on
    // a timeline button activates that button, not the transport.
    if (e.target.matches?.("select,textarea,input:not([type=range])")) return;
    if (e.key === " " && !e.target.matches?.("button")) {
      e.preventDefault();
      play();
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      go(desired + (e.key === "ArrowRight" ? 1 : -1));
    }
  });
  function jump(){
    const value=new URLSearchParams(location.hash.slice(1)).get("frame");
    const n=Number(value);
    go(Number.isInteger(n)?n:0);
  }
  window.addEventListener("hashchange",jump);
  window.motion.updatePreviewProps = (props,events) => {
    stop();
    pendingDraft={props:{...props},events};
    return show(desired);
  };
  jump();
})();

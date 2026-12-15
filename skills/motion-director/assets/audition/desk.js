/* One audio clock for every stem. Only the muted picture follows that clock. */
"use strict";
(() => {
  const session=globalThis.MD_LISTEN;
  const {roles,rate,samples,frames,shots,cues}=session;
  const [num,den=1]=session.fps.split("/").map(Number);
  const fps=num/den,$=selector=>document.querySelector(selector);
  const video=$("video"), status=$("#status"), seek=$("#seek");
  const keys=["master",...roles], buffers={}, filled={}, tracks={}, gains={};
  const names={music:["配乐","Music"],voice:["人声","Voice"],effect:["音效","Effects"]};
  const colors={music:"#9fbcff",voice:"#fcce6f",effect:"#80dac2"};
  const seconds=frame=>frame/fps, db=level=>20*Math.log10(level);
  const text=(cn,en)=>english?en:cn;
  const set=(q,s)=>{$(q).textContent=s;};
  const pressed=(button,active)=>button.setAttribute("aria-pressed",String(active));
  const clampFrame=f=>Math.max(0,Math.min(frames-1,Math.floor(f)));
  const make=(tag,host,cls)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    host.append(node);
    return node;
  };
  let english=false, ready=false, failed=false, frame=0, active=false, remix=false;
  let loop=false, region=null, headroom=1, clock=null, token=0, task=0, running=null;
  function stamp(f){
    const ms=Math.round(seconds(f)*1000),pad=n=>String(n).padStart(2,"0");
    return pad(Math.floor(ms/60000))+":"+pad(Math.floor(ms/1000)%60)+"."+String(ms%1000).padStart(3,"0");
  }
  function notice(message="",bad=false){
    status.toggleAttribute("data-error",bad);
    status.textContent=message;
  }
  function help(){
    if(!ready||failed)return;
    notice(remix?text("B · 试听调整后的分轨。导出包含整片与当前独听、静音设置。",
                    "B · The WAV includes the full duration with the current solo and mute settings."):
                 text("A · 正在使用原始母带。调节任意分轨即可切换到 B。",
                    "A · Original PCM master. Adjust any channel to hear B."));
  }
  function gain(key){
    if(key==="master")return remix?0:1;
    const t=tracks[key];
    return remix&&!t.mute&&(!roles.some(k=>tracks[k].solo)||t.solo)?10**(t.db/20):0;
  }
  function updateMix(b){
    remix=b;
    pressed($("#original"),!b);
    pressed($("#edit"),b);
    const now=clock?.currentTime;
    for(const key of keys){
      const value=gain(key);
      if(gains[key])gains[key].gain.setTargetAtTime(value,now,.006);
      if(key==="master")continue;
      const t=tracks[key];
      pressed(t.muteButton,t.mute);pressed(t.soloButton,t.solo);
      t.slider.value=t.db;
      t.out.textContent=t.db.toFixed(1)+" dB";
      t.wave.style.opacity=b&&!value?".22":"1";
    }
    $("#save").disabled=!ready||!b||!roles.some(gain);
    help();
  }
  function row(key){
    const t=tracks[key]={mute:false,solo:false,db:0};
    const strip=make("div",$("#channels"),"strip");
    strip.style.setProperty("--tone",colors[key]);
    strip.dataset.role=key;
    t.name=make("strong",strip);
    for(const field of ["mute","solo"]){
      const button=make("button",strip);
      button.disabled=true;
      t[field+"Button"]=button;
      button.onclick=()=>{
        t[field]=!t[field];
        if(t[field])t[field==="mute"?"solo":"mute"]=false;
        updateMix(true);
      };
    }
    const trim=make("div",strip,"trim");
    t.slider=make("input",trim);
    Object.assign(t.slider,{type:"range",min:-36,max:0,step:.5,value:0,disabled:true});
    t.slider.oninput=()=>{t.db=Number(t.slider.value);updateMix(true);};
    t.out=make("output",trim);
    t.wave=make("canvas",$("#waves"));
    t.wave.setAttribute("aria-hidden","true");
  }
  function wave(key){
    const canvas=tracks[key].wave;
    const w=canvas.width=1500,h=canvas.height=150,c=canvas.getContext("2d");
    const left=buffers[key].getChannelData(0),right=buffers[key].getChannelData(1);
    const peaks=[];
    let peak=0;
    for(let x=0;x<w;x++){
      const b=Math.floor((x+1)*samples/w);
      let top=0;
      for(let i=Math.floor(x*samples/w);i<b;i++)top=Math.max(top,Math.abs(left[i]),Math.abs(right[i]));
      peak=Math.max(peak,top);
      peaks.push(top);
    }
    c.fillStyle=colors[key];
    for(let x=0;x<w;x++){
      const r=Math.max(1,Math.min(h/2-2,Math.sqrt(peaks[x])*h*.47));
      c.fillRect(x,h/2-r,1,r*2);
    }
    return peak;
  }
  function readout(f){
    frame=clampFrame(f);
    seek.value=frame;
    set("#position",stamp(frame));
    set("#frame","F"+frame+" / "+(frames-1));
    $("#rail").style.setProperty("--at",100*frame/Math.max(1,frames-1)+"%");
    seek.setAttribute("aria-valuetext",stamp(frame)+" F"+frame);
  }
  function transport(){
    set("#play",active?text("Ⅱ　暂停","Ⅱ  Pause"):text("▶　播放","▶  Play"));
    pressed($("#loop"),loop);
    const s=$("#selection");
    s.hidden=!loop||!region;
    if(!s.hidden){
      s.style.left=100*region.start/frames+"%";
      s.style.width=100*(region.end-region.start)/frames+"%";
    }
  }
  function labels(){
    document.documentElement.lang=text("zh-Hans","en");
    const title=text("分轨试听","Audio desk");
    document.title=session.title+" · "+title;
    set("#language",text("EN","中文"));set("#edition",title);
    set("#format","48 kHz　/　"+session.fps+" fps　/　"+stamp(frames));
    set("h1",session.title);
    set("#loop",text("循环","Loop"));
    $("#back").title=text("上一帧","Previous frame");
    $("#next").title=text("下一帧","Next frame");
    set("#section",text("跳到镜头","Go to shot"));set("#point",text("提前半秒听","Cue with pre-roll"));
    $("#shots").options[0].text=text("选择镜头","Choose shot");
    $("#cues").options[0].text=cues.length?text("选择落点","Choose cue"):text("未标记","No cues");
    set("#original",text("A　原混音","A   Original"));set("#edit",text("B　调音","B   Adjust"));
    set("#level",text("监听补偿 ","Monitor trim ")+db(headroom).toFixed(1)+" dB");
    set("#reset",text("还原","Reset"));set("#save",text("导出 B · WAV","Save B · WAV"));
    seek.setAttribute("aria-label",text("移动至帧","Seek frame"));
    for(const key of roles){
      const t=tracks[key],name=text(...names[key]);
      t.name.textContent=name;
      t.muteButton.textContent=text("静音","Mute");
      t.soloButton.textContent=text("独听","Solo");
      for(const button of [t.muteButton,t.soloButton])
        button.setAttribute("aria-label",name+" "+button.textContent);
      t.slider.setAttribute("aria-label",name+" dB");
    }
    set("#usage",text("拖动波形定位。空格播放，方向键逐帧，A 和 B 键切换混音。",
                      "Drag across the waves to seek. Space plays, arrows step, A and B switch mixes."));
    set("#credits",text("监听说明与来源","Monitoring and sources"));
    const info=$("#info");
    info.replaceChildren();
    const messages=[
      text("监听补偿同时作用于 A 和 B，给独听和切换留出余量。导出的 B 不含这层衰减。",
           "A and B share monitor headroom for solo and switching. The WAV omits this trim."),
      text("波形以平方根显示峰值。试听含分轨原有的混响和人声避让。请另行核对编码后的音画同步。",
           "Wave height uses square-root peaks. Reverb and existing ducking remain. Check sync on the encoded movie separately."),
      text("分轨重加与 16 位母带最大差值 ","Unity remix error in 16-bit units ")+session.errorLsb.toFixed(3),
      "PCM WAV · SHA-256 "+session.sha256];
    if(session.picture)messages.push("MP4 · SHA-256 "+session.picture.sha256);
    for(const s of messages)make("p",info).textContent=s;
    transport();updateMix(remix);
  }

  function displayedTime(){
    const t=clock.getOutputTimestamp?.();
    if(t?.contextTime>0&&t.performanceTime>0){
      return Math.min(clock.currentTime,t.contextTime+(performance.now()-t.performanceTime)/1000);
    }
    if(t&&clock.currentTime<.15)return 0;
    return clock.currentTime-(clock.outputLatency||0);
  }
  function stop(){
    ++token;
    active=false;cancelAnimationFrame(task);
    if(running){
      const {sources,gate}=running,now=clock.currentTime;
      gate.gain.cancelScheduledValues(now);
      gate.gain.setTargetAtTime(0,now,.002);
      for(const source of sources)source.stop(now+.016);
      running=null;
    }
    for(const key of keys)delete gains[key];
    if(session.picture){video.pause();video.playbackRate=1;}
    transport();
  }
  function fail(error){
    if(failed)return;
    stop();failed=true;
    notice(text("无法继续播放，请检查图片和音轨文件。","Playback failed. Check the picture and audio files. ")+
      String(error?.message||error),true);
  }
  function tick(){
    if(!running)return;
    const r=running;
    const elapsed=displayedTime()-r.start;
    const t=r.position=Math.max(r.position,r.offset+elapsed);
    // Cold audio devices can take a few refreshes to start. Keep frame one in
    // place until the scheduled sample reaches the output clock.
    if(session.picture&&!r.started&&elapsed>=.004){
      r.started=true;
      video.play().catch(err=>{if(r===running)fail(err);});
    }
    if(t>=r.stop){
      stop();
      if(loop&&region){
        readout(region.start);
        play();
      }else readout(frames-1);
      return;
    }
    readout(t*fps);
    // The PCM is never stretched to follow a slow or stalled video decoder.
    if(session.picture&&r.started&&!video.paused&&!video.seeking&&!video.ended){
      const delta=t-video.currentTime;
      if(Math.abs(delta)>.1&&performance.now()>r.recover){
        video.currentTime=t;r.recover=performance.now()+240;
      }else{
        const speed=Math.abs(delta)<.009?1:1+Math.max(-.035,Math.min(.035,delta*.9));
        if(Math.abs(video.playbackRate-speed)>.002)video.playbackRate=speed;
      }
    }
    task=requestAnimationFrame(tick);
  }
  async function play(){
    if(!ready||active||failed)return;
    const id=++token;
    active=true;
    if(loop&&region&&(frame<region.start||frame>=region.end))readout(region.start);
    else if(frame===frames-1&&(!loop||!region))readout(0);
    transport();
    try{
      if(!clock)clock=new AudioContext();
      if(session.picture)video.currentTime=seconds(frame);
      await clock.resume();
      if(token!==id)return;
      const gate=clock.createGain();
      gate.connect(clock.destination);
      const sources=[];
      for(const key of keys){
        const src=clock.createBufferSource(),amp=clock.createGain();
        src.buffer=buffers[key];
        amp.gain.value=gain(key);
        src.connect(amp);amp.connect(gate);
        sources.push(src);gains[key]=amp;
      }
      const offset=Math.round(seconds(frame)*rate)/rate;
      const end=loop&&region?region.end:frames;
      const until=Math.min(samples,Math.round(seconds(end)*rate))/rate;
      const start=clock.currentTime+.012;
      const duration=until-offset,fade=Math.min(duration/3,.006);
      gate.gain.setValueAtTime(0,start);
      gate.gain.linearRampToValueAtTime(headroom,start+fade);
      gate.gain.setValueAtTime(headroom,start+duration-fade);
      gate.gain.linearRampToValueAtTime(0,start+duration);
      running={sources,gate,position:offset,offset,start,stop:until,recover:performance.now()+100};
      for(const src of sources)src.start(start,offset,duration);
      tick();
    }catch(err){if(token===id)fail(err);}
  }
  function locate(f,again=false){
    stop();
    readout(f);
    if(loop&&region&&(frame<region.start||frame>=region.end))loop=false;
    if(session.picture)video.currentTime=seconds(frame+.2);
    transport();
    if(again)play();
  }
  function choose(which){
    const again=active;
    if(which==="shots"){
      $("#cues").value="";
      region=shots[Number($("#shots").value)];
    }else{
      $("#shots").value="";
      const f=cues[Number($("#cues").value)].frame;
      region={start:Math.max(0,f-Math.round(fps*.5)),end:Math.min(frames,f+Math.round(fps*1.5))};
    }
    locate(region.start,again);
  }
  function controls(){
    seek.max=frames-1;
    const add=(q,items,label)=>{
      const list=$(q);
      list.add(new Option("",""));
      items.forEach((item,i)=>list.add(new Option(label(item),i)));
      list.onchange=()=>{
        if(list.value!=="")choose(list.id);
        else{region=null;loop=false;locate(frame,active);}
      };
    };
    add("#shots",shots,x=>x.name+" · "+stamp(x.start));
    add("#cues",cues,x=>x.name+" · F"+x.frame);
    for(let i=0;i<4;i++){
      const tick=make("span",$("#ruler"));
      tick.textContent=stamp(Math.round(frames*i/4)).slice(0,5);
      tick.style.left=25*i+"%";
    }
    for(const key of roles)row(key);
    $("#original").onclick=()=>updateMix(false);
    $("#edit").onclick=()=>updateMix(true);
    $("#reset").onclick=()=>{
      for(const key of roles)Object.assign(tracks[key],{mute:false,solo:false,db:0});
      updateMix(false);
    };
    $("#language").onclick=()=>{english=!english;labels();};
    $("#play").onclick=()=>active?stop():play();
    $("#loop").onclick=()=>{
      if(!region||frame<region.start||frame>=region.end){
        region=shots.find(x=>frame>=x.start&&frame<x.end);
        $("#shots").value=String(shots.indexOf(region));
        $("#cues").value="";
      }
      loop=!loop;
      locate(frame,active);
    };
    $("#back").onclick=()=>locate(frame-1);
    $("#next").onclick=()=>locate(frame+1);
    $("#save").onclick=save;
    seek.oninput=()=>{
      if(region&&(seek.valueAsNumber<region.start||seek.valueAsNumber>=region.end)){
        region=null;loop=false;
        $("#shots").value="";$("#cues").value="";
      }
      locate(seek.valueAsNumber);
    };
    document.addEventListener("visibilitychange",()=>{if(document.hidden&&active)stop();});
    document.addEventListener("keydown",e=>{
      if(!ready||e.ctrlKey||e.metaKey||e.altKey||e.target.matches("input,select,summary"))return;
      if(e.code==="Space"&&!e.target.matches("button"))$("#play").click();
      else if(e.key==="ArrowLeft"||e.key==="ArrowRight")locate(frame+(e.key==="ArrowLeft"?-1:1));
      else if(["a","b"].includes(e.key.toLowerCase()))updateMix(e.key.toLowerCase()==="b");
      else return;
      e.preventDefault();
    });
    if(session.picture){
      $(".picture").hidden=false;
      video.onerror=()=>fail("picture.mp4");
      video.muted=true;
      video.src="picture.mp4";
    }else $(".lead").classList.add("no-picture");
    readout(0);labels();
  }

  function save(){
    if(!ready||!remix)return;
    if(active)stop();
    const mix=roles.filter(gain).map(k=>[gain(k),buffers[k].getChannelData(0),buffers[k].getChannelData(1)]);
    const header=new ArrayBuffer(44),view=new DataView(header);
    const word=(i,s)=>[...s].forEach((c,k)=>view.setUint8(i+k,c.charCodeAt(0)));
    const int=(i,n)=>view.setUint32(i,n,true),short=(i,n)=>view.setUint16(i,n,true);
    word(0,"RIFF");int(4,samples*4+36);word(8,"WAVEfmt ");int(16,16);short(20,1);
    short(22,2);int(24,rate);int(28,rate*4);short(32,4);short(34,16);word(36,"data");int(40,samples*4);
    const audio=new DataView(new ArrayBuffer(samples*4));
    let peak=0;
    for(let i=0;i<samples;i++){
      for(let channel=0;channel<2;channel++){
        let value=0;
        for(const track of mix)value+=track[0]*track[channel+1][i];
        const q=Math.round(value*32768);
        if(q>32767||q< -32768||!Number.isFinite(q)){
          notice(text("导出会削波。请降低独听或混合音量后重试。",
                      "This export would clip. Lower the channel levels and try again."),true);
          return;
        }
        peak=Math.max(Math.abs(q),peak);
        audio.setInt16(i*4+channel*2,q,true);
      }
    }
    if(!peak){notice(text("当前混音没有信号。","The mix is silent."),true);return;}
    const link=make("a",document.body);
    link.download="mix-B-"+session.sha256.slice(0,8)+".wav";
    link.href=URL.createObjectURL(new Blob([header,audio],{type:"audio/wav"}));
    link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    notice(text("B 已生成。采样峰值 ","B is ready. Sample peak ")+db(peak/32768).toFixed(1)+
      " dBFS · "+text("交付前复查响度和真峰值。","Recheck loudness and true peak before delivery."));
  }

  globalThis.MD_CHUNK=(key,offset,encoded)=>{
    if(failed)return;
    try{
      if(ready||!keys.includes(key)||(filled[key]||0)!==offset)throw Error("audio.js");
      const chunk=atob(encoded),bytes=new Uint8Array(chunk.length);
      for(let i=0;i<bytes.length;i++)bytes[i]=chunk.charCodeAt(i);
      const data=new DataView(bytes.buffer),master=key==="master",stride=master?4:8;
      const count=bytes.length/stride;
      if(!Number.isInteger(count)||offset+count>samples)throw Error(key);
      if(!buffers[key])buffers[key]=new AudioBuffer({length:samples,sampleRate:rate,numberOfChannels:2});
      for(let ch=0;ch<2;ch++){
        const values=buffers[key].getChannelData(ch);
        for(let i=0;i<count;i++){
          const ptr=(i*2+ch)*(stride/2);
          values[offset+i]=master?data.getInt16(ptr,true)/32768:data.getFloat32(ptr,true);
        }
      }
      filled[key]=offset+count;
    }catch(err){fail(err);}
  };
  globalThis.MD_READY=()=>{
    if(failed)return;
    if(!keys.every(k=>filled[k]===samples)){fail("Incomplete audio.js");return;}
    const sum=roles.reduce((n,k)=>n+wave(k),0);
    headroom=Math.min(1,.94/sum);
    ready=true;
    document.querySelectorAll("button,input,select").forEach(node=>{node.disabled=false;});
    $("#cues").disabled=!cues.length;
    $("main").setAttribute("aria-busy","false");
    labels();
  };
  window.addEventListener("load",()=>{if(!ready)fail("audio.js");});
  controls();
})();

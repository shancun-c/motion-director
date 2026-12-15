/* Editable Studio scene for a resolved cut list. All time is derived from the current frame. */
(() => {
  "use strict";
  const {mix,clamp,ease} = MD;
  function lensAt(keys,frame){
    if(!keys)return [.5,.5,1];
    const i=keys.findIndex(k=>k[0]>frame);
    if(i<0)return keys.at(-1).slice(1);
    if(i===0)return keys[0].slice(1);
    const a=keys[i-1],b=keys[i],dt=b[0]-a[0],u=(frame-a[0])/dt;
    // Monotone cubic segments carry velocity through waypoints and stop at a turn.
    function tangent(k,j){
      if(k===0||k===keys.length-1)return 0;
      const l=keys[k-1],m=keys[k],r=keys[k+1];
      const before=m[0]-l[0],after=r[0]-m[0];
      const left=(m[j]-l[j])/before,right=(r[j]-m[j])/after;
      if(left*right<=0)return 0;
      const v=before+2*after,w=after+2*before;
      return (v+w)/(v/left+w/right);
    }
    return [1,2,3].map(j=>mix(a[j],b[j],ease.smooth(u))+
      dt*u*(1-u)*((1-u)*tangent(i-1,j)-u*tangent(i,j)));
  }

  function plate(s,c,shot,f,protect){
    const {w,h}=s;
    c.fillStyle=s.theme.paper;
    c.fillRect(0,0,w,h);
    if(!shot.plate)return;
    const media=s.asset(shot.id);
    if(!media)throw Error("Missing picture for "+shot.id+" at "+s.frame);
    const [u,v,zoom]=lensAt((s.tall&&shot.portraitLens)||shot.lens,f);
    const {naturalWidth:iw,naturalHeight:ih}=media;
    const scale=Math.max(w/iw,h/ih)*zoom;
    const dw=iw*scale,dh=ih*scale;
    // Hold the requested subject in the centre until that would expose a source edge.
    const x=clamp(w/2-u*dw,w-dw,0),y=clamp(h/2-v*dh,h-dh,0);
    c.drawImage(media,x,y,dw,dh);
    if(shot.keep&&protect){
      const [left,top,width,height]=shot.keep;
      s.reserve(shot.id+"-subject",x+left*dw,y+top*dh,width*dw,height*dh,{safe:false});
    }
    if(shot.title){
      const shade=c.createLinearGradient(0,h-520,0,h);
      shade.addColorStop(0,"rgba(5,8,12,0)");
      shade.addColorStop(.62,"rgba(5,8,12,.80)");
      shade.addColorStop(1,"rgba(5,8,12,.92)");
      c.fillStyle=shade;
      c.fillRect(0,h-520,w,520);
    }
  }

  // Composite one complete incoming picture so transparent art is flattened only once.
  let buffer;
  function blend(s,shot,local,n){
    const {width,height}=s.canvas;
    if(!buffer||buffer.width!==width||buffer.height!==height){
      buffer=document.createElement("canvas");
      buffer.width=width;
      buffer.height=height;
    }
    const c=buffer.getContext("2d",{willReadFrequently:true});
    c.setTransform(s.scale,0,0,s.scale,0,0);
    plate(s,c,shot,local,false);
    s.scope(ctx=>{
      ctx.setTransform(1,0,0,1,0,0);
      ctx.globalAlpha=(local+1)/(n+1);
      ctx.drawImage(buffer,0,0);
    });
  }

  function lettering(s,shot,local,audit=true){
    const {w,h,theme}=s;
    const p=MD.progress(local,0,shot.reveal);
    const card=!shot.plate, color=card?theme.ink:"#ffffff";
    const x=card?w/2:w*.075;
    const y=card?h/2+(shot.subtitle?13:54):h-(s.tall?227:186)+(shot.subtitle?0:69);
    const common={x,p,audit,align:card?"center":"left",maxWidth:w*.85,color};
    if(card){
      const span=60+ease.glide(clamp((local+1)/(shot.frames-(shot.dissolve||0))))*75;
      s.line(x-span,y-195,x+span,y-195,theme.accent,7);
    }
    s.use("type.mask",{...common,id:shot.id+"-title",text:shot.title,y,
      size:card?164:94,weight:card?700:600,font:theme.display});
    if(shot.subtitle)s.use("type.mask",{...common,id:shot.id+"-subtitle",text:shot.subtitle,
      y:y+(card?116:80),size:card?53:42,tracking:.045,weight:500,font:theme.sans});
  }

  globalThis.drawFrame=s=>{
    const {shot,local}=s,n=shot.dissolve||0;
    if(local<n){
      const all=s.plan.shots, previous=all[all.indexOf(shot)-1];
      plate(s,s.c,previous,previous.frames+local,false);
      if(previous.title)lettering(s,previous,previous.frames-1-(previous.dissolve||0),false);
      blend(s,shot,local,n);
    }else{
      plate(s,s.c,shot,local,true);
      if(shot.title)lettering(s,shot,local-n);
    }
  };
})();

/* Transitions reveal a callback through a matte. Camera moves keep world coordinates intact. */
(() => {
  "use strict";
  const {register, mix, ease, clamp} = MD;

  register("cut.iris", (s,o,p) => {
    if (p <= 0) return;
    const {x=s.w/2,y=s.h/2,content,rim=0,color=s.theme.accent} = o;
    const r = (Math.hypot(Math.max(x,s.w-x), Math.max(y,s.h-y))+rim+1)*clamp(p);
    const c=s.c;
    s.scope(() => {
      c.beginPath();
      c.arc(x,y,r,0,MD.TAU);
      c.clip();
      content(s);
    });
    if (rim>0 && p<1) {
      c.strokeStyle=color;
      c.lineWidth=rim;
      c.beginPath();
      c.arc(x,y,r,0,MD.TAU);
      c.stroke();
    }
    return r;
  });

  register("cut.shutters", (s,o,p) => {
    if (p<=0) return;
    const {count=8,stagger=.4,slant=0,content} = o;
    if (!Number.isInteger(count) || count<1 || count>256 || !(stagger>=0 && stagger<1))
      throw Error("Use 1–256 slats and a stagger in [0,1)");
    const c=s.c;
    if (p>=1) return content(s);
    const over=Math.abs(slant), step=(s.w+over)/count, bottom=s.h+2;
    c.beginPath();
    for (let i=0; i<count; i++) {
      const u=ease.glide(clamp((p-stagger*i/Math.max(1,count-1))/(1-stagger)));
      if (!u) continue;
      const a=step*i-Math.max(slant,0)-1;
      const b=a+u*(step+2);
      c.moveTo(a,-1);
      c.lineTo(b,-1);
      c.lineTo(b+slant,bottom);
      c.lineTo(a+slant,bottom);
      c.closePath();
    }
    c.clip();
    content(s);
  });

  // Fit a screen, window or playing card to a new layout. Carry its coordinates as well as its radius.
  register("cut.match", (s,o,p) => {
    const {from,to={x:0,y:0,w:s.w,h:s.h,r:0},content} = o;
    const box={};
    for(const key of ["x","y","w","h","r"]) box[key]=mix(from[key]??0,to[key]??0,clamp(p));
    if (box.w<=0 || box.h<=0 || box.r<0) throw Error("Invalid shared rectangle");
    const c=s.c;
    c.beginPath();
    c.roundRect(box.x,box.y,box.w,box.h,box.r);
    c.clip();
    content(box,s);
    return box;
  });

  register("camera.dolly", (s,o,p) => {
    const {from=[s.w/2,s.h/2,1],to,pivot=[s.w/2,s.h/2],content} = o;
    if (!(from[2]>0 && to[2]>0)) throw Error("Dolly needs two positive lens scales");
    // Geometric interpolation gives the same perceived travel per stop in either direction.
    const zoom = Math.exp(mix(Math.log(from[2]),Math.log(to[2]),p));
    const x=mix(from[0],to[0],p), y=mix(from[1],to[1],p);
    s.c.translate(...pivot);
    s.c.scale(zoom,zoom);
    s.c.translate(-x,-y);
    content(s,{x,y,zoom});
    return {x,y,zoom};
  });

  register("camera.parallax",(s,o,p)=>{
    const {travel=[120,0],push=0,layers,center=[s.w/2,s.h/2]}=o;
    // Each positive z is its plane's distance from the starting eye. Keep the eye in front.
    const ordered=[...layers].sort((a,b)=>b.z-a.z);
    ordered.forEach(({z,content})=>{
      if (!(z>0 && z>push*p)) throw Error("Parallax plane crossed the camera");
      const zoom=z/(z-push*p);
      s.scope(c=>{
        c.translate(center[0]-travel[0]*p*zoom/z, center[1]-travel[1]*p*zoom/z);
        c.scale(zoom,zoom);
        c.translate(-center[0],-center[1]);
        content(s,{z,zoom});
      });
    });
  });
})();

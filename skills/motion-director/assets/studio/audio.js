/* A measured row of peaks, extruded into perspective and twisted about its long axis. */
(() => {
  "use strict";
  const {register,mix,clamp,TAU}=MD;
  const rgb=hex=>{
    if(!/^#[0-9a-f]{6}$/i.test(hex)) throw Error("Use a six-digit hex color for the reeds");
    return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  };
  const paint=values=>"rgb("+values.map(v=>Math.round(clamp(v,0,255))).join(",")+")";
  // Recompute the attack/release envelope in a bounded window, including reverse seeks.
  register("audio.pulse",(s,o)=>{
    const {x,y,peaks=s.peaks,frame=Math.round(s.frame),floor=.06,ceiling=1,attack=1,release=14,
           radius=80,expand=.78,color=s.theme.accent,content}=o;
    if (!peaks.length || !Number.isInteger(frame) || !(floor<ceiling) ||
        ![attack,release].every(v=>Number.isInteger(v) && v>=1 && v<=600))
      throw Error("Use measured peaks, ordered thresholds and whole attack/release frames");
    let amount=0;
    for(let i=Math.max(0,frame-release+1);i<Math.min(peaks.length,frame+attack);i++){
      if(!Number.isFinite(peaks[i])) throw Error("Invalid peak at "+i);
      const strength=clamp((Math.abs(peaks[i])-floor)/(ceiling-floor));
      const weight=i>frame ? 1-(i-frame)/attack : (1-(frame-i)/release)**2;
      amount=Math.max(amount,strength*weight);
    }
    const scale=1+expand*amount;
    if(content) content({amount,scale,frame});
    else if(x!==undefined && y!==undefined) s.circle(x,y,radius*scale,color);
    return amount;
  });

  register("audio.reeds",(s,o,p)=>{
    const {x,y,w,h,peaks=s.peaks,open=1,phase=p,energy=0,gap=.38,floor=6,
      color=s.theme.accent, highlight="#ffedc8", twist=1.26, depth=.72} = o;
    if (!peaks.length || !peaks.every(Number.isFinite) || !(gap>=0 && gap<1) ||
        !(w>0 && h>0 && floor>=0 && Number.isFinite(floor) && depth>=0 && depth<=1)) throw Error("Invalid reed dimensions, peaks, gap or depth");
    const d=clamp(open), base=rgb(color), spec=rgb(highlight);
    const n=peaks.length, step=w/n, focal=Math.max(h*5,w*1.25);
    const t=phase*TAU;
    const c=s.c;
    const rods=[];
    const amplitude=i=>clamp(Math.abs(peaks[clamp(i,0,n-1)]));
    const smooth=i=>(amplitude(i-2)+2*amplitude(i-1)+3*amplitude(i)+
                        2*amplitude(i+1)+amplitude(i+2))/9;

    for (let i=0;i<n;i++){
      const u=(i+.5)/n, angle=(u*twist*TAU-t*1.12+.7)*d;
      const beat=Math.exp(-(((u-p)*6.5)**2));
      const a=amplitude(i), b=smooth(i);
      const radius=step*(1-gap)/2;
      const length=mix((floor+a*(h-floor))/2,h*(.43+b*.61+.20*beat*clamp(energy)),d);
      const phaseY=TAU*u-t*.71+1.25;
      const cx=w*(u-.5)*(1+d*.25);
      const cy=d*h*(Math.sin(phaseY)*.32-.10*Math.sin(u*TAU*2-t));
      const cz=d*h*Math.cos(phaseY)*.45;
      const zOffset=length*Math.sin(angle);
      const yOffset=length*Math.cos(angle);
      const project=sign=>{
        const z=cz+sign*zOffset;
        const k=focal/(focal-z*depth);
        return [x+w/2+k*(cx+d*z*.30*Math.sin(t*.53+1)),y+k*(cy+sign*yOffset),z,k];
      };
      const from=project(-1),to=project(1);
      rods.push({from,to,angle,radius,beat,u,i,cz});
    }
    // Use short segments where two tines can cross in projection.
    const strokes=[];
    const slices=1+Math.ceil(d*9);
    for(const rod of rods){
      const {from,to}=rod;
      let a=from;
      for(let j=1;j<=slices;j++){
        const b=from.map((k,v)=>mix(k,to[v],j/slices));
        strokes.push({a,b,rod,z:(a[2]+b[2])*.5,first:j===1,last:j===slices});
        a=b;
      }
    }
    strokes.sort((a,b)=>a.z-b.z);
    c.lineCap="round";
    for (const {a,b,rod,z,first,last} of strokes) {
      const {u,radius,angle,beat}=rod;
      const k=(a[3]+b[3])/2;
      const r=radius*k*(1+.27*d);
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
      const nx=dy/(len||1)*r,ny=-dx/(len||1)*r;
      const angleLight=Math.sin(angle-.95);
      const intensity=.44+.91*clamp(.46+z/h*.64-.17*angleLight);
      const hot=clamp(.16-.17*angleLight+.88*beat+.4*z/h);
      const shade=(mul,light=0)=>paint(base.map((v,i)=>mix(v,
          mix(v*intensity*mul,spec[i],clamp(light*hot)),d)));
      const gradient=c.createLinearGradient(a[0]-nx,a[1]-ny,a[0]+nx,a[1]+ny);
      gradient.addColorStop(0,shade(.45,.36));
      gradient.addColorStop(.19,shade(1.19,.98));
      gradient.addColorStop(.41,shade(1.08,.32));
      gradient.addColorStop(.83,shade(.79,.06));
      gradient.addColorStop(1,shade(.45,.44));
      c.strokeStyle=gradient;
      c.lineWidth=2*r;
      c.beginPath();
      const inset=Math.min(len*.49,r)*(1-d)/(len||1);
      c.moveTo(a[0]+(first?dx*inset:0),a[1]+(first?dy*inset:0));
      c.lineTo(b[0]-(last?dx*inset:0),b[1]-(last?dy*inset:0));
      c.stroke();
    }
    return rods;
  });
})();

/* Pocket recorder, in millimetres. The same face plate is used at every focal length. */
(() => {
  "use strict";
  const fragment = String.raw`
uniform vec3 pose;
uniform vec3 aim;
uniform vec2 offset;
uniform float aperture;
uniform float viewHeight;
uniform float lens;
uniform float push;
uniform float light;
uniform float samples;
uniform float led;
uniform sampler2D plate;
uniform sampler2D oled;

const vec3 copper = vec3(.95,.062,.0045);
const vec2 button = vec2(-13.9,-29.0);
const vec2 dial = vec2(13.9,-29.0);
const vec2 screen = vec2(0.,-4.0);
const vec2 panel = vec2(27.6,10.25);
const float TAU = 6.28318530718;
const float FAR = 660.;
float sq(float x) { return x*x; }
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float rect(vec2 p, vec2 b, float r) {
  vec2 q=abs(p)-b+r;
  return min(max(q.x,q.y),0.)+length(max(q,0.))-r;
}
float join(float a, float b) {
  return min(max(a,b),0.)+length(max(vec2(a,b),0.));
}
float drum(vec3 p,float rad,float h,float bevel){
  return join(length(p.xy)-rad+bevel,abs(p.z)-h+bevel)-bevel;
}
vec2 closer(vec2 current,float d,float tag){
  return d<current.x ? vec2(d,tag):current;
}

float perforation(vec2 p){
  p.y-=31.0;
  vec2 pitch=vec2(2.42,2.10);
  float row=round(p.y/pitch.y);
  float shim=mod(row,2.)*.5;
  vec2 center=vec2((round(p.x/pitch.x-shim)+shim)*pitch.x,row*pitch.y);
  float boundary=rect(center,vec2(26.,14.8),6.);
  return boundary < .1 ? length(center-p)-.732:5.;
}

vec2 scene(vec3 p) {
  float shell=join(rect(p.xy,vec2(31.1,52.1),8.1),abs(p.z)-6.1)-1.9;
  float holes=perforation(p.xy);
  shell=max(shell,-max(holes-.10*max(0.,p.z-7.6),6.55-p.z));
  vec2 d=vec2(shell,1.);
  // Simulated milling: a recessed metal annulus and a separate moving switch.
  d=closer(d,drum(vec3(p.xy-button,p.z-7.45),11.74,.91,.35),2.);
  float pocket=.45*(1.-smoothstep(0.,9.55,length(p.xy-button)));
  d=closer(d,drum(vec3(p.xy-button,p.z-(8.58-push*.76)+pocket),10.58,1.45,1.14),3.);
  vec2 knob=p.xy-dial;
  float angle=atan(knob.y,knob.x);
  d=closer(d,drum(vec3(knob,p.z-7.86),11.84,.55,.25),4.);
  d=closer(d,drum(vec3(knob,p.z-9.63),10.13+.085*cos(84.*angle),2.15,.46),5.);
  float window=rect(p.xy-screen,panel,3.25);
  d=closer(d,join(window+.32,abs(p.z-7.76)-.24)-.32,6.);
  // Machined side key and an inset top edge.
  d=closer(d,join(rect(p.zy-vec2(0.,23.),vec2(2.,8.),1.1),abs(p.x-32.9)-.52)-.49,7.);
  return d;
}

vec3 normalAt(vec3 p,float epsilon) {
  vec2 e=vec2(1.,-1.)*.57735*epsilon;
  return normalize(e.xyy*scene(p+e.xyy).x+e.yyx*scene(p+e.yyx).x+
                   e.yxy*scene(p+e.yxy).x+e.xxx*scene(p+e.xxx).x);
}

vec3 softbox(vec3 r, float rough) {
  float key = smoothstep(.26-rough,.34+rough,r.x+.18*r.y)*
              (1.-smoothstep(.70-rough,.84+rough,r.x+.18*r.y));
  float rim = smoothstep(.73-rough,.83+rough,-r.x+.15*r.z);
  float soft = smoothstep(.32-rough,.67+rough,r.y-.32*r.x);
  float floorLight = smoothstep(.77-rough,.99+rough,-r.y);
  return vec3(.17,.18,.195)+vec3(.99,.98,.94)*key*.87+vec3(.85,.91,1.)*rim*1.12+
         vec3(1.,.99,.96)*soft*1.65+vec3(.38,.39,.44)*floorLight;
}

vec3 background(vec3 ro,vec3 rd){
  vec2 p=(ro+rd*((-19.-ro.z)/rd.z)).xy;
  float projected = rect(p-vec2(5.5,-11.),vec2(33.,54.),10.);
  float penumbra=1.-smoothstep(-12.,27.,projected);
  float farShade=exp(-.00021*dot(p-vec2(10,-13),p-vec2(10,-13)));
  float top=clamp(.5+p.y*.003-p.x*.001,0.,1.);
  vec3 ground=mix(vec3(.61,.625,.637),vec3(.98,.978,.96),top);
  return ground*(1.-.20*farShade-.26*penumbra);
}

vec3 steel(vec3 p,vec3 n,vec3 eye,vec3 l,vec3 env){
  float ndl=max(dot(n,l),0.);
  float fres=pow(1.-clamp(dot(eye,n),0.,1.),4.);
  vec3 h=normalize(l+eye);
  float sheen=pow(sat(dot(n,h)),24.);
  float brush=hash(floor(p.xy*vec2(.58,22.)));
  float stipple=hash(floor(p.xy*22.));
  float grain=(brush-.5)*.068+(stipple-.5)*.142;
  float band=(p.x*.018-p.y*.007-light*.82);
  float strip=exp(-sq((band+.38)*2.6));
  vec3 base=vec3(.82,.829,.845)*(.12+ndl*.38+.13*sheen+grain);
  base*=.76+.45*strip+.36*smoothstep(.14,.92,band);
  float metal=.8-.27*smoothstep(.12,.84,band);
  return mix(base,env*metal,.22+.58*fres);
}

vec3 material(vec3 p, vec3 n, vec3 eye, float tag, float mip){
  vec3 l=normalize(vec3(-.5+light,.83,1.18));
  vec3 r=reflect(-eye,n);
  vec3 env=softbox(r+vec3(light*.35+p.x*.004,p.y*.002,0.),.085);
  float diff=sat(dot(n,l));
  float fres=pow(1.-sat(dot(n,eye)),3.);
  float b=length(p.xy-button), k=length(p.xy-dial);
  vec3 col=steel(p,n,eye,l,env);

  if(tag==1.){
    // Dark anodized gasket, bevels and the inner walls of the acoustic ports.
    float slot=1.-smoothstep(.055,.16,abs(p.z+2.4));
    col*=1.-slot*.86;
    if(p.z>5.9){
      float port=perforation(p.xy);
      if(port<.15) {
        float inset=smoothstep(6.6,8.,p.z);
        col=mix(vec3(.005,.005,.006)+.062*col*inset, col,
                smoothstep(-.012,.145,port)*smoothstep(7.79,8.,p.z));
      }
      float occlude=.55*exp(-max(0.,b-11.74)*1.81)
                   +.65*exp(-max(0.,k-11.84)*.85)
                   +.40*exp(-max(0.,rect(p.xy-screen,panel,3.25))*1.76);
      float shadow=1.-smoothstep(-1.5,2.7,length(p.xy-dial-vec2(2.1,-3.2))-10.6);
      shadow+=.6*(1.-smoothstep(-1.2,2.4,length(p.xy-button-vec2(1.25,-1.8))-11.1));
      col*=1.-sat(occlude+shadow*.37);
      float mark=textureLod(plate,p.xy/vec2(66.,108.)+.5,mip).r;
      if(n.z>.97) col=mix(col,vec3(.036,.041,.046),mark*.93);
    }
  } else if(tag==2. || tag==4.){
    col=(vec3(.015,.016,.017)+env*.035)*(.2+diff);
    if(tag==2.) {
      float ring=1.-smoothstep(.08,.19,abs(b-11.35));
      col+=ring*vec3(.09,.10,.115)+led*ring*vec3(1.,.135,.017)*1.7;
    }
  } else if(tag==3.){
    float textureNoise = hash(floor(p.xy*35.));
    float glint=pow(sat(dot(n,normalize(l+eye))),64.);
    col=copper*(.32+diff*.68+textureNoise*.098)+env*(.006+.23*fres)+vec3(.101,.038,.016)*glint;
    col*=.92+.14*smoothstep(-9.,9.,(p.y-button.y)-(p.x-button.x)*.47);
    col*=mix(.46,1.,smoothstep(8.16,8.56,p.z));
    float groove=1.-smoothstep(.06,.16,abs(b-4.4));
    col*=1.-.24*groove;
    col*=1.-.12*(1.-smoothstep(4.4,4.56,b));
  } else if(tag==5.){
    float knurl=(.5+.5*sin(k*32.))*smoothstep(.90,.99,n.z);
    float lobe=pow(sat(abs(dot(normalize(p.xy-dial),normalize(eye.xy+vec2(.78,.52))))),14.);
    col=vec3(.013,.014,.016)*(.71+diff+.50*knurl)+env*(.019+.16*fres);
    col+=lobe*(.011+.019*knurl)*sat(n.z);
    col=mix(col,env*.64,.84*sat(1.-abs(k-9.7)/.15)*sat(n.z));
    float div=1.-smoothstep(.105,.22,abs(k-7.83));
    col+=div*.019;
    vec2 marker=mat2(.942,.336,-.336,.942)*(p.xy-dial);
    float tick=1.-smoothstep(0.,.09,rect(marker-vec2(0,7.5),vec2(.27,1.7),.21));
    if(n.z>.8) col+=tick*vec3(.62);
  } else if(tag==6.){
    vec2 uv=(p.xy-screen)/(2.*panel)+.5;
    vec3 glass=textureLod(oled,uv,mip*.87).rgb;
    float seam=smoothstep(-.68,-.25,rect(p.xy-screen,panel,3.25));
    col=pow(glass,vec3(2.2))+env*(.003+.17*fres+.05*seam);
  } else if(tag==7.) col*=.65;
  return col;
}

vec3 trace(vec3 ro,vec3 rd){
  float t=max(0.,(12.5-ro.z)/rd.z);
  float eps=clamp(viewHeight/resolution.y*.04,.0018,.012);
  for(int j=0; j<94; ++j){
    vec3 p=ro+t*rd;
    if(p.z < -8.5 || t>FAR) break;
    vec2 d=scene(p);
    if(d.x<eps) {
      vec3 n=normalAt(p,.016);
      float mip=max(0.,log2(16.*viewHeight/resolution.y));
      return material(p,n,-rd,d.y,mip);
    }
    t+=d.x*.85;
  }
  return background(ro,rd);
}

void main(){
  vec2 px=gl_FragCoord.xy;
  vec3 axis = vec3(sin(pose.x)*cos(pose.y),sin(pose.y),cos(pose.x)*cos(pose.y));
  vec3 side = vec3(cos(pose.x),0.,-sin(pose.x));
  vec3 up=cross(axis,side);
  vec3 right=side*cos(pose.z)+up*sin(pose.z);
  up=cross(axis,right);
  vec3 eye=aim+axis*viewHeight*lens;
  vec3 sum=vec3(0.);
  float seed=hash(px);
  for(int i=0;i<32;i++){
    if(float(i)>=samples) break;
    float theta=float(i)*2.3999632+seed*TAU;
    vec2 disk=sqrt((float(i)+.5)/samples)*vec2(cos(theta),sin(theta));
    vec2 aa=fract(vec2(.754877666,.569840296)*float(i)+vec2(seed,hash(px.yx)))-.5;
    vec2 uv=(px+aa-resolution*(.5+offset))/resolution.y;
    vec3 pupil=aperture*(right*disk.x+up*disk.y);
    vec3 ray=normalize(viewHeight*(right*uv.x+up*uv.y-axis*lens)-pupil);
    sum+=trace(eye+pupil,ray);
  }
  vec3 rgb = pow(max(sum/samples,vec3(0.)),vec3(1./2.2));
  result=vec4(rgb+(seed-.5)/255.,1.);
}
`;

  function pixels(width,height) {
    const canvas=document.createElement("canvas");
    canvas.width=width; canvas.height=height;
    return canvas.getContext("2d",{willReadFrequently:true});
  }
  let plate, oled;
  function engraving() {
    if (plate) return plate.canvas;
    plate=pixels(1056,1728);
    plate.fillStyle="#000";
    plate.fillRect(0,0,1056,1728);
    plate.translate(528,864);
    plate.scale(16,16);
    plate.fillStyle="#fff";
    plate.textAlign="center";
    plate.font='bold 3.35px "Helvetica Neue", Arial';
    plate.letterSpacing="-.095px";
    plate.fillText("Timbre",0,48.2);
    plate.lineWidth=.18;
    plate.strokeStyle="#fff";
    for(let i=0;i<=30;i++) {
      const a=-Math.PI*1.24+i/30*Math.PI*1.48;
      const x=Math.cos(a), y=Math.sin(a), r=i%5===0 ? 14.86:14.18;
      plate.beginPath();
      plate.moveTo(13.9+x*13.1,29+y*13.1);
      plate.lineTo(13.9+x*r,29+y*r);
      plate.stroke();
    }
    plate.font='600 1.48px "Helvetica Neue", Arial';
    plate.letterSpacing=".14px";
    plate.fillText("REC",-13.9,43.2);
    plate.fillText("LEVEL",13.9,43.2);
    return plate.canvas;
  }
  function display(frame, take, wave=true) {
    if(!oled) oled=pixels(1104,410);
    const c=oled;
    const final = frame >= 635;
    c.fillStyle="#17191a";
    c.fillRect(0,0,1104,410);
    c.fillStyle=frame >= 45 ? "#ff5923" : "#babeaf";
    c.beginPath(); c.arc(81,71,15,0,MD.TAU); c.fill();
    c.fillStyle="#f4f0e9";
    c.font="500 36px monospace";c.textAlign="left";
    c.fillText(final ? "SAVED" : frame >= 134 ? "REC" : frame >= 45 ? "ARMED" : "IN",117,83);
    c.textAlign="right";
    c.fillText("48 kHz   24 bit",1035,83);
    c.fillStyle="#626464"; c.fillRect(65,202,975,3);
    if(wave)take.forEach((v,i)=>{
      if(i>frame-134) return;
      const h=4+v*147;
      c.fillStyle="#fc682c";
      const w=.62*970/take.length;
      c.beginPath();
      c.roundRect(65+(i+.19)*970/take.length,203-h/2,w,h,w/2);
      c.fill();
    });
    c.fillStyle="#f4f2ef";
    c.textAlign="left";
    c.font="500 39px monospace";
    const elapsed=final?take.length:Math.max(0,Math.min(take.length,frame-133));
    c.fillText(frame<134 ? "−48 dB" : recorderTime(elapsed),65,350);
    c.fillStyle="#90989b";
    c.textAlign="right"; c.fillText(final?"CUT  01":"TAKE  01",1035,350);
    return c.canvas;
  }

  // At the join the camera faces the OLED at z=8.32. Match its actual projected face.
  globalThis.recorderView = s => {
    const mm = s.w*.90/55.2, w = 55.2*mm, h = 20.5*mm;
    return {viewHeight:s.h/mm,screen:{x:(s.w-w)/2,y:(s.h-h)/2,w,h,r:3.25*mm}};
  };
  globalThis.recorderTime = frames => {
    const ticks = Math.round(frames*100/30);
    const two = n=>String(n).padStart(2,"0");
    return two(Math.floor(ticks/6000))+":"+two(Math.floor(ticks/100)%60)+"."+two(ticks%100);
  };
  globalThis.recorderDisplay=display;
  globalThis.recorder = (s, options, take) => {
    const led=s.at(45,4,"release")-s.at(262,6,"sine");
    const uniforms={pose:[.34,-.12,.13],aim:[0,0,1],offset:[.19,0],aperture:.5,
      viewHeight:142,lens:2.3,push:s.at(39,7,"gather")-s.at(48,10,"release"),
      light:.15,samples:Math.min(s.canvas.height,s.canvas.width)<800?6:16,led,...options};
    s.use("surface",{fragment,uniforms,maps:{plate:engraving(),oled:display(s.frame,take)}});
    if((s.frame>=110 && s.frame<232) || s.frame>=675) {
      // Protect the title from the moving body, including an optical gutter of 14 design units.
      const project=MD.perspective(s,uniforms);
      const corners=[];
      for(const x of [-33,33]) for(const y of [-54,54]) for(const z of [-8,8])
        corners.push(project([x,y,z]));
      const left=Math.max(0,Math.min(...corners.map(p=>p.x))-14);
      const right=Math.min(s.w,Math.max(...corners.map(p=>p.x)));
      const top=Math.max(0,Math.min(...corners.map(p=>p.y))-(s.tall?22:0));
      const bottom=Math.min(s.h,Math.max(...corners.map(p=>p.y)));
      s.reserve("shell",left,top,right-left,bottom-top,{safe:false});
    }
  };
})();

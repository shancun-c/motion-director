/* A second finish for the 66 × 108 mm Timbre. Object space in mm, +Z faces the glass.
   The lens, gasket relief, debossed plate and controls share one ray and one focus plane. */
(() => {
  "use strict";
  const fragment=String.raw`
uniform vec3 pose, aim;
uniform vec2 offset,drift;
uniform float aperture,viewHeight,lens,push,light,samples,led,stage,level;
uniform sampler2D plate,oled,backdrop;
const vec2 key=vec2(-13.9,-29.);
const vec2 wheel=vec2(13.9,-29.);
const vec2 glass=vec2(0.,-4.);
const vec2 panel=vec2(27.6,10.25);
const vec3 ice=vec3(.65,.81,1.);
const vec3 warm=vec3(1.,.171,.021);
const float tau=6.28318530718;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float band(float x,float r,float blur){return 1.-smoothstep(r,r+blur,abs(x));}
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float fusion(float x,float y){
  return min(max(x,y),0.)+length(max(vec2(x,y),0.));
}
float box(vec2 p,vec2 b,float r){
  vec2 q=abs(p)-b+r;
  return fusion(q.x,q.y)-r;
}
float drum(vec2 p,float z,float r,float h,float roll){
  return fusion(length(p)-r+roll,abs(z)-h+roll)-roll;
}
void addPart(inout vec2 hit,float d,float tag){if(d<hit.x)hit=vec2(d,tag);}

float port(vec2 p){
  p.y-=30.95;
  vec2 pitch=vec2(1.97,1.71);
  float row=round(p.y/pitch.y),shift=.5*mod(row,2.);
  vec2 hole=vec2(round(p.x/pitch.x-shift)+shift,row)*pitch;
  return box(hole,vec2(26.,15.78),5.)<.0 ? length(p-hole)-.626 : 4.;
}

vec2 field(vec3 p){
  float edge=box(p.xy,vec2(33,54),8.8);
  float shell=fusion(edge+1.12,abs(p.z)-6.88)-1.12;
  // The back seam, cut silver land and the conical lips of the grille catch different lights.
  shell=max(shell,(edge+abs(p.z)-7.46)*.7071);
  shell=max(shell,-fusion(-edge-.34,abs(p.z+2.1)-.079));
  if(p.z>6.18 && p.y>12.){
    float hole=port(p.xy)-.59*max(0.,p.z-7.76);
    shell=max(shell,-max(hole,6.41-p.z));
  }
  vec2 d=vec2(shell,1.);
  vec2 u=p.xy-key,v=p.xy-wheel;
  if(p.z>5.4){
    addPart(d,drum(u,p.z-7.7,11.68,.59,.26),2.);
    float hollow=.59*(1.-smoothstep(.0,9.95,length(u)));
    addPart(d,drum(u,p.z-8.79+push*.86+hollow,10.39,1.84,.85),3.);
    addPart(d,drum(v,p.z-7.81,11.66,.52,.3),4.);
    float a=atan(v.y,v.x)-level;
    float ridge=.115*smoothstep(-.97,.84,cos(78.*a));
    addPart(d,drum(v,p.z-9.79,10.2+ridge,2.03,.43),5.);
    float window=box(p.xy-glass,panel,3.25);
    addPart(d,fusion(window+.35,abs(p.z-7.75)-.26)-.35,6.);
  }
  addPart(d,fusion(box(p.zy-vec2(.3,22.),vec2(1.82,8.),1.25)+.48,abs(p.x-32.92)-.51)-.48,7.);
  return d;
}
vec3 normalAt(vec3 p,float eps){
  vec2 e=vec2(1.,-1.)*eps*.57735;
  return normalize(e.xyy*field(p+e.xyy).x+e.yyx*field(p+e.yyx).x+
                   e.yxy*field(p+e.yxy).x+e.xxx*field(p+e.xxx).x);
}

vec3 room(vec3 p,vec3 reflection,float width){
  vec3 r=normalize(reflection+p*vec3(.004,.006,.002));
  float x=r.x+.27*r.y+.23*light;
  float y=r.y-.14*r.x-.16*light;
  float strip=band(x+.47,.071,width);
  float ceiling=band(y-.67,.12,width*1.45);
  float bounce=band(x-.87,.113,width);
  float kicker=band(y+.72,.068,width);
  float warmAmount=clamp(stage,.0,1.);
  vec3 right=mix(ice,vec3(1.,.22,.036),warmAmount);
  return vec3(.0015,.0026,.006)+
         strip*vec3(3.24,3.75,4.3)*smoothstep(-.62,.5,y)
         +ceiling*vec3(1.41,1.47,1.5)*(.32+.68*smoothstep(-.47,.34,-x))
         +right*bounce*(.93+.97*smoothstep(.45,.99,r.x))
         +kicker*mix(vec3(.56,.69,.96),warm,warmAmount)*smoothstep(.1,.8,x)
         +band(y+.25,.026,width)*.34*(1.-smoothstep(.1,.46,abs(x)));
}

vec3 setWall(vec2 uv){
  vec2 p=vec2(uv.x,uv.y)*vec2(resolution.x/resolution.y,1.);
  float spot=exp(-2.62*dot(p-vec2(.24,.08),p-vec2(.24,.08)));
  float side=smoothstep(-.52,.57,p.y-.32*p.x);
  float hush=exp(-sq((p.x+.48*p.y-.28)*1.95));
  vec3 dark=vec3(.0012,.0016,.0028)+vec3(.045,.061,.081)*hush*(.10+.90*side);
  vec3 sun=vec3(1.05,.064,.002)*(.66+.36*side)+vec3(.32,.091,.018)*spot;
  vec3 frost=mix(vec3(.24,.26,.30),vec3(.9,.951,.97),side)+.16*spot;
  if(stage<0.){
    vec3 wall=pow(textureLod(backdrop,uv+.5,0.).rgb,vec3(2.2));
    return mix(dark,wall/(1.-.175*wall),sat(-stage));
  }
  return mix(mix(dark,sun,sat(stage)),frost,sat(stage-1.));
}

vec3 finish(vec3 p,vec3 n,vec3 eye,float tag,float mip){
  vec3 r=reflect(-eye,n);
  vec3 l=normalize(vec3(-.55+light,.87,.6));
  float oblique=1.-sat(dot(n,eye));
  float fres=pow(oblique,4.);
  float diff=sat(dot(n,l));
  float b=length(p.xy-key),k=length(p.xy-wheel);
  vec2 grainUV=n.z>.45?p.xy:vec2(p.y+p.x,p.z);
  float dust=hash(floor(grainUV*38.))-.5;
  float brush=hash(floor(grainUV*vec2(1.5,68.)))-.5;
  float tooth=1.+.32*dust+.125*brush;
  float diag=p.x*.015-p.y*.008-.51*light;
  float flag=.06+.94*exp(-sq(5.1*(diag+.24)));
  vec3 env=room(p,r,.19);
  vec3 col=(vec3(.042,.05,.064)*(.32+.68*diff)*flag+(.021+.46*fres)*env)*tooth;
  if(tag==1. || tag==7.){
    float lip=box(p.xy,vec2(33,54),8.8);
    float bevel=smoothstep(.03,.44,abs(n.z))*(1.-smoothstep(.79,.99,abs(n.z)));
    if(lip> -1.58) col+=bevel*room(p,r,.04)*.68;
    float seam=band(p.z+2.1,.101,.12);
    col*=1.-seam*.95;
    if(tag==7.)col+=room(p,r,.085)*.23;
    if(p.z>6.2 && p.y>12.2){
      float hole=port(p.xy);
      if(hole<.27){
        float edge=smoothstep(.0,.137,hole);
        float flint=band(hole-.136,.039,.067);
        col=col*(.018+.982*edge)*smoothstep(6.55,8.,p.z)+
          room(p,r,.12)*.38*flint*tooth*sat(n.z);
      }
    }
    if(p.z>6.8){
      float a=box(p.xy-glass,panel,3.25);
      float occlusion=.92*exp(-max(0.,b-11.68)*1.32)
                   +.89*exp(-max(0.,k-11.66)*.79)
                   +.82*exp(-max(0.,a)*2.35);
      float shadow=1.-smoothstep(9.2,14.8,length(p.xy-wheel+l.xy*5.7));
      shadow+=.86*(1.-smoothstep(9.,14.,length(p.xy-key+l.xy*3.7)));
      col*=1.-sat(.93*occlusion+.63*shadow);
      if(n.z>.987){
        float ink=textureLod(plate,p.xy/vec2(66.,108.)+.5,mip).r;
        col=mix(col,ice*(.25+flag*.38+.024*dust),ink);
      }
      col+=warm*led*exp(-abs(b-11.26)*1.15)*.16;
    }
  } else if(tag==2. || tag==4.){
    col=vec3(.0025,.0028,.003)+room(p,r,.08)*(.008+.26*fres);
    col+=room(p,r,.044)*band((tag==2.?b:k)-11.37,.066,.05)*.48;
    if(tag==2.){
      float ring=band(b-10.95,.11,.08);
      col+=ring*warm*(.12+2.8*led)+warm*.16*led;
    }
  } else if(tag==3.){
    float edge=smoothstep(9.55,10.35,b);
    float radial=1.-smoothstep(0.,9.5,b);
    float glint=pow(sat(dot(n,normalize(l+eye))),90.);
    vec2 rad=normalize(p.xy-key);
    float rake=pow(abs(dot(rad,normalize(eye.xy+vec2(.65,.69)))),6.);
    float lathe=.5+.5*sin(b*31.4);
    float cut=band(b-3.23,.057,.055);
    float satin=1.+.087*lathe+.175*rake+.19*dust;
    float slip=(p.y-key.y)-.65*(p.x-key.x);
    col=vec3(1.,.048,.0011)*(.14+.37*diff+.28*smoothstep(-10.,10.,slip)+
         .16*radial+.12*led)*satin;
    col*=mix(.29,1.,smoothstep(8.1,9.51,p.z));
    col+=room(p,r,.066)*(.004+.14*fres+.041*edge)+vec3(.27,.08,.018)*glint;
    col+=vec3(.092,.033,.018)*(lathe*.31+.69)*rake*(1.-edge);
    float dotmark=1.-smoothstep(3.21,3.35,b);
    col=mix(col,vec3(.16,.009,.0004)+.007*env+vec3(1.,.22,.026)*led*1.68,dotmark*.93);
    col*=1.-cut*.52;
  } else if(tag==5.){
    vec2 radial=normalize(p.xy-wheel);
    float ridge=.5+.5*cos(k*42.);
    float fan=pow(abs(dot(radial,normalize(eye.xy+vec2(.67,.42)))),12.);
    vec3 sunburst=(vec3(.01,.012,.015)+ice*(.039+.015*ridge)*fan)*(.81+.16*ridge);
    col=mix(vec3(.004,.005,.008)+room(p,r,.09)*.064,sunburst,sat(n.z));
    col+=room(p,r,.064)*(.36*fres+.68*band(k-9.91,.077,.126));
    col+=vec3(.008)*band(k-8.62,.046,.115);
    float spin=.369-level;
    vec2 marker=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*(p.xy-wheel);
    float tick=1.-smoothstep(.0,.08,box(marker-vec2(0,7.50),vec2(.29,1.98),.19));
    col=mix(col,vec3(.81,.84,.87),tick*sat(n.z));
  } else if(tag==6.){
    vec2 uv=(p.xy-glass)/(2.*panel)+.5;
    vec3 rgb=textureLod(oled,uv,max(0.,mip-.32)).rgb;
    float edge=box(p.xy-glass,panel,3.25);
    float h=smoothstep(-.76,-.25,edge);
    float strip=band(diag-.19,.121,.071);
    col=pow(rgb,vec3(2.2))*(1.-.89*h)+room(p,r,.062)*(.008+.32*fres+.38*h);
    col+=ice*(.001+.012*strip);
  }
  return col;
}

vec3 trace(vec3 ro,vec3 rd,vec2 uv){
  float t=max(0.,(12.15-ro.z)/rd.z);
  float eps=clamp(viewHeight/resolution.y*.04,.001,.012);
  for(int j=0;j<96;j++){
    vec3 p=ro+rd*t;
    if(p.z< -8.1)break;
    vec2 d=field(p);
    if(d.x<eps){
      vec3 n=normalAt(p,.016);
      float mip=max(0.,log2(21.*viewHeight/resolution.y));
      return finish(p,n,-rd,d.y,mip);
    }
    t+=d.x*.74;
  }
  return setWall(uv);
}

void main(){
  vec2 xy=gl_FragCoord.xy;
  vec3 axis=vec3(sin(pose.x)*cos(pose.y),sin(pose.y),cos(pose.x)*cos(pose.y));
  vec3 side=vec3(cos(pose.x),0.,-sin(pose.x));
  vec3 right=side*cos(pose.z)+cross(axis,side)*sin(pose.z);
  vec3 up=cross(axis,right);
  vec3 eye=aim+axis*viewHeight*lens;
  float seed=hash(xy);
  vec3 sum=vec3(0.);
  for(int i=0;i<48;i++){
    if(float(i)>=samples)break;
    float a=float(i)*2.3999632+seed*tau;
    vec2 disk=sqrt((float(i)+.5)/samples)*vec2(cos(a),sin(a));
    vec2 aa=fract(vec2(.754877666,.569840296)*float(i)+vec2(seed,hash(xy.yx)))-.5;
    vec2 uv=(xy+aa)/resolution-.5;
    vec2 q=(uv-offset)*resolution/resolution.y;
    vec3 pupil=(right*disk.x+up*disk.y)*aperture;
    vec3 ray=normalize(viewHeight*(right*q.x+up*q.y-axis*lens)-pupil);
    vec2 travel=drift*((float(i)+seed)/samples-.5);
    sum+=trace(eye+pupil+vec3(travel,0.),ray,uv);
  }
  vec3 rgb=sum/samples;
  rgb=pow(rgb/(1.+.175*rgb),vec3(1./2.2));
  result=vec4(rgb+.012*(seed-.5),1.);
}
`;
  function pixels(w,h){
    const c=document.createElement("canvas");
    c.width=w;c.height=h;
    return c.getContext("2d");
  }

  const empty=pixels(1,1).canvas;
  let ink,panel;
  function face(s){
    if(ink)return ink.canvas;
    ink=pixels(1584,2592);
    ink.translate(792,1296);
    ink.scale(24,24);
    ink.fillStyle="#fff";
    ink.strokeStyle="#fff";
    ink.textAlign="center";
    ink.font="700 3.45px "+s.theme.display;
    ink.letterSpacing="-.115px";
    ink.fillText("Timbre",0,48.15);
    ink.lineWidth=.16;
    for(let i=0;i<=40;i++){
      const a=Math.PI*(-1.22+i/40*1.44);
      const x=Math.cos(a),y=Math.sin(a);
      const r=i%5===0?14.87:13.91;
      ink.beginPath();
      ink.moveTo(13.9+x*12.94,29+y*12.94);
      ink.lineTo(13.9+x*r,29+y*r);
      ink.stroke();
    }
    ink.font="700 1.69px "+s.theme.display;
    ink.letterSpacing=".16px";
    ink.fillText("REC",-13.9,44.46);
    ink.fillText("LEVEL",13.9,44.46);
    return ink.canvas;
  }

  function screen(s,take,withWave=true){
    const saved=s.frame>=400;
    const active=s.frame>=54;
    const count=saved?take.length:MD.clamp(s.frame-89,0,take.length);
    panel??=pixels(1656,615);
    const c=panel;
    c.fillStyle="#090a0c";c.fillRect(0,0,1656,615);
    c.fillStyle=active?"#ff591c":"#687077";
    c.beginPath();c.arc(117,99,21,0,MD.TAU);c.fill();
    c.fillStyle="#fff";
    c.font="400 47px "+s.theme.mono;c.textAlign="left";
    c.fillText(saved?"SAVED":s.frame>=90?"REC":active?"ARMED":"IN",157,115);
    c.fillText(active?("00:0"+(count/30).toFixed(2)):"−48 dB",95,538);
    c.textAlign="right";
    c.fillText("48 kHz   24 bit",1560,115);
    c.fillText(saved?"CUT 01":"TAKE 01",1560,538);
    c.fillStyle="#3d4043";c.fillRect(96,305,1464,4);
    c.fillStyle="#ff6121";
    if(withWave)take.forEach((v,i)=>{
      if(i>=count)return;
      const h=5+v*279,w=1464/take.length;
      c.beginPath();c.roundRect(96+(i+.18)*w,307-h*.5,.64*w,h,.32*w);c.fill();
    });
    return c.canvas;
  }
  globalThis.screenLabels=(s,take)=>screen(s,take,false);
  globalThis.cameraUnit=(s,opts,take)=>{
    const uniforms={samples:s.scale<.71?8:32,push:s.at(47,8,"gather")-s.at(56,11,"release"),
      drift:[0,0],led:s.at(53,4,"release")-.64*s.at(400,10),stage:0,offset:[0,0],lens:2.76,level:0,...opts};
    s.use("surface",{fragment,uniforms,maps:{plate:face(s),oled:screen(s,take),backdrop:opts.stage<0?s.canvas:empty}});
  };
})();

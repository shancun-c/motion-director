/* A pattern in the surface of a shallow pool. Distances use the short edge. */
(() => {
  "use strict";
  const source=String.raw`
uniform float time, amount, spin, size, drift, radius, arc, silk, pin;
uniform vec2 center, moon, shelter;
uniform float rest;
uniform vec3 night;
const vec3 pulp=vec3(.978,.939,.837);
const vec3 chalk=vec3(1.,.989,.916);
const vec3 pine=vec3(.092,.241,.234);
const vec3 teal=vec3(.253,.483,.487);
const vec3 blue=vec3(.098,.318,.384);
const vec3 gold=vec3(.758,.519,.203);
const vec3 glint=vec3(.977,.83,.487);
const float TAU=6.28318530718;
float sq(float a){return a*a;}
float rand(vec2 p){
  vec3 t=fract(p.xyx*vec3(.1031,.1030,.0973));
  t+=dot(t,t.yzx+33.33);
  return fract((t.x+t.y)*t.z);
}
float noise(vec2 p){
  vec2 g=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(rand(g),rand(g+vec2(1,0)),f.x),mix(rand(g+vec2(0,1)),rand(g+vec2(1,1)),f.x),f.y);
}
mat2 turn(float x){
  float c=cos(x),s=sin(x);
  return mat2(c,s,-s,c);
}
float line(float d,float w){
  float fw=max(fwidth(d)*.64, .00021);
  return (1.-smoothstep(-fw,fw,abs(d)-w))*min(1.,1.8*w/fw);
}
float field(vec2 p) {
  mat2 m=mat2(1.314,-1.634,1.634,1.314);
  float a=noise(p)*.576;
  p=m*p+vec2(3.,21.);
  a+=noise(p)*.277;
  p=m*p;
  return a+.147*noise(p);
}
vec2 eddy(vec2 p,vec2 o,float size,float k) {
  vec2 delta=p-o;
  return o+turn(k*exp(-dot(delta,delta)/sq(size)))*delta;
}
vec2 stir(vec2 p,float u){
  vec2 q=p;
  q=turn(.18*spin*sin(4.2*length(p)-u)+arc)*p;
  q=eddy(q,vec2(-.24,-.13),.212,spin*(2.9+.68*cos(u)));
  q=eddy(q,vec2(.57,.36),.44,-3.21*spin);
  q=eddy(q,vec2(.39,-.29+.06*sin(u)),.326,3.70*spin);
  q=eddy(q,vec2(-.532,.369),.38,2.59*spin);
  q=eddy(q,vec2(-.09,.337),.284,-2.04*spin);
  q=eddy(q,vec2(.44,-.25),.47,1.58*spin);
  q=eddy(q,vec2(-.38,-.263),.67,1.90*spin);
  q+=.044*spin*sin(6.*q.yx+1.53*cos(q+u*.5)+u);
  return q;
}
void main(){
  vec2 uv=vec2(gl_FragCoord.x,resolution.y-gl_FragCoord.y);
  vec2 v=(uv-.5*resolution)/min(resolution.x,resolution.y);
  vec2 p=(v-center)/size;
  float grain=rand(floor(uv)*.89);
  float tooth=noise(uv*.228);
  float cloth=noise(uv*vec2(.234,.079));
  float crack=noise(uv*.69);
  float lum=field(v*4.31);
  float wet=field(v*51.21);
  vec3 paper=pulp+vec3(.031,.04,.049)*(lum-.53)+.016*(cloth-.5);
  float u=time*.72;
  vec2 q=stir(p,u)-stir(vec2(0.),u)*pin;
  float dist=length(q);
  float rough=field(q*9.+vec2(.06*u));
  float grain2=field(q*32.);
  float r=dist+.011*spin*(rough-.5)+.0026*(grain2-.46)+.0014*(tooth-.5);
  float w=r-amount;
  float y=radius-length(v-moon)+.0003*(grain-.5);
  float light=smoothstep(-.0012,.0012,y);
  float density=.5+.5*sin(r*37.-drift+1.7*sin(r*15.-drift)+2.*rough);
  vec3 pool=mix(night,pine,density*.43+.07);
  pool+=vec3(.054,.1,.107)*(rough-.51)+.041*(grain2-.5);
  pool=mix(pool,blue,.37*smoothstep(.63,.9,density));
  float azure=smoothstep(.19,.84,field(q*2.4+vec2(u*.08)));
  float lapis=sin(17.*r+3.*rough-.19*drift);
  pool=mix(pool,teal*.9,.9*azure*smoothstep(-.7,.75,lapis));
  vec3 color=paper;
  float ink=1.-smoothstep(-.0013,.0013,w);
  // Several passes, with a pale tide mark where the ink ran out.
  float a=TAU*(r*13.4+.07*drift)+.94*sin(61.*r+.5*drift)+.1*sin(114.*r);
  float b=TAU*(r*43.5+.04*drift)+2.*sin(r*35.-.14*drift);
  float edge=exp(-abs(w)*21.);
  float breather=sin(a)*.5+.5;
  float ribbon=smoothstep(.74,.92,breather);
  float filterA=1.-smoothstep(.89,3.1,fwidth(a));
  float filterB=1.-smoothstep(.84,2.9,fwidth(b));
  pool=mix(pool,teal,.44*ribbon*filterA);
  pool=mix(pool,night,.57*smoothstep(.87,.96,.5+.5*cos(b-1.2))*filterB);
  pool=mix(pool,mix(paper,teal,.67),(.09+.44*rough)*line(cos(b),.121)*filterB);
  float shine=smoothstep(.1,.9,.44+.33*cos(4.*p.x-6.*p.y+u)+.41*grain);
  vec3 foil=mix(gold,glint,shine)*(.88+.15*wet);
  pool=mix(pool,foil,line(sin(a*.5+.39),.071)*(.36+.65*smoothstep(.35,.62,rough))*filterA);
  pool=mix(pool,foil,line(a-TAU*4.8,.33));
  float vein=sin(.247*a+.77*rough-.36);
  float edgeGold=line(vein,.155+.034*(wet-.5));
  float pits=smoothstep(.43,.75,grain2*.5+tooth*.22+grain*.42);
  pool=mix(pool,foil,edgeGold*(.66+.29*pits)*(.64+.36*wet));
  pool=mix(pool,glint,line(vein-.26,.018)*filterA*.91);
  float speckle=smoothstep(.72,.91,mix(wet,grain,.6))*exp2(-26.*sq(vein));
  pool=mix(pool,glint,speckle);
  float focus=1.-rest*exp2(-sq(length(v-shelter)*2.1));
  pool=mix(night,pool,silk*focus);
  // The dark interior takes the eye off the pigment before the moon rises.
  float distanceToMoon=length(v-moon);
  float halo=exp2(-sq((distanceToMoon-radius)*4.5));
  float trace=line(sin((distanceToMoon-radius)*154.),.096)*exp2(-sq((distanceToMoon-radius)*3.9));
  float reveal=smoothstep(.002,.16,radius);
  pool=mix(pool,foil,trace*reveal*.33);
  pool+=.05*halo*reveal;
  color=mix(paper,pool,ink);
  color=mix(color,teal,(1.-ink)*.15*edge);
  color=mix(color,night,.5*line(w-.006,.0014));
  color=mix(color,foil,line(w,.0036));
  color=mix(color,foil,line(w-.024,.00088)*.77);
  color=mix(color,night,.32*line(w-.039,.0007));
  float fringe=sin(w*220.-.5);
  color=mix(color,foil,.51*(1.-ink)*exp(-abs(w)*6.)*line(fringe,.07));
  color=mix(color,mix(chalk,paper,.47*wet+.5*lum),light);
  color=mix(color,foil,step(.0001,radius)*line(y+.004,.0012));
  color+=.067*(grain-.5)+.03*(tooth-.5)+.031*(crack-.5);
  result=vec4(color,1.);
}
`;
  globalThis.marble=(s,params={})=>{
    s.use("surface",{fragment:source,uniforms:{center:[0,0],moon:[0,0],time:s.frame/30,rest:0,shelter:[0,0],
      amount:.52,spin:1,drift:s.frame/15,size:1,radius:-1,arc:0,silk:1,pin:1,night:[.026,.065,.078],...params}});
  };
})();

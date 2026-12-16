/* A rack of filaments. Each layer lives on a different plane perpendicular
   to the optical axis. Intersect a pinhole ray with every plane, then integrate
   the projected thread coverage from back to front. One world unit spans the short side. */
(() => {
  "use strict";
  const fragment=String.raw`
uniform vec2 center;
uniform float phase,roll,scale,aperture,focus,energy,layers,spread,skew,exposure,pulse,opening;
uniform vec3 amber,sky,paper;
const float TAU=6.28318530718;
float sq(float a){return a*a;}
float sat(float a){return clamp(a,0.,1.);}
float gauss(float a){return exp2(-a*a);}
float rand(vec2 p){
  vec3 t=fract(p.xyx*vec3(.1031,.1030,.0973));
  t+=dot(t,t.yzx+33.33);
  return fract((t.x+t.y)*t.z);
}
void main(){
  vec2 p=(gl_FragCoord.xy/resolution-.5)*resolution/min(resolution.x,resolution.y);
  float co=cos(roll),si=sin(roll);
  vec2 v=mat2(co,-si,si,co)*(p-center)/scale;
  float px=1./(scale*min(resolution.x,resolution.y));
  float t=phase*TAU;
  vec3 image=paper;
  vec3 flare=vec3(0.);
  float inv=1./layers;
  for(int i=0;i<256;i++){
    if(float(i)>=layers)break;
    float id=float(i);
    float luck=rand(vec2(id+.127,15.));
    float fly=pow(luck,28.);
    float u=(id+.5)*inv;
    float z=u-.5;
    float depth=1.-.41*z;
    float x=v.x*depth+skew*z;
    float y=v.y*depth;
    float hit=(x-pulse)*6.;
    float impulse=energy*gauss(hit);
    float a=4.6*x-3.79*z+t;
    float b=3.18*x+5.89*z-t;
    float c=7.49*x+2.17*z+.63*sin(t)+1.7;
    float crest=.176*sin(a)+.122*cos(b)+.056*sin(c);
    float rise=.245-.167*cos(3.1*x-1.24*t);
    float shape=1.+impulse*.32;
    float weave=.0033*sin(15.*x+61.*z-.81*t)+.005*cos(11.5*x+8.*z+t);
    float stray=(.164*fly+.0029)*(1.+.5*impulse);
    float strand=stray*sin(3.5*x+18.*luck+t);
    float line=opening*(shape*crest+z*spread*rise+weave+strand)+.021*z*(1.-opening);
    float dx=shape*(.8096*cos(a)-.388*sin(b)+.4194*cos(c))+z*spread*.518*sin(3.1*x-1.24*t);
    float dz=shape*(-.667*cos(a)-.719*sin(b)+.1215*cos(c))+spread*rise;
    dx+=.0495*cos(15.*x+61.*z-.81*t)-.0575*sin(11.5*x+8.*z+t);
    dx+=3.5*stray*cos(3.5*x+18.*luck+t)-2.662*crest*hit*impulse;
    dz+=.2013*cos(15.*x+61.*z-.81*t)-.04*sin(11.5*x+8.*z+t);
    dx*=opening;
    dz*=opening;
    float alpha=inversesqrt(1.+sq(dx));
    float d=(y-line)*alpha;
    float defocus=aperture*sq(u-focus);
    float width=(.00042+.00057*sq(sin(17.*u))+.00041*luck)*147.*inv;
    float w=sqrt(sq(width)+sq(.62*px*depth)+sq(defocus));
    float glow=.013+w;
    if(abs(d)>glow*3.2)continue;
    // The highlight runs across the bundle as its normals turn.
    float slope=dz+skew*dx+.41*(v.y-v.x*dx);
    float facing=inversesqrt(1.+sq(slope)+sq(dx));
    float rim=gauss(5.1*slope);
    float sheen=.5+.5*cos(4.4*dx-2.3*dz+.56*t);
    float flash=gauss(12.*(dx*.51+dz*.31+.45*sin(x*2.9+t)));
    float stepLight=.04+.76*sq(sin(71.*u+1.34))+.21*luck+.44*fly;
    float fire=sin(3.4*x-2.06*z+.57*t+.97);
    float warm=smoothstep(-.36,.46,fire);
    vec3 wire=mix(sky,amber,warm);
    float sparkle=(.032+.21*sheen+.79*rim+1.82*flash)*stepLight;
    float spark=gauss((z-.14)*8.)*gauss((x+.14)*2.4);
    // A point travelling on a strand expands in both axes outside the plane of focus.
    float scatter=fract(19.443*luck);
    float pitch=7.72+scatter*3.44;
    float tx=(fract(x*pitch-.284*t+luck*19.2)-.5)/pitch;
    float radius=.00124+.00055*scatter;
    float spot=sqrt(radius*radius+sq(.65*px*depth)+sq(defocus));
    float hot=gauss(tx/(alpha*spot))*sq(flash+spark+rim*.42+.3*impulse)*luck*radius/spot;
    float silver=gauss(32.*(slope-.12))*.69;
    vec3 radiance=wire*(.033+.8*sparkle+1.92*spark*stepLight+(.19+stepLight)*impulse)+
          mix(vec3(.63,.92,1.),vec3(1.,.78,.51),warm)*(.38*flash+.15*rim+.09*spark+silver)*stepLight;
    float cover=gauss(d/w)*width/w;
    float absorb=(.73+.24*facing)*cover;
    image=mix(image,radiance,absorb);
    image+=vec3(1.,.86,.65)*3.8*hot*smoothstep(.38,.91,scatter)*gauss(d/spot)*radius/spot;
    flare+=gauss(d/glow)*radiance*width/glow;
  }
  image+=.113*flare;
  vec3 rgb=pow(1.-exp(-max(vec3(.0),image)*exposure),vec3(.45454));
  float noise=rand(gl_FragCoord.xy);
  result=vec4(rgb+(noise-.5)*.017,1.);
}
`;
  MD.register("fx.filaments",(s,options,p)=>{
    const {center=[0,0],phase=p,roll=0,scale=1,aperture=.024,focus=.5,energy=0,
      pulse=0,opening=1,layers=146,spread=.85,skew=.04,exposure=1.,amber=[3.14,.136,.007],sky=[.176,.304,.48],
      paper=[.00032,.0007,.0015]}=options;
    const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
    const unit=v=>Number.isFinite(v)&&v>=0&&v<=1;
    if(!finite(center,2)||![amber,sky,paper].every(rgb=>finite(rgb,3)&&rgb.every(v=>v>=0))||
       ![phase,roll,skew,pulse,scale,exposure,aperture,spread].every(Number.isFinite)||
       scale<=0||exposure<=0||aperture<0||spread<0||![focus,opening,energy].every(unit)||
       !Number.isInteger(layers)||layers<1||layers>256)
      throw Error("Invalid filament camera, light, energy or layer count");
    s.use("surface",{fragment,uniforms:{center,phase,roll,scale,aperture,focus,energy,layers,
      spread,skew,exposure,amber,sky,paper,pulse,opening}});
  });
})();

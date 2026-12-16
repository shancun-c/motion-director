/* A miniature racing fleet. The front face of each curved sail shares the flag's ink. */
(() => {
  "use strict";
  const {sin,cos,PI}=Math;
  const numbers=["27","36","08"];
  const diff=(a,b)=>a.map((x,i)=>x-b[i]);
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
  const blend=(a,b,u)=>a.map((x,i)=>x+(b[i]-x)*u);
  function loftSurface(nx,ny,fn){
    const vertices=[];
    for(let j=0;j<=ny;j++){
      const v=j/ny;
      for(let i=0;i<=nx;i++){
        const u=i/nx;
        const du=diff(fn(u+.0001,v),fn(u-.0001,v));
        const dv=diff(fn(u,v+.0001),fn(u,v-.0001));
        vertices.push(...fn(u,v),u,v,...norm(cross(dv,du)));
      }
    }
    return {vertices:new Float32Array(vertices),indices:loft.grid(nx,ny)};
  }
  function rig(a,b,r){
    const axis=norm(diff(b,a));
    const U=norm(cross(axis,Math.abs(axis[1])<.75?[0,1,0]:[0,0,1]));
    const V=cross(U,axis);
    return loftSurface(12,1,(u,v)=>blend(a,b,v).map((x,i)=>
      x+r*(cos(2*PI*u)*U[i]+sin(2*PI*u)*V[i])));
  }
  function build(){
    const hull=(u,v)=>{
      const breadth=(.031+1.13*(1-(1-u)**4))*(1-.54*u**3);
      const turn=v*PI;
      const t=Math.sin(turn);
      return [-4.71+8.763*u+.35*t*(1-3*u),
        .78+.12*(1-u)**3-.058*sin(PI*u)-1.252*t,breadth*(1-.162*t)*cos(turn)];
    };
    const skin=loftSurface(72,36,hull);
    const deck=loftSurface(72,16,(u,v)=>{
      const p=blend(hull(u,0),hull(u,1),v);
      p[1]+=.075*sin(PI*v);
      return p;
    });
    const caps=[0,1].map(end=>loftSurface(4,32,(u,v)=>{
      const p=hull(end,v),q=blend(hull(end,0),hull(end,1),.5);
      q[1]-=.37;
      return blend(q,p,.001+u*.999);
    }));
    const jib=loftSurface(50,70,(u,v)=>{
      const foot=blend([-5.13,1.01,.012],[-.54,1.43,.47],u);
      const head=blend([.82,5.805,.002],[1.02,5.83,.012],u);
      const p=blend(foot,head,v);
      p[0]-=.41*sin(PI*v)*(1-u);
      p[1]+=.35*sin(PI*u)*(1-v);
      p[2]+=(.95+.19*sin(PI*v))*sin(PI*u)*(1-Math.abs(v)**1.68);
      return p;
    });
    const main=loftSurface(52,72,(u,v)=>{
      const foot=blend([-.197,1.29,-.023],[4.614,1.21,-.66],u);
      const head=blend([1.07,5.76,-.02],[1.478,5.78,-.02],u);
      const p=blend(foot,head,v);
      p[2]+=.618*sin(PI*u)*(1-Math.abs(v)**1.55);
      p[0]+=.185*sin(PI*v)*u;
      return p;
    });
    const spars=[
      [[-.38,.67,0],[1.11,6.076,0],.059],
      [[-.32,1.24,0],[4.73,1.159,-.668],.043],
      [[-5.19,.972,0],[-2.07,.845,0],.042],
      [[-5.14,.98,0],[1.1,6.02,0],.012],
      [[4.65,1.14,-.644],[3.48,.74,-.214],.015],
      [[-.55,1.44,.454],[1.94,.718,.729],.015],
    ];
    for(const z of [-1,1]){
      spars.push([[1.08,5.978,0],[.169,.79,z*.881],.013]);
      spars.push([[1.068,5.98,0],[3.136,.752,z*.62],.009]);
    }
    const cockpit=loftSurface(48,10,(u,v)=>{
      const r=.158+.842*(1-v**2);
      return [.414+1.828*r*cos(2*PI*u),.756+.223*v,.462*r*sin(2*PI*u)];
    });
    const trims=[rig([-2.63,.88,0],[.69,.919,0],.042)];
    for(const z of [-1,1]){
      const p=[[-4.28,.922,z*.268],[-2.21,.895,z*.841],[1.29,.87,z*.824],[3.804,.861,z*.545]];
      p.forEach(([x,y,Z],i)=>{
        trims.push(rig([x,y-.109,Z],[x,y+.117,Z],.017));
        if(i)trims.push(rig([x,y+.107,Z],[p[i-1][0],p[i-1][1]+.107,p[i-1][2]],.009));
      });
    }
    return {skin,caps,deck,cockpit,trims,jib,main,spars:spars.map(arg=>rig(...arg))};
  }
  function decal(s,n){
    const canvas=document.createElement("canvas");
    canvas.width=1536;canvas.height=1024;
    const c=canvas.getContext("2d");
    c.fillStyle="white";
    c.font="900 598px "+s.theme.sans;
    c.textAlign="center";c.letterSpacing="-40px";
    c.fillText(n,739,663);
    return canvas;
  }

  const palette=`
const vec3 cream=vec3(1.,.969,.892);
const vec3 rust=vec3(1.04,.266,.065);
const vec3 ink=vec3(.063,.117,.224);
uniform float time,day;
uniform vec3 teams[3];
vec3 uniformColor(float n){return n<.5?cream:n<1.5?rust:ink;}`;
  const model=palette+`
uniform sampler2D decal;
uniform int part;
uniform float team;
in vec2 uv;
in vec3 ns,world;
out vec4 color;
float line(float x,float width){
  return 1.-smoothstep(width,width+max(.0001,fwidth(x)),abs(x));
}
void main(){
  vec3 N=normalize(ns);
  vec3 V=normalize(eye-world);
  N*=dot(V,N)<0.?-1.:1.;
  vec3 L=normalize(vec3(-.83,.943,.13));
  float light=dot(N,L);
  vec3 deck=uniformColor(team),paint=deck;
  if(part<2){
    // A coloured strip follows each panel boundary. An independent set of
    // planar coordinates keeps the racing number square on the curved luff.
    vec2 p=uv;
    float panel=line(fract(uv.y*8.0)-.5,.007);
    float edge=max(line(uv.y,.017),line(p.x,.012));
    float stripe=p.y-.15*p.x*(1.-p.y);
    vec3 accent=team<.5?rust:cream;
    if(part==1){
      float k=p.y;
      vec2 xy=vec2((p.x-.411)*(1.-k*.9)*1.517+.5,.5-(p.y-.371)*2.14);
      float mark=texture(decal,clamp(xy,.0,1.)).a;
      paint=mix(paint,team<.5?ink:cream,mark*day);
      paint=mix(paint,accent,(1.-smoothstep(.142,.162,stripe))*day);
    }else{
      float swash=line(stripe-.274,.110)+line(stripe-.074,.032);
      paint=mix(paint,accent,swash*day);
    }
    float silk=pow(sat(dot(normalize(L+V),N)),23.);
    float gather=sin(274.*p.y+9.*p.x+5.*time)*exp(-10.*p.x);
    paint*=mix(vec3(.65,.738,.87),vec3(1.235,1.18,1.12),sat(.55+.52*light+.026*gather));
    paint=paint*(1.-.122*panel-.187*edge)+.096*silk;
  }else if(part==2){
    paint=mix(paint,ink,.89*day*line(uv.y-.096,.04));
    paint=mix(paint,ink,.89*day*line(uv.y-.904,.04));
    paint*=mix(vec3(.49,.541,.61),vec3(1.033),.59+.32*light-.45*line(world.y,.082));
    paint+=.09*pow(sat(dot(V,reflect(-L,N))),13.);
  }else if(part==3){
    float track=line(abs(uv.y-.5)-.39,.019);
    paint=mix(cream*.95,ink,.965*day*track);
  }else if(part==5){
    paint=mix(ink,deck,smoothstep(.55,.74,uv.y)+line(uv.y,.24));
  }else{
    paint=mix(ink*.71,vec3(.953),.54+.47*light);
  }
  color=vec4(mix(part==4?ink:cream,paint,.11+.89*day)+grain(),1.);
}`;
  const ocean=palette+`
in vec2 uv;
out vec4 color;
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
}
float waves(vec2 p){
  float h=.099*noise(p*vec2(.77,1.72)+time*vec2(.54,.133));
  h+=.058*noise(p*vec2(1.52,3.71)-time*.8);
  h+=.032*noise(p*vec2(3.81,8.28)+time*vec2(.953,1.21));
  h+=.013*noise(p*vec2(8.36,23.3)-time*1.5);
  return h-.097;
}
void main(){
  vec3 dir=normalize(view*vec3(uv/lens,1.));
  if(dir.y>=-.0001)discard;
  float d=min(2000.,-eye.y/dir.y);
  vec3 world=eye+d*dir;
  vec2 pos=world.xz;
  vec2 p=pos-vec2(time*4.81,0.);
  float water=waves(p);
  vec3 D=vec3(.044,0.,water);
  vec2 slope=vec2(waves(p+D.xy),waves(p+D.yx))-water;
  vec3 N=normalize(vec3(-slope.x,D.x,-slope.y));
  vec3 refl=reflect(dir,N);
  float depth=-dir.y;
  vec3 bay=mix(vec3(.016,.332,.586),vec3(.021,.702,.711),
               smoothstep(.16,.96,.54*depth+.392*noise(.035*p)));
  vec3 sea=mix(bay,blue(.619+.271*refl.y),.752*(1.-smoothstep(.05,.735,depth)));
  float glint=sat(dot(refl,normalize(vec3(.49,.68,-.72))));
  float glow=sat(dot(refl,normalize(vec3(-.91,.5,-.08))));
  float glitter=3.52*pow(glint,338.)+.238*pow(glint,38.)+2.87*pow(glow,139.);
  sea*=.91+1.31*water+.242*dot(N,normalize(vec3(.12,.423,-.602)));
  sea+=vec3(1.,.98,.85)*min(1.182,glitter)*(1.-smoothstep(18.,118.,d));
  float haze=smoothstep(26.,212.,d);
  float w=0.;
  vec3 shine=vec3(0.);
  for(int i=0;i<3;++i){
    vec3 crew=teams[i];
    vec2 q=pos-crew.xy;
    float x=q.x+4.816;
    float swell=smoothstep(-.25,3.,x);
    float lobe=abs(q.y)+water*.724;
    float outer=lobe-swell*.634-x*.218;
    float foam=exp(-abs(outer)*max(1.32,8.-.408*x));
    foam+=.586*exp(-lobe*max(.11,1.62-.057*x))*smoothstep(6.,9.,x);
    foam*=smoothstep(-.02,.85,x)*(1.-smoothstep(8.,51.,x));
    w+=foam*(.29+.71*smoothstep(.33,4.,x));
    float shadow=(q.x-1.7)*(q.x-1.7)*.054+pow(abs(q.y+.28)*.67,2.);
    sea*=.31+.69*smoothstep(.42,1.84,shadow+water*1.51);
    float y=eye.z>crew.y?q.y:-q.y;
    if(y>0.){
      float spread=x-(eye.x-crew.x)*y/max(.001,abs(eye.z-crew.y));
      float width=abs(spread-4.5+6.*N.x)+water*(34.+y);
      float fall=smoothstep(.08,.47,depth);
      shine+=uniformColor(crew.z)*(1.-smoothstep(1.5,4.,width))*
             (1.-smoothstep(.14,5.7,y))*sat(.54+.57*N.z-.434*fall);
    }
  }
  sea+=shine*.476;
  sea=mix(sea,vec3(.91,1.,.986),smoothstep(.128,.96,w*(.441+noise(p*6.1)+water*5.3)));
  vec3 far=mix(blue(.0),vec3(.87,.91,.98),.63);
  color=vec4(mix(ink,mix(sea,far,haze*.728),day)+grain(),1.);
  gl_FragDepth=clamp(1.0002-.02/max(.05,d*(1.-water/eye.y)*dot(dir,view[2])),0.,1.);
}`;

  const launch=`
uniform float time, height, day;
uniform vec3 team;
out float foam;
void main(){
  vec2 seed=vec2(float(gl_VertexID),team.z+.419);
  float a=hash(seed),b=hash(seed+25.),c=hash(seed+49.),f=hash(seed+157.);
  float side=gl_VertexID%2==0?-1.:1.;
  float v=1.+(1.87+.36*sin(4.06*time+team.z))*b*b;
  float life=v/4.905;
  float t=fract(time/life+hash(seed-2.12))*life;
  float x=-4.465+3.98*a*a;
  float z=.13+.846*(1.-pow((4.53-x)/9.,4.));
  vec3 p=vec3(team.x+x+t*(2.57+3.48*f),.013+t*(v-4.905*t),team.y+side*(z+t*(.43+1.35*c)));
  vec3 q=(p-eye)*view;
  gl_Position=vec4(q.xy*lens,q.z*1.0004-.04,q.z);
  gl_PointSize=clamp(height*lens.y*(.026+.054*c)/q.z,1.1,19.);
  foam=day*(.12+.37*f)*(1.-.75*t/life);
}`;
  const splash=`
in float foam;
out vec4 color;
void main(){
  vec2 p=gl_PointCoord-.5;
  color=vec4(.948,.989,1.,foam*(1.-smoothstep(.047,.245,dot(p,p))));
}`;
  function racing(s,gl,{camera,noise,atmosphere,surface,screen,program,surfaceMesh}){
    const spray=program(camera+noise+launch,splash);
    const parts=build();
    const entries=[
      [parts.jib,0],[parts.main,1],[parts.skin,2],...parts.caps.map(p=>[p,2]),
      [parts.deck,3],[parts.cockpit,5],...parts.trims.map(p=>[p,4]),...parts.spars.map(p=>[p,4])
    ].map(([p,code])=>[surfaceMesh(p),code]);
    const water=program(screen,camera+atmosphere+ocean),boat=program(surface,camera+atmosphere+model);
    const decals=numbers.map(n=>{
      const tex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,decal(s,n));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
      return tex;
    });
    return function race(set,time,{fleet,day=1}){
      set(water);
      gl.uniform1f(water.time,time);
      gl.uniform1f(water.day,day);
      const hulls=[[1000,1000,0],[1000,1000,0],[1000,1000,0]];
      fleet.forEach((p,i)=>hulls[i]=p);
      gl.uniform3fv(water["teams[0]"],hulls.flat());
      gl.depthFunc(gl.LEQUAL);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.depthFunc(gl.LESS);
      set(boat);
      gl.uniform1f(boat.day,day);
      gl.uniform1f(boat.time,time);
      for(const [x,z,team] of fleet){
        gl.bindTexture(gl.TEXTURE_2D,decals[team]);
        const t=time+team*2.15;
        const pitch=(.026*sin(3.56*t)+.01*sin(5.28*t))*day;
        const lean=(.123+.069*sin(2.231*t))*day;
        const a=cos(lean),b=sin(lean),c=cos(pitch),d=sin(pitch);
        gl.uniform1f(boat.team,team);
        gl.uniformMatrix3fv(boat.turn,false,[c,d,0,-d*a,c*a,b,d*b,-b*c,a]);
        gl.uniform3fv(boat.origin,[x,.057*sin(4.06*t)-.078*day,z]);
        for(const [mesh,key] of entries){
          gl.uniform1i(boat.part,key);
          gl.bindVertexArray(mesh.vao);
          gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
        }
      }
      gl.bindVertexArray(null);
      set(spray);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(spray.time,time);gl.uniform1f(spray.day,day);
      gl.uniform1f(spray.height,gl.canvas.height);
      for(const p of fleet){
        gl.uniform3fv(spray.team,p);
        gl.drawArrays(gl.POINTS,0,3200);
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    };
  }
  globalThis.regatta={build,racing,numbers};
})();

/* One camera for the sky, print, halyard and metalwork. World units are metres. */
(() => {
  "use strict";
  const camera=`
uniform mat3 view;
uniform vec3 eye;
uniform vec2 lens;`;
  const noise=`
float sat(float t){return clamp(t,0.,1.);}
float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}`;
  const atmosphere=noise+`
float grain(){return (hash(gl_FragCoord.xy)-.5)*.025;}
vec3 blue(float h){
  return mix(vec3(.302,.694,.995),vec3(.033,.205,.663),sat(h*.985+.075));
}`;
  const screen=`
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
  gl_Position=vec4(uv,1.,1.);
}`;
  const clouds=camera+atmosphere+`
uniform float time,day;
in vec2 uv;
out vec4 color;
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
}
float cumulus(vec2 p){
  float sum=0.,a=.55;
  for(int i=0;i<7;i++){
    float n=noise(p);
    sum+=n*a;
    p=mat2(1.85,.78,-.78,1.85)*p+.26*n+5.17;
    a*=.51;
  }
  return sum;
}
void main(){
  vec3 ray=normalize(view*vec3(uv/lens,1.));
  float h=ray.y;
  vec3 sky=blue(h);
  vec2 p=vec2(ray.x/(.94-ray.z*.4),h)*vec2(4.5,6.);
  p.x-=.021*time;
  float n=cumulus(p+vec2(-19.,.74));
  float cover=smoothstep(.509,.755,n-h*.274);
  float streak=smoothstep(.51,.81,cumulus(p*vec2(.38,2.68)+h*3.+7.));
  sky=mix(sky,vec3(.96,.99,1.),.23*streak);
  sky=mix(sky,vec3(.99,.985,.967)*(.90+.1*n),.98*cover);
  sky=mix(sky,vec3(.844,.907,1.),.48*(1.-smoothstep(-.25,.3,h)));
  sky+=.46*pow(sat(dot(ray,normalize(vec3(-.94,.73,-.12)))),6.);
  color=vec4(mix(vec3(.063,.117,.224),sky,day)+grain(),1.);
}`;
  const surface=camera+`
layout(location=0) in vec3 position;
layout(location=1) in vec2 tex;
layout(location=2) in vec3 normal;
uniform mat3 turn;
uniform vec3 origin;
out vec2 uv;
out vec3 world,ns;
void main(){
  uv=tex;
  ns=turn*normal;
  world=origin+turn*position;
  vec3 p=(world-eye)*view;
  gl_Position=vec4(p.xy*lens,p.z*1.0004-.04,p.z);
}`;
  const lamp=`
uniform mat3 sunlight;
uniform vec3 anchor;
vec3 toLight(vec3 p){return ((p-anchor)*sunlight)*vec3(.43,.43,.16);}`;
  const cast=lamp+`
layout(location=0) in vec3 position;
uniform mat3 turn;
uniform vec3 origin;
void main(){
  gl_Position=vec4(toLight(origin+turn*position),1.);
}`;
  const material=camera+atmosphere+lamp+`
in vec3 world,ns;
in vec2 uv;
uniform int finish;
uniform sampler2D graphic;
uniform highp sampler2DShadow shade;
float lit(vec3 p,vec3 normal,vec3 light){
  vec3 q=toLight(p+normal*(dot(normal,light)>0.?1.:-1.)*.0036)*.5+.5;
  if(any(greaterThan(abs(q-.5),vec3(.499))))return 1.;
  q.z-=.00013;
  vec3 d=vec3(.00046,.00017,0.);
  return .25*(texture(shade,q+d)+texture(shade,q-d)+
              texture(shade,q+vec3(-d.y,d.x,0.))+texture(shade,q+vec3(d.y,-d.x,0.)));
}
out vec4 color;
const float tau=6.28318530718;
float stripe(float x,float size,float blur){
  return 1.-smoothstep(size-blur,size+blur,abs(x));
}
float yarn(float x,float width){
  return sin(tau*x)*(1.-smoothstep(.28,.90,width));
}
void main(){
  vec3 N=normalize(ns);
  vec3 V=normalize(eye-world);
  vec3 L=-sunlight[2];
  float sun=lit(world,N,L);
  float facing=dot(N,V);
  vec3 H=normalize(V+L),R=reflect(-V,N);
  vec3 result;
  if(finish==0){
    vec2 p=uv*vec2(3400.,2000.); // mm
    vec2 px=max(fwidth(p),vec2(.01));
    vec2 edge=min(p,vec2(3400.,2000.)-p);
    float hole=length(vec2(p.x-42.5,edge.y-2000.*3./94.));
    float hem=max(max(stripe(edge.y,27.,px.y),stripe(edge.x,35.,px.x)),stripe(p.x,108.,px.x));
    float seam=max(max(stripe(edge.y-23.,1.7,px.y),stripe(edge.x-31.,1.8,px.x)),
                   stripe(p.x-103.,2.,px.x));
    float stitch=max(stripe(edge.y-18.,.78,px.y)*(.72+.28*yarn(p.x/6.,px.x/6.)),
                     stripe(p.x-97.,.95,px.x)*(.72+.28*yarn(p.y/6.,px.y/6.)));
    vec2 cell=p*vec2(.72,.64);
    float fibre=.6*yarn(cell.x,px.x*.72)+.4*yarn(cell.y+.17*sin(tau*cell.x),px.y*.64);
    float weave=1.+.10*fibre+.025*yarn(cell.y*.21,px.y*.14);
    float nd=dot(N,L);
    // Grazing folds still transmit skylight. Hardware casts a dense shadow at the hoist.
    sun=mix(1.,sun,max(1.-smoothstep(.05,.14,uv.x),.58*smoothstep(.02,.53,nd)));
    float diffuse=.748+.32*nd+.19*abs(min(0.,nd));
    vec3 albedo=texture(graphic,uv).rgb;
    float fresnel=1.-abs(facing);
    float silk=.091*pow(abs(dot(N,H)),15.)+.105*pow(fresnel,3.);
    vec3 light=mix(vec3(.74,.823,1.02),vec3(1.064,1.025,.982),sat(nd+.38));
    result=(albedo*light*diffuse+vec3(.83,.918,1.)*silk)
           *(1.-.076*hem-.18*seam)*weave+.119*stitch;
    result*=.74+.26*smoothstep(11.,29.,hole);
    if(hole<10.9)discard;
  }else if(finish==1){
    float cord=.88+.12*yarn(uv.y*196.+uv.x*8.,fwidth(uv.y)*196.);
    result=vec3(.972,.942,.83)*(.68+.34*dot(N,L))*cord;
  }else{
    float ring=smoothstep(-.25,.012,R.y);
    vec3 alloy=mix(vec3(.146,.187,.233),vec3(.955,.954,.891),ring);
    alloy=mix(alloy,.35+.64*blue(R.y),smoothstep(.16,.32,R.y));
    result=alloy*(.72+.26*dot(N,L))+.24*pow(1.-abs(facing),2.)+
           1.2*pow(sat(dot(R,L)),39.)+.48*pow(sat(dot(R,normalize(vec3(.36,.21,1.)))),72.);
  }
  result*=mix(vec3(.66,.749,.884),vec3(1.),sun);
  color=vec4(result+grain(),1.);
}`;

  const {sin,cos}=Math;
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const unit=a=>a.map(x=>x/Math.hypot(...a));
  const rotate=(a,b,t)=>a.map((x,i)=>x*cos(t)+b[i]*sin(t));
  const add=(a,b)=>a.map((x,i)=>x+b[i]);
  function cameraBasis({eye,aim,roll=0}){
    const forward=unit(aim.map((x,i)=>x-eye[i]));
    const right=unit(cross(forward,[0,1,0]));
    const up=cross(right,forward);
    return [...rotate(right,up,roll),...rotate(up,right,-roll),...forward];
  }
  function equipment(s){
    const canvas=document.createElement("canvas");
    canvas.width=s.canvas.width;canvas.height=s.canvas.height;
    const gl=canvas.getContext("webgl2",{alpha:false,antialias:true,preserveDrawingBuffer:true});
    if(!gl)throw Error("Upwind requires WebGL2");
    const aniso=gl.getExtension("EXT_texture_filter_anisotropic");
    function program(v,f){
      const p=gl.createProgram();
      function addShader(type,code){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,"#version 300 es\nprecision highp float;\n"+code);
        gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(p,shader);
        gl.deleteShader(shader);
      }
      addShader(gl.VERTEX_SHADER,v);addShader(gl.FRAGMENT_SHADER,f);
      gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
      const uniforms={};
      for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
        const name=gl.getActiveUniform(p,i).name;
        uniforms[name]=gl.getUniformLocation(p,name);
      }
      return {program:p,...uniforms};
    }
    const air=program(screen,clouds),form=program(surface,material),depth=program(cast,"void main(){}");
    const sunView=cameraBasis({eye:[-.77,.87,.6],aim:[0,0,0]});
    const fbo=gl.createFramebuffer(),shadow=gl.createTexture(),mapSize=2048;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,shadow);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,mapSize,mapSize);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0);
    gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Cannot render shadows");
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(form.program);
    gl.uniform1i(form.shade,1);
    function surfaceMesh({vertices,indices},mobile=false){
      const vao=gl.createVertexArray(),buffer=gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,vertices,mobile?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
      for(const [i,n,offset] of [[0,3,0],[1,2,12],[2,3,20]]){
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,offset);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return {vao,buffer,count:indices.length};
    }
    const poles=surfaceMesh(loft.mast),line=surfaceMesh(loft.rope),ring=surfaceMesh(loft.eyelet);
    const link=surfaceMesh(loft.shackle),cap=surfaceMesh(loft.ferrule),band=surfaceMesh(loft.collar);
    const flag=surfaceMesh(loft.cloth(0,.6),true);
    const plates=[0,1,2].map(index=>{
      const tex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,printKit.textile(s,index));
      for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
      if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);
      gl.generateMipmap(gl.TEXTURE_2D);
      return tex;
    });
    function wave(time,{position=[0,0,0],yaw=0,offset=0,wind=.8,art=0}){
      const turn=([x,y,z])=>[x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw)];
      const matrix=[...turn([1,0,0]),0,1,0,...turn([0,0,1])];
      const anchor=add(position,turn([1.37,.1,.2]));
      const {vertices}=loft.cloth(time+offset,wind);
      gl.bindTexture(gl.TEXTURE_2D,plates[art]);
      gl.bindBuffer(gl.ARRAY_BUFFER,flag.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices);
      function geometry(shader){
        gl.useProgram(shader.program);
        gl.uniformMatrix3fv(shader.sunlight,false,sunView);
        gl.uniform3fv(shader.anchor,anchor);
        function draw(mesh,finish,origin=[0,0,0],basis=matrix){
          if(shader===form)gl.uniform1i(form.finish,finish);
          gl.uniformMatrix3fv(shader.turn,false,basis);
          gl.uniform3fv(shader.origin,add(position,turn(origin)));
          gl.bindVertexArray(mesh.vao);
          gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
        }
        draw(flag,0);
        draw(poles,2,[-.103,0,0]);
        draw(band,2,[-.103,0,0]);
        draw(cap,2,[-.019,0,.002]);
        draw(line,1,[-.019,0,.002]);
        for(const row of [3,91]){
          const p=(row*161+2)*8;
          const [x,y,z]=vertices.subarray(p,p+3);
          const N=Array.from(vertices.subarray(p+5,p+8)),U=unit(cross([0,1,0],N));
          draw(link,2,[x,y,z]);
          draw(ring,2,[x,y,z],[...turn(U),...turn(N),...turn(cross(U,N))]);
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.viewport(0,0,mapSize,mapSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      geometry(depth);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,canvas.width,canvas.height);
      geometry(form);
    }
    let race;
    return function shoot(s,cam,flags){
      // Texture lettering bypasses Stage.text. Register the printed copy even on cached frames.
      if(flags?.some(f=>!f.art)){
        s.measure("逐风",{font:s.theme.display,weight:400});
        s.measure("UPWIND",{weight:900});
        s.measure("SAIL WEEK",{font:s.theme.mono,weight:400});
      }
      if(flags?.some(f=>f.art===1))s.measure("27",{weight:900});
      if(cam.fleet)for(const [,,team] of cam.fleet)s.measure(regatta.numbers[team],{weight:900});
      const view=cameraBasis(cam),time=s.time;
      function set(p){
        gl.useProgram(p.program);
        gl.uniform2f(p.lens,cam.focal*s.h/s.w,cam.focal);
        gl.uniformMatrix3fv(p.view,false,view);
        gl.uniform3fv(p.eye||null,cam.eye);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      set(air);
      gl.uniform1f(air.time,time);
      gl.uniform1f(air.day,cam.day??1);
      gl.bindVertexArray(null);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.enable(gl.DEPTH_TEST);
      if(cam.fleet){
        if(!race)race=regatta.racing(s,gl,{camera,noise,atmosphere,surface,screen,program,surfaceMesh});
        race(set,time,cam);
      }else{
        set(form);
        for(const flag of flags)wave(time,flag);
      }
      gl.bindVertexArray(null);
      if(gl.isContextLost())throw Error("Upwind lost its WebGL context");
      s.c.drawImage(canvas,0,0,s.w,s.h);
    };
  }
  let shoot;
  globalThis.sail=(s,cam,flags)=>{
    if(!shoot)shoot=equipment(s);
    shoot(s,cam,flags);
  };
})();

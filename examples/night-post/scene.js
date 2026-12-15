(() => {
  "use strict";
  const {valley,bridge,train,nose,SCALE,RAIL,LAKE,trees,box,oval,range,sin,cos,TAU,finish}=Post;
  function crossing(s,f){
    const c=s.c;
    valley(c,f);
    s.use("fx.snow",{count:513,seed:39,radius:1.42,fall:63,wind:-40,gust:24,opacity:.67});
    bridge(c,f);
    train(c,f,nose(f),RAIL,SCALE);
    s.use("fx.water",{line:LAKE,span:765,cycles:6.6,period:33,amplitude:24,opacity:.69,tint:"#032759"});
    for(let i=0;i<158;i++){
      const y=range(815,1085,i,83);
      const x=range(1087,1496,i,194)+22*sin(i+f*.08);
      c.globalAlpha=.087*(1+cos(i*.7+f*.108));
      oval(c,x,y,range(3,46,i,715),range(.4,2.4,i,317),"#fffdb2");
    }
    c.globalAlpha=1;
    trees(c,f);
    s.use("fx.snow",{count:209,seed:787,radius:2.76,fall:166,wind:-111,gust:65,opacity:.85});
  }
  globalThis.drawFrame=s=>{
    const f=s.frame;
    if(f>=55 && f<=95)s.use("fx.shutter",{samples:5,exposure:.44,content:z=>Post.opening(z,crossing)});
    else if(f<98)Post.opening(s,crossing);
    else if(f<210)crossing(s,f);
    else if(f>=510)Post.arrive(s,f);
    else{
      if(f<355)Post.side(s,f);
      const inside=z=>Post.cabin(z,z.frame,Post.portrait(z,crossing,90,true));
      s.use("cut.crossing",{start:335,frames:21,angle:Math.PI+.164,width:572,soft:71,
        color:"#09132e",content:inside,detail:(layer,{length:L})=>{
          const c=layer.c;
          for(const x of [-227,196]){
            box(c,x-16,-L/2,53,L,"#162548");
            box(c,x-7,-L/2,6,L,"#355873");
            for(let y=-L/2;y<L/2;y+=113){
              oval(c,x+11,y,19,13,"#020a1f");
              oval(c,x+10,y-2,18,11,"#162e53");
            }
          }
        }});
    }
    if(f>=498 && f<510)s.scope(c=>{c.globalAlpha=Post.tween(f,498,510);Post.tunnel(s,f);});
    finish(s);
  };
})();

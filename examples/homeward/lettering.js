/* Original two-character title. The third coordinate controls brush pressure.
   Paths are laid down in stroke order. Only this specific title uses the drawn mark. */
(() => {
  "use strict";
  const {mix,clamp,noise}=MD;
  const {sin,cos,PI}=Math;
  const water=[
    [[6,4,.12],[15,8,6],[20,14,10],[18,18,5],[11,20,.21]],
    [[-1,31,.14],[7,33,6],[12,38,10],[11,42,6],[3,45,.12]],
    [[-4,72,.14],[1,69,3],[8,70,7],[11,80,11],[11,88,6],[12,74,6],[20,49,3],[25,31,.18]]
  ];
  const hui=[...water,
    [[28,17,.19],[33,21,6],[37,30,9],[37,57,8],[38,81,9],[37,94,6],[35,98,.2]],
    [[35,26,1],[51,22,4],[73,16,6],[86,12,7],[93,17,12],[92,34,11],[91,62,9],
     [87,85,12],[83,93,9],[77,88,4],[68,81,.12]],
    [[45,41,.4],[50,45,6.7],[52,58,7],[53,69,6],[52,71,.41]],
    [[49,45,2],[63,40,4],[73,36,6],[74,40,8.5],[70,61,7],[68,66,3]],
    [[51,65,2],[64,62,4],[74,61,6],[76,62,.12]],
    [[35,87,.2],[49,84,5],[70,80,6],[83,79,5]]
  ];
  const you=[...water,
    [[32,4,.1],[41,8,7],[45,14,9],[42,18,4],[34,21,.12]],
    [[25,30,.1],[32,32,5],[47,27,5],[57,23,6],[61,24,.21]],
    [[39,47,1],[51,43,5],[56,45,7],[55,58,8],[50,78,10],[44,86,8],
     [39,82,5],[32,75,.17]],
    [[41,30,1.1],[43,34,8],[39,51,7],[32,68,5],[23,83,3],[15,94,.14]],
    [[70,1,.2],[74,6,8],[70,15,7],[63,27,4],[56,36,.35]],
    [[64,22,.36],[73,23,4],[91,17,7],[101,18,.1]],
    [[60,42,.35],[68,42,4],[85,37,6],[90,39,9],[84,45,5],[74,53,.34]],
    [[70,48,.31],[78,54,7],[82,65,9],[82,82,8],[79,94,11],[73,98,7],[61,88,1.22],[58,86,.1]],
    [[49,67,.18],[61,67,4],[82,61,5],[102,57,9],[110,59,.47]]
  ];
  function sweep(key,d) {
    const h=clamp(d)*(key.length-1),i=Math.min(key.length-2,h|0);
    const t=h-i;
    const a=key[Math.max(0,i-1)],b=key[i],c=key[i+1],e=key[Math.min(i+2,key.length-1)];
    return b.map((v,j)=>{
      const m=c[j]-v,lo=.48*(c[j]-a[j]),hi=.48*(e[j]-v);
      return v+t*(lo+t*(3*m-2*lo-hi+t*(lo+hi-2*m)));
    });
  }
  function drag(c,key,progress,index,weight){
    if(progress<=0)return;
    const n=18*key.length,pts=[];
    for(let i=0;i<=Math.ceil(n*progress);i++){
      const u=Math.min(progress,i/n);
      const [x,y,r]=sweep(key,u);
      const a=sweep(key,u-.004),b=sweep(key,u+.004);
      const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;
      const size=Math.max(.05,r*weight*.5);
      pts.push({x,y,du:-size*dy/d,dv:size*dx/d});
    }
    const alpha=c.globalAlpha;
    for(let j=0;j<15;j++){
      const strand=j?2*(j%2)-1:0;
      const at=strand*(.4+.74*noise(index*80+j,12));
      const width=j?.047+.11*noise(index*5+j,39):.655;
      c.globalAlpha=alpha*(j?.36+.55*noise(j,15):1);
      c.beginPath();
      for(const dir of [1,-1]){
        for(let m=0;m<pts.length;m++){
          const ix=dir===1?m:pts.length-1-m;
          const {x,y,du,dv}=pts[ix];
          const a=at+dir*width+.106*(noise(ix,j+index)-.5)+.074*sin(ix*.115+j*1.8);
          c.lineTo(x+du*a,y+dv*a);
        }
      }
      c.fill();
    }
    c.globalAlpha=alpha;
  }
  function character(s,paths,open,x,y,size,weight){
    s.scope(c=>{
      c.translate(x,y);c.scale(size/100,size/100);
      c.transform(1,-.032,-.058,1,1.3,.5);
      c.fillStyle="#122827";
      for(let i=0;i<paths.length;i++)
        drag(c,paths[i],clamp((paths.length+1.4)*open-i,0,2.4)/2.4,i,weight);
    });
  }
  const inscription=(s,a,b,weight=1,size=223)=>{
    const {tall,w,h}=s;
    const left=w/2-(tall?.493:1.081)*size;
    const base=h/2-(tall?1.178:.64)*size;
    character(s,hui,a,left,base,size,weight);
    character(s,you,b,left+(tall?.01:1.044)*size,base+(tall?1.11:.006)*size,size,weight);
  };

  // A cut paper impression. Let a few pinholes show through the ink.
  function seal(s,x,y,size,alpha){
    s.scope(c=>{
      c.translate(x,y);c.rotate(-.061);c.scale(size/54,size/54);
      c.globalAlpha=alpha;
      c.fillStyle="#c72c0f";
      c.beginPath();c.moveTo(-21,-31);c.lineTo(23,-30);c.lineTo(26,-26);c.lineTo(25,27);
      c.lineTo(21,31);c.lineTo(-23,30);c.lineTo(-25,24);c.lineTo(-26,-25);c.fill();
      c.fillStyle="#fff3d0";c.strokeStyle="#fff3d0";c.lineWidth=2.4;
      c.beginPath();c.roundRect(-20.5,-25,41,50,3);c.stroke();
      c.beginPath();c.moveTo(-13,14);
      c.bezierCurveTo(-11,4,-15,-12,-1,-16);
      c.bezierCurveTo(10,-14,13,-5,7,3);c.quadraticCurveTo(2,8,4,14);
      c.lineTo(13,12);c.lineTo(6,20);c.lineTo(-3,13);
      c.bezierCurveTo(1,8,-8,1,-13,14);c.fill();
      c.fillStyle="#c72c0f";c.beginPath();c.arc(-2,-9,2.8,0,2*PI);c.fill();
      c.fillStyle="#ffdfa8";c.globalAlpha=alpha*.65;
      for(let i=0;i<91;i++)c.fillRect(48*noise(i,7)-24,58*noise(i,39)-29,noise(i,19)*2,.27+noise(i,87)*2);
    });
  }

  globalThis.title=s=>{
    const {tall,w,h,c}=s;
    const x=w/2,y=h/2,size=tall?194:215;
    const a=s.at(309,42,"smooth"),b=s.at(343,55,"smooth");
    inscription(s,a,b,.91,size);
    if(a>0)s.reserve("brush",x-(tall?114:253),y-(tall?246:151),tall?236:485,tall?438:252);
    const stamp=s.at(393,8,"release"),subtitle=s.at(384,28,"sine");
    if(stamp>0){
      const sx=x+(tall?-145:268),sy=y+(tall?141:53);
      seal(s,sx,sy,tall?44:48,stamp);
      s.reserve("stamp",sx-26,sy-30,52,60);
    }
    if(subtitle>0)s.scope(()=>{
      c.globalAlpha=subtitle;
      s.text(s.plan.subtitle,x+5,y+(tall?270:174)+14*(1-subtitle),
        {id:"latin",align:"center",font:s.theme.sans,size:tall?45:48,weight:400,
          color:"#182f2e",tracking:.201,audit:subtitle>.98});
    });
  };
})();

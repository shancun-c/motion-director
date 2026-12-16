/* An illustrated long-finned goldfish, seen from above. */
(() => {
  "use strict";
  const {noise,clamp,mix,TAU}=MD;
  const {sin,cos,PI,abs,sqrt}=Math;
  const pigment={
    cinnabar:["#f32d0c","#800903","#f85f14","#ffb335","#62140a","#fff5c6","#ff3b06"],
    ink:["#182934","#07131d","#245463","#879b95","#00050a","#fff6cd","#1c2932"]
  };
  const strip=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  // Half breadth on a unit centreline. Semicircular nose, high shoulders and narrow wrist.
  function breadth(u) {
    const a=clamp(u);
    return .03+.471*sqrt(a)*(1-a)**2.12+.026*sin(PI*a)**2;
  }
  MD.register("shape.veiltail",(s,o,p)=>{
    const {x=s.w/2,y=s.h/2,length=550,heading=0,bend=0,phase=p,stroke=1,
      color="cinnabar",seed=5,detail=1}=o;
    if(![x,y,length,heading,bend,phase,stroke,detail].every(Number.isFinite)||
       length<=0||abs(bend)>1.75||stroke<0||stroke>1.2||detail<0||detail>1||
       !Number.isInteger(seed)||!Object.hasOwn(pigment,color))
      throw Error("Check veiltail pose, amplitude, detail, seed and ink");
    const [body,base,edge,gold,deep,silk,fire]=pigment[color];
    const c=s.c;
    c.translate(x,y);
    c.rotate(heading+PI);
    c.scale(length/1000,length/1000);
    c.lineCap=c.lineJoin="round";
    const time=phase*TAU, random=k=>noise(k,seed);
    const angle=u=>bend*u+stroke*(.07*sin(time)+.61*u**1.56*sin(time-5.42*u+.8));
    // Integrate along distance. A change of tail beat cannot stretch the spine.
    const back=[[0,0]];
    for(let i=0;i<100;i++){
      const a=angle((i+.5)*.01);
      back.push([back[i][0]+10*cos(a),back[i][1]+10*sin(a)]);
    }
    const joint=back[100],a1=angle(1);
    const at=(u,v=0)=>{
      const b=clamp(u)*100,i=Math.min(99,b|0),a=angle(b*.01);
      const d=(u-b*.01)*1000;
      return [mix(back[i][0],back[i+1][0],b-i)+d*cos(a)-1000*v*sin(a),
              mix(back[i][1],back[i+1][1],b-i)+d*sin(a)+1000*v*cos(a)];
    };
    const alpha=c.globalAlpha;
    function path(pts,ink,opacity=1,width=0,closed=false) {
      if(!opacity)return;
      c.globalAlpha=alpha*clamp(opacity);
      c.beginPath();c.moveTo(...pts[0]);
      for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
      if(width>0){
        if(closed)c.closePath();
        c.strokeStyle=ink;c.lineWidth=width;c.stroke();
      }else{c.closePath();c.fillStyle=ink;c.fill()}
    }
    function spot([a,b],r,ink,opacity=1,ratio=1,tilt=0){
      c.globalAlpha=alpha*clamp(opacity);
      c.beginPath();c.ellipse(a,b,r,r*ratio,tilt,0,TAU);
      c.fillStyle=ink;c.fill();
    }
    function gradient(start,end,stops){
      const g=c.createLinearGradient(...start,...end);
      for(const [t,ink] of stops)g.addColorStop(t,ink);
      return g;
    }
    function fin(ray,n,weight=1) {
      const points=strip(24,t=>ray(t,0)).concat(strip(32,t=>ray(1,t)),strip(24,t=>ray(1-t,1)));
      const g=gradient(ray(0,.5),ray(1,.63),[[0,base],[.33,fire],[.65,edge],[.92,silk],[1,silk]]);
      path(points,g,.67*weight);
      path(points,body,.27*weight,1.1,true);
      for(let i=0;i<n;i++){
        const r=random(31+i),q=i/n;
        const len=.9+.1*random(i+7);
        const count=n>25?24:14;
        const pts=strip(count,t=>ray(t*len,q));
        path(pts,i%4===1?base:r<.37?fire:body,(.11+.65*r)*weight,.78+r*2.05);
        if(i%3===1)path(strip(count,t=>ray(.17+t*.824,q+.017)),silk,.68*weight,.9);
        if(i%2===0)path(strip(count,t=>ray(.26+t*.74,q+.004)).concat(
          strip(count,t=>ray(1-t*.74,q+.014+.017*t))),i%6===0?fire:edge,.45*weight);
      }
      path(strip(29,t=>ray(t,1)),base,.66*weight,2.3);
      path(strip(29,t=>ray(t,.95)),gold,.75*weight,1.4);
    }
    // Free trailing lobes lag the caudal peduncle. Each ray has its own travel.
    for (const side of [-1,1]){
      const turns=[[...joint]],angles=[];
      for(let j=0;j<=112;j++){
        const u=j*.01;
        const a=a1+u*bend*.24+stroke*(.501*sin(time-4.62-4.8*u)-.501*sin(time-4.62))
          +.068*stroke*sin(time-7*u);
        angles.push(a);
        turns.push([turns[j][0]+10*cos(a),turns[j][1]+10*sin(a)]);
      }
      const tail=(t,q)=>{
        const d=t*(.39+.45*q+.19*sin(q*PI*.8)+.066*sin(3.5*PI*q+.5*side)+.016*sin(q*46+side));
        const l=d*.975;
        const p=100*l,i=p|0;
        const a=angles[i],lean=stroke*cos(time-4.2-5*d+side*q);
        const dx=1000*(-.046-.089*q*l*l+.059*sin(6*l)*q*l);
        const dy=1000*side*(.026*q+(.429+.088*lean)*l*q+.062*sin(6*l)*q+
          .109*sin(q*PI)*l+.022*sin(8*l+q*8)*l);
        return [mix(turns[i][0],turns[i+1][0],p-i)+cos(a)*dx-sin(a)*dy,
          mix(turns[i][1],turns[i+1][1],p-i)+sin(a)*dx+cos(a)*dy];
      };
      fin(tail,Math.round(24+58*detail),1);
      for(let i=0;i<5;i++) {
        const k=.992-i*.015;
        path(strip(45,t=>tail(t*(1.07-i*.016),k)),i===1?gold:base,.5,1.3);
      }
      // Pelvic and pectoral fans.
      for(const front of [false,true]){
        const g=front?.235:.558, k=front?1:.59;
        const beat=.053*cos(time+.93*side)*stroke;
        const wing=(t,q)=>{
          const e=.82+.35*q+.058*sin(PI*q*3)+.026*sin(7*PI*q);
          return at(g+.045*q+t*(.158+.177*q+beat*q)*k,
            side*(breadth(g)*.61+k*t*e*(.249-.121*q-beat*.5)
                +k*.07*sin(PI*t)*(1-q)));
        };
        fin(wing,Math.round((10+detail*19)*k),front?.95:.73);
      }
    }
    const rim=strip(90,t=>at(t*t,breadth(t*t))).concat(strip(90,t=>{
      const u=(1-t)**2;return at(u,-breadth(u));
    }));
    path(rim,gradient(at(0),at(.94),[[0,fire],[.29,body],[.62,base],[1,fire]]));
    c.save();c.clip();
    for(const side of [-1,1]){
      const band=(a,b)=>strip(80,t=>at(t,side*breadth(t)*a)).concat(
        strip(80,t=>at(1-t,side*breadth(1-t)*b)));
      for(let i=0;i<11;i++)path(band(.49+.044*i,1),edge,.103);
      path(band(.85,1),gold,.46);
      path(band(.92,1),silk,.4);
      for(let i=0;i<5;i++)path(band(i*.049,.4-i*.022),deep,.051);
    }
    // Pigment pools run with the scales.
    for(let i=0;i<96;i++){
      const u=.14+random(300+i)*.87, v=(2*random(370+i)-1)*breadth(u);
      spot(at(u,v),10+random(i)*60,i%5===0?gold:i%3===0?base:fire,.135,.51,angle(u));
    }
    for(let row=-8;row<=8;row++){
      const q=row/8.75;
      for(let j=0;j<23;j++){
        const u=.928-(j+((row&1)*.5))*.031;
        if(u<.225+.043*(1-q*q))continue;
        const r=random((row+8)*31+j+500), light=abs(q);
        const v=q*breadth(u);
        const xw=.029-.013*u, yw=.13*breadth(u);
        const scale=(t,off)=>at(u+xw*(cos(t*2.8-1.4)+off),v+yw*sin(t*2.8-1.4));
        const pts=strip(7,t=>scale(t,0));
        path(pts,r<.54?fire:gold,(.09+.46*light)*r);
        path(pts,base,.62,1.2);
        path(strip(6,t=>scale(.09+t*.74,-.11)),silk,(.11+light*.44)*r+.08,1.33);
        if(r>.85)spot(scale(.43,-.28),3.2,gold,.9,.71);
        if(r>.965)spot(scale(.42,-.31),2.6,silk,.85,.63);
      }
    }
    c.restore();
    path(rim,base,.75,1.85,true);
    // A wash, then spots of foil. Indexed by body position to avoid boiling.
    for(let i=0;i<400*detail;i++){
      const u=.04+random(i+1055)*.84;
      const v=(2*random(i+1455)-1)*breadth(u)*.95;
      const metal=random(i+1855);
      spot(at(u,v),.62+1.58*metal,metal<.44?base:metal>.92?silk:gold,.77,.76,angle(u));
    }
    for(const side of [-1,1]){
      // Delicate gill plates over the first row.
      const gill=t=>at(.118+.124*sin(t*PI*.77),side*(.025+.144*t));
      path(strip(20,gill),edge,.39);
      path(strip(20,gill),deep,.82,2.5);
      path(strip(12,t=>{const [a,b]=gill(.23+t*.77);return [a+4,b]}),gold,.87,3.5);
      for(let i=0;i<11;i++){
        path(strip(10,t=>at(.115+.09*t,side*(.06+i*.004+.036*t*t))),gold,.34,1);
      }
      const eye=at(.094,side*breadth(.094)*.874);
      path(strip(25,t=>at(.053+.086*t,side*(.088+.046*t-.012*sin(PI*t)))),gold,.72,6);
      spot(eye,24,base,1,.94);
      spot(eye,20,gold,1,.93);
      spot(eye,15.4,"#140f10");
      spot([eye[0]-1,eye[1]-7],4,silk);
      spot(at(.033,side*.05),4.5,base,.84,.58);
      path(strip(17,t=>at(-.004+.016*t*t,side*.056*t)),base,.82,3.5);
    }
    fin((t,q)=>at(.31+t*(.27+q*.21),.038*q*sin(t*PI)+.029*stroke*t*sin(time-t*1.2)),
        Math.round(8+detail*8),.74);
    const dx=joint[0]*length/1000,dy=joint[1]*length/1000;
    return {nose:[x,y],joint:[x-cos(heading)*dx+sin(heading)*dy,y-sin(heading)*dx-cos(heading)*dy],
      heading:heading+angle(0)};
  });
})();

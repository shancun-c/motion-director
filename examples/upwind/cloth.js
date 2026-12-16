/* A fresh 3D mesh at each timestamp. Rows follow the moving wind, then a short
   distance solve couples adjacent yarns while the two corners stay attached. */
(() => {
  "use strict";
  const {sin,cos,sqrt,PI}=Math;
  const {TAU}=MD;
  const across=160,down=94,stride=8,step=(across+1)*stride;
  const vertices=new Float32Array(step*(down+1));
  function grid(nx,ny){
    const out=new Uint16Array(nx*ny*6);
    let n=0;
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const a=j*(nx+1)+i,b=a+nx+1;
      out[n++]=a;out[n++]=b;out[n++]=a+1;
      out[n++]=b;out[n++]=b+1;out[n++]=a+1;
    }
    return out;
  }
  const indices=grid(across,down);
  function distance(a,b,len,mobile){
    const d=vertices;
    const x=d[b]-d[a], y=d[b+1]-d[a+1], z=d[b+2]-d[a+2];
    const delta=(1-len/sqrt(x*x+y*y+z*z+.00000000001))*(mobile?.5:1);
    if(mobile){d[a]+=x*delta;d[a+1]+=y*delta;d[a+2]+=z*delta;}
    d[b]-=x*delta;d[b+1]-=y*delta;d[b+2]-=z*delta;
  }
  function cloth(time,wind) {
    const d=vertices;
    const dx=3.4/across,dy=2/down;
    const gust=.76+.2*sin(time*2.62)+.04*sin(time*6.53);
    const drift=TAU*(time*.655+.021*cos(time*2.52));
    for(let j=0;j<=down;j++){
      const v=j/down,h=1-2*v,a=j*step;
      let x=0,y=h,z=.012*h;
      for(let i=0;i<=across;i++){
        const u=i/across,n=a+i*stride;
        // Slower swells at the hoist and higher frequency flutter along the trailing edge.
        const wave=u*9.5-drift-.478*v+.152*sin(drift*.67-u*4+v*5.7);
        const flutter=u*21.5-drift*2.12+.224*sin(8*v+2.1*u)+.46*v;
        const curl=wind*(.42+.22*u+.143*gust)*sin(wave)
          +wind*(.044+.247*u*u)*sin(flutter)+.053*u*sin(44*u-4.47*drift+1.86*v);
        const angle=curl+.05-.059*h*gust+.18*sin(1.51*time+.24*h);
        const tilt=(.014-.129*(1-gust))-.142*(1-wind)
          +wind*(.103*sin(wave*.66+.2*h)+.037*sin(flutter+.2*v)+.028*cos(u*38-4*drift));
        if(i){
          x+=dx*cos(tilt)*cos(angle);y+=dx*sin(tilt);z+=dx*cos(tilt)*sin(angle);
        }
        const gather=.018*sin(6*h+4*u+time*.9)+.021*cos(h*11-6*u+.66*drift);
        const thread=.0085*sin(u*17+v*42-drift)*cos(7*v+.3*drift);
        d[n]=x;d[n+1]=y+.011*sin(v*PI)*sin(1.4*time+3*u);
        d[n+2]=z+sin(u*PI*.5)*(gather+thread);
        d[n+3]=u;d[n+4]=v;
      }
    }
    // Integrate the transverse arc length from the centreline before relaxing the grid.
    for(let i=1;i<=across;i++)for(const dir of [1,-1]){
      let n=down/2*step+i*stride;
      for(let j=0;j<down/2;j++){
        const m=n+dir*step;
        const x=d[m]-d[n],z=d[m+2]-d[n+2];
        d[m+1]=d[n+1]-dir*sqrt(Math.max(dy*dy*.42,dy*dy-x*x-z*z));
        n=m;
      }
    }
    for(let pass=0;pass<4;pass++){
      for(let j=0;j<=down;j++){
        const row=(pass&1?down-j:j)*step;
        for(let i=1;i<=across;i++){
          const p=row+(pass&2?across+1-i:i)*stride;
          distance(p-stride,p,dx,p%step!==stride);
          if(j)distance(p+(pass&1?step:-step),p,dy,true);
        }
      }
    }
    for(let j=0;j<=down;j++)for(let i=0;i<=across;i++){
      const n=j*step+i*stride;
      const a=i?n-stride:n,b=i===across?n:n+stride;
      const l=j?n-step:n,r=j===down?n:n+step;
      const x=d[b]-d[a],y=d[b+1]-d[a+1],z=d[b+2]-d[a+2];
      const X=d[r]-d[l],Y=d[r+1]-d[l+1],Z=d[r+2]-d[l+2];
      const nx=Y*z-Z*y,ny=Z*x-X*z,nz=X*y-Y*x;
      const scale=1/sqrt(nx*nx+ny*ny+nz*nz);
      d[n+5]=nx*scale;d[n+6]=ny*scale;d[n+7]=nz*scale;
    }
    return {vertices,indices};
  }

  // Surfaces of revolution for brushed aluminium, braided halyard and eyelets.
  function tube(section,sides=40){
    const data=[];
    for(let j=0;j<section.length;j++){
      const [r,y]=section[j],lo=section[Math.max(0,j-1)],hi=section[Math.min(section.length-1,j+1)];
      const dy=hi[1]-lo[1],dr=hi[0]-lo[0],mag=Math.hypot(dy,dr);
      for(let i=0;i<=sides;i++){
        const a=i/sides*TAU;
        data.push(r*sin(a),y,r*cos(a),i/sides,y,dy/mag*sin(a),-dr/mag,dy/mag*cos(a));
      }
    }
    return {vertices:new Float32Array(data),indices:grid(sides,section.length-1)};
  }
  const mast=tube([[.043,-60],[.043,1.131],[.055,1.133],[.056,1.136],[.056,1.153],
    [.055,1.157],[.048,1.166],[.035,1.174],[.014,1.18],[0,1.18]]);
  const rope=tube([[.008,-60],[.008,1.144]],20);
  const ferrule=tube([[.013,1.114],[.018,1.118],[.018,1.142],[.015,1.146],[0,1.146]]);
  const collar=tube([[.052,1.117],[.078,1.12],[.079,1.132],[.051,1.14]]);
  const eyelet=tube([[.011,0],[.011,.004],[.013,.005],[.019,.006],[.022,.004],[.023,0],[.011,0]],32);
  // An oval shackle threads the eyelet at x=0 and the halyard at x=-.062 m.
  function shackle(){
    const data=[];
    for(let i=0;i<=48;i++){
      const a=i/48*TAU;
      for(let j=0;j<=12;j++){
        const b=j/12*TAU;
        const nx=cos(a)*cos(b),ny=sin(b),nz=sin(a)*cos(b);
        data.push(-.039+.039*cos(a)+.004*nx,.004*ny,.034*sin(a)+.004*nz,
          j/12,i*.2,nx,ny,nz);
      }
    }
    return {vertices:new Float32Array(data),indices:grid(12,48)};
  }
  globalThis.loft={grid,cloth,mast,rope,ferrule,collar,eyelet,shackle:shackle()};
})();

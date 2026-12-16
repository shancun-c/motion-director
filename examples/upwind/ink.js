/* Graphics are printed at rest, before bending the cloth. */
(() => {
  "use strict";
  const navy="#101e3b", orange="#ff4515", paper="#fff9e7";
  function stripe(c,path,ink) {
    c.fillStyle=ink;c.beginPath();
    for(const [x,y] of path)c.lineTo(x,y);
    c.closePath();c.fill();
  }
  // The same 200 × 120 mark is printed in three sizes. Its cut edges register
  // with the mast, jib and waterline of the side view at the next cut.
  function glide(c,x,y,w,ink) {
    c.save();c.translate(x,y-.035*w);c.scale(w/200,w/200);
    stripe(c,[[0,98],[63,46],[126,0],[96,90],[47,86],[70,69]],ink);
    stripe(c,[[107,92],[136,0],[145,0],[200,92]],ink);
    stripe(c,[[8,100],[195,100],[181,120],[12,120]],ink);
    c.restore();
  }
  function set(c,font,weight,size,spacing,color,text,x,y){
    c.fillStyle=color;c.font=weight+" "+size+"px "+font;c.letterSpacing=(spacing*size)+"px";
    c.fillText(text,x,y);
  }
  function textile(s,variant){
    const plate=document.createElement("canvas");
    plate.width=3400;plate.height=2000;
    const c=plate.getContext("2d"),{sans,display,mono}=s.theme;
    c.scale(2,2);
    c.fillStyle=[paper,orange,navy][variant];c.fillRect(0,0,1700,1000);
    if(variant===0){
      stripe(c,[[1420,-50],[1740,-50],[1740,1020],[1040,1020]],orange);
      glide(c,188,126,188,navy);
      set(c,sans,900,79,-.04,navy,"UPWIND",407,213);
      set(c,display,400,456,.048,navy,"逐风",149,706);
      set(c,mono,400,44,.077,navy,"SAIL WEEK",191,860);
      stripe(c,[[595,838],[859,838],[849,851],[585,851]],navy);
      stripe(c,[[1286,1120],[1709,-80],[1830,-80],[1407,1120]],paper);
      stripe(c,[[1471,1120],[1894,-80],[2000,-80],[1577,1120]],navy);
    }else if(variant===1){
      glide(c,149,149,396,paper);
      set(c,sans,900,900,-.089,paper,"27",556,884);
      stripe(c,[[133,880],[263,485],[334,485],[204,880]],navy);
      stripe(c,[[250,880],[380,485],[450,485],[321,880]],navy);
    }else{
      stripe(c,[[590,-100],[971,-100],[465,1160],[84,1160]],orange);
      glide(c,721,345,646,paper);
    }
    return plate;
  }
  globalThis.printKit={stripe,glide,textile,orange,paper,navy};
})();

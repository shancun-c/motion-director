/* Runs only in the probe browser. Compare named strokes with the same painting sans ink. */
module.exports = function installInkProbe() {
  const {stage,paint} = motion;
  const reads = stage.plan.qc?.reads ?? [];
  if (!reads.length || !paint || !stage.paintText) {
    window.measureInk = audit => audit;
    return;
  }
  const {width,height} = stage.canvas;
  const canvas = () => Object.assign(document.createElement("canvas"), {width,height});
  const paper = new MD.Stage(canvas(),stage.plan,stage.peaks);
  const glyphs = canvas().getContext("2d",{willReadFrequently:true});
  const srgb = Array.from({length:256},(_,i)=>{
    const x=i/255;
    return x<=.04045 ? x/12.92 : ((x+.055)/1.055)**2.4;
  });
  const light = (data,i) => .05 + .2126*srgb[data[i]] + .7152*srgb[data[i+1]] + .0722*srgb[data[i+2]];
  const type = ["font","textAlign","textBaseline","direction","letterSpacing","wordSpacing",
                "fontKerning","fontStretch","fontVariantCaps","textRendering"];
  let hidden;
  const unsupported = new Set();
  paper.paintText = function(text,x,y,opts) {
    if (!hidden.has(opts.id)) return MD.Stage.prototype.paintText.call(this,text,x,y,opts);
    // A shutter pass can contain several differently transformed copies of a glyph.
    if (this.shutterPass || this.canvas!==paper.canvas) {
      unsupported.add(opts.id);
      return;
    }
    // Measure the full glyph, without any clipping imposed by the scene.
    glyphs.save();
    glyphs.setTransform(this.c.getTransform());
    for (const field of type) if (field in this.c) glyphs[field] = this.c[field];
    glyphs.fillText(text,x,y);
    glyphs.restore();
  };

  // Keep compact, spatially distributed samples for the optional encoded-picture check.
  // Compare each core pixel to a real neighbour resembling the paper behind that stroke.
  const luma = (d,i) => (54*d[i]+183*d[i+1]+19*d[i+2]+128) >> 8;
  const directions = [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
  function pairs(x,y,w,h,mask,actual,plain) {
    let step = Math.max(4,Math.ceil(Math.sqrt(w*h/160)));
    while (Math.ceil(w/step)*Math.ceil(h/step)>192) step++;
    const data=[];
    for (let top=0; top<h; top+=step) {
      for (let left=0; left<w; left+=step) {
        const right=Math.min(w,left+step), bottom=Math.min(h,top+step);
        let best=-Infinity, u, v, ink, backdrop;
        for (let j=top;j<bottom;j++) {
          for (let i=left;i<right;i++) {
            const k=4*(j*w+i);
            if (mask[k+3]<224) continue;
            const a=luma(actual,k), b=luma(plain,k);
            if (Math.abs(a-b)<64) continue;
            // Prefer the interior of a stroke near the centre of this cell.
            const support=(i?mask[k-1]:0)+(i+1<w?mask[k+7]:0)+
              (j?mask[k-4*w+3]:0)+(j+1<h?mask[k+4*w+3]:0);
            const score=mask[k+3]+support/8-
              24*((i-(left+right-1)/2)**2+(j-(top+bottom-1)/2)**2)/(step*step);
            if (score>best) {best=score; u=i; v=j; ink=a; backdrop=b;}
          }
        }
        if (best===-Infinity) continue;
        search: for (let r=2;r<=32;r++) {
          for (const [sx,sy] of directions) {
            const dx=sx*r, dy=sy*r, i=u+dx, j=v+dy;
            if (i<0 || i>=w || j<0 || j>=h) continue;
            const k=4*(j*w+i);
            if (mask[k+3]>16) continue;
            const bg=luma(actual,k);
            if (Math.abs(bg-backdrop)>24 || Math.abs(ink-bg)<64) continue;
            const a=x+u, b=y+v;
            data.push(a&255,a>>8,b&255,b>>8,dx&255,dy&255,ink,bg);
            break search;
          }
        }
      }
    }
    return btoa(String.fromCharCode(...data));
  }

  function measure(box,capture) {
    const ink = {pixels:0, faint:0, weak:0};
    if (capture) ink.pairs="";
    if (unsupported.has(box.id)) return ink;
    const x=Math.max(0,Math.floor(box.x)), y=Math.max(0,Math.floor(box.y));
    const w=Math.min(width,Math.ceil(box.x+box.w))-x;
    const h=Math.min(height,Math.ceil(box.y+box.h))-y;
    if (!(w>0 && h>0)) return ink;
    const mask=glyphs.getImageData(x,y,w,h).data;
    const actual=stage.c.getImageData(x,y,w,h).data;
    const plain=paper.c.getImageData(x,y,w,h).data;
    if (capture) ink.pairs=pairs(x,y,w,h,mask,actual,plain);
    for (let i=0;i<mask.length;i+=4) {
      if(mask[i+3]<200) continue;
      ink.pixels++;
      const a=light(actual,i), b=light(plain,i);
      const contrast = Math.max(a,b)/Math.min(a,b);
      if (contrast<1.2) ink.faint++;
      if (contrast<3) ink.weak++;
    }
    return ink;
  }

  const overlaps = (a,b) => a.x < b.x+b.w+1 && b.x < a.x+a.w+1 &&
                            a.y < b.y+b.h+1 && b.y < a.y+a.h+1;
  window.measureInk = (audit,capture=false) => {
    const active = new Set(reads.filter(r=>r.start<=audit.frame && audit.frame<r.end).map(r=>r.id));
    if (!active.size) return audit;
    const batches=[];
    for(const box of audit.boxes) {
      if (!active.has(box.id)) continue;
      // Repaint overlapping labels separately so a covering label still occludes the one below.
      const batch=batches.find(set=>!set.some(other=>overlaps(box,other)));
      if (batch) batch.push(box);
      else batches.push([box]);
    }
    for(const batch of batches) {
      hidden=new Set(batch.map(b=>b.id));
      unsupported.clear();
      glyphs.clearRect(0,0,width,height);
      paper.assets = stage.assets;
      paper.draw(audit.frame,paint);
      for (const box of batch) box.ink = measure(box,capture);
    }
    return audit;
  };
};

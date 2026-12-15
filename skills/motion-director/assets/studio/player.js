/* Same drawing path in the standalone monitor and in each HyperFrames worker. */
(() => {
  "use strict";
  const stage = new MD.Stage(document.querySelector("#frame"), MD_PLAN, globalThis.MD_PEAKS);
  const select = globalThis.MD_MEDIA ? createMedia(stage, MD_MEDIA) : null;
  const paint = globalThis.MD_CAPTIONS ? s => {
    s.scope(()=>globalThis.drawFrame(s));
    drawCaptions(s, MD_CAPTIONS);
  } : globalThis.drawFrame;
  let tail = Promise.resolve(), target;
  const seek = frame => {
    if (!select) return stage.draw(frame,paint);
    if (frame===target) return tail;
    target = frame;
    tail = tail.then(async () => {
      await select(frame);
      return stage.draw(frame,paint);
    });
    return tail;
  };
  const playAt = seconds => seek(MD.clamp(Math.round(seconds*stage.fps),0,stage.frames-1));
  const ready = Promise.resolve(seek(0));
  window.motion = {stage,seek,playAt,ready,paint,idle:()=>tail};
  if (select) {
    const hf = (window.__hf ||= {});
    (hf.buildReady ||= {})["motion-media"] = ready;
    window.addEventListener("hf-seek", ({detail}) => detail.waitUntil(playAt(detail.time)));
  }
})();

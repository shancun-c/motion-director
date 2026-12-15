/* Wall-clock playback is confined to preview.html. The renderer seeks directly. */
(() => {
  "use strict";
  const {stage,seek,ready} = window.motion;
  const toggle = document.querySelector("button"), range = document.querySelector("input");
  const output = document.querySelector("output"), score = document.querySelector("audio");
  const count = stage.frames;
  let playing=false, start=0, request=0, desired=0, drawing=false, session=0;
  range.max = count-1;
  function stop() {
    session++;
    cancelAnimationFrame(request);
    playing=false;
    score?.pause();
    toggle.textContent="Play";
  }
  function fail(error) {
    stop();
    output.value=error.message;
    console.error(error);
  }
  async function show(frame) {
    desired=frame;
    range.value=frame;
    if (drawing) return;
    drawing=true;
    try {
      // While an image is decoding, coalesce rapid slider events into the newest ask.
      await ready;
      while (stage.frame!==desired) await seek(desired);
      output.value=stage.shot.id + "   " + (stage.frame/stage.fps).toFixed(2) +
        " s   ·   " + stage.frame + " / " + (count-1);
    } catch (error) { fail(error); }
    finally { drawing=false; }
  }
  function tick() {
    const elapsed = score ? score.currentTime : (performance.now()-start)*.001;
    const frame = Math.floor(stage.fps*elapsed);
    show(score?.ended ? count-1 : MD.clamp(frame,0,count-1));
    // Chrome can report currentTime === duration before the final audio event.
    if (score ? score.ended : frame >= count) return stop();
    request=requestAnimationFrame(tick);
  }
  async function play() {
    if (playing) return stop();
    const id=++session;
    playing=true;
    toggle.textContent="Pause";
    if (desired === count-1) show(0);
    start=performance.now()-1000*desired/stage.fps;
    if (score) {
      const seconds=desired/stage.fps;
      if (score.currentTime !== seconds) score.currentTime=seconds;
      try { await score.play(); }
      catch (error) {
        if (id===session) fail(error);
        return;
      }
    }
    if (id===session) tick();
  }
  score?.addEventListener("ended",() => {
    if (playing && score.ended) {
      show(count-1);
      stop();
    }
  });
  score?.addEventListener("error",() => fail(Error("Cannot play score.wav")));
  toggle.onclick=play;
  range.oninput=() => { stop(); show(Number(range.value)); };
  document.addEventListener("keydown", e => {
    if (e.key === " " && e.target !== toggle) {
      e.preventDefault();
      play();
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      stop();
      show(MD.clamp(desired + (e.key === "ArrowRight" ? 1 : -1),0,count-1));
    }
  });
  function jump(){
    const value=new URLSearchParams(location.hash.slice(1)).get("frame");
    const n=Number(value);
    stop();
    show(Number.isInteger(n)?MD.clamp(n,0,count-1):0);
  }
  window.addEventListener("hashchange",jump);
  jump();
})();

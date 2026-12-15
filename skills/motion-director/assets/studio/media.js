/* Resolve one decoded picture per active track. Only loaded by projects with assets. */
(() => {
  "use strict";
  const waiting = new Map();
  globalThis.MD_FRAME = (id, index, data) => {
    const request = waiting.get(id+"/"+index);
    if (!request) throw Error("Unexpected media frame for " + id);
    request(data);
  };
  const fetchFrame = (id, index) => new Promise((resolve,reject) => {
    const key = id+"/"+index, script = document.createElement("script");
    const complete = () => {
      script.remove();
      waiting.delete(key);
    };
    const fail = () => {
      complete();
      reject(Error("Unable to load media/" + key + ".js"));
    };
    waiting.set(key, data => {
      complete();
      const image = new Image();
      image.src = data;
      image.decode().then(() => resolve(image), reject);
    });
    script.src = "media/"+key+".js";
    script.onerror = fail;
    script.onload = () => { if (waiting.has(key)) fail(); };
    document.head.append(script);
  });

  globalThis.createMedia = (stage, {assets}) => {
    const readers = assets.map(({id,kind,start,frames}) => {
      const cache = new Map();
      return async frame => {
        if (frame<start || frame>=start+frames) return [id,null];
        const i = kind==="image" ? 0 : frame-start;
        const image = cache.get(i) || await fetchFrame(id,i);
        cache.delete(i);
        cache.set(i,image);
        if (cache.size>3) cache.delete(cache.keys().next().value);
        return [id,image];
      };
    });
    return async frame => {
      const loaded = await Promise.all(readers.map(read => read(frame)));
      stage.assets = new Map(loaded);
    };
  };
})();

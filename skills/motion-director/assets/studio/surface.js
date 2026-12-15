/* Optional, lazy WebGL 2 pass. No GL context is created for pure Canvas scenes. */
(() => {
  "use strict";
  const passes = new WeakMap();
  const vertex = "#version 300 es\n" +
    "void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }";

  function create(target, body) {
    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;
    const gl = canvas.getContext("webgl2", {
      depth:false, antialias:false, premultipliedAlpha:false, preserveDrawingBuffer:true,
    });
    if (!gl) throw Error("Enable WebGL 2 for this scene, or choose a Canvas-only design");
    const program = gl.createProgram();
    const attach = (target, source) => {
      const shader = gl.createShader(target);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    };
    attach(gl.VERTEX_SHADER, vertex);
    attach(gl.FRAGMENT_SHADER, "#version 300 es\nprecision highp float;\n"+
      "uniform vec2 resolution;\nout vec4 result;\n" + body);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const locations = new Map(), textures = [];
    function loc(key) {
      if (!locations.has(key)) locations.set(key,gl.getUniformLocation(program,key));
      if (locations.get(key) === null) throw Error("Unused or unknown shader input: " + key);
      return locations.get(key);
    }
    function resize() {
      gl.viewport(0,0,canvas.width,canvas.height);
      // A flat material may not use the built-in resolution uniform.
      gl.uniform2f(gl.getUniformLocation(program,"resolution"),canvas.width,canvas.height);
    }
    resize();
    return (stage, values, maps) => {
      if (gl.isContextLost()) throw Error("WebGL context lost. Reduce concurrent workers.");
      if (target.width!==canvas.width || target.height!==canvas.height) {
        canvas.width=target.width;
        canvas.height=target.height;
        resize();
      }
      for (const [key,value] of Object.entries(values)) {
        if (Number.isFinite(value)) gl.uniform1f(loc(key),value);
        else if (Array.isArray(value) && value.length >= 2 && value.length <= 4 && value.every(Number.isFinite))
          gl["uniform"+value.length+"fv"](loc(key),value);
        else throw Error("Expected a number or a 2–4 component vector: " + key);
      }
      Object.entries(maps).forEach(([key,image],i) => {
        gl.activeTexture(gl.TEXTURE0+i);
        textures[i] ??= gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,textures[i]);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.uniform1i(loc(key),i);
      });
      gl.drawArrays(gl.TRIANGLES,0,3);
      if (gl.getError() !== gl.NO_ERROR) throw Error("WebGL draw failed");
      stage.c.drawImage(canvas,0,0,stage.w,stage.h);
    };
  }

  MD.register("surface", (stage, options) => {
    const {fragment, uniforms={}, maps={}} = options;
    // Time remapping and exposure create short-lived stages around the same target.
    const target=stage.canvas;
    if (!passes.has(target)) passes.set(target,new Map());
    const slots = passes.get(target);
    if (!slots.has(fragment)) slots.set(fragment,create(target,fragment));
    slots.get(fragment)(stage,uniforms,maps);
  });
})();

// Objects rendered from 17 angles, five degrees apart. The page slides each frame along its measured motion, so they turn without steps or ghosts.
import { program, ease, calm, pointer } from "./plate.js";
const FRAMES = 17,
  MIDDLE = 8;
let shared;

/** One small WebGL canvas draws every object, since browsers only allow a few at once. */
function stage(width, height) {
  if (shared !== undefined) return shared;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return (shared = null);
  const set = program(
    gl,
    `#version 300 es
precision highp float;in vec2 p;out vec4 o;uniform sampler2D uA,uB,uF;uniform float uK,uRow;
void main(){
  vec2 cell=vec2(p.x,(uRow+clamp(p.y,.006,.994))/16.);vec2 move=(texture(uF,cell).rg*255.-128.)*.45/vec2(640.,800.);
  vec3 a=texture(uA,p-move*uK).rgb,b=texture(uB,p+move*(1.-uK)).rgb;o=vec4(mix(a,b,smoothstep(.2,.8,uK)),1.);}`,
  );
  gl.viewport(0, 0, width, height);
  const current = gl.getParameter(gl.CURRENT_PROGRAM);
  ["uA", "uB", "uF"].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(current, n), i));
  canvas.addEventListener("webglcontextlost", () => {
    shared = null;
  });
  return (shared = { canvas, gl, set });
}

function store(gl, source, old) {
  const t = old ?? gl.createTexture();
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  return t;
}

export async function turn(el) {
  const name = el.dataset.turn;
  const load = async (part) => {
    const m = new Image();
    m.src = `img/turn/${name}-${part}.webp`;
    await m.decode();
    return m;
  };
  const [flow, ...frames] = await Promise.all([
    load("flow"),
    ...Array.from({ length: FRAMES }, (_, i) => load(String(i).padStart(2, "0"))),
  ]);
  const canvas = document.createElement("canvas"),
    c = canvas.getContext("2d");
  canvas.width = frames[0].naturalWidth;
  canvas.height = frames[0].naturalHeight;
  const s = stage(canvas.width, canvas.height),
    motion = s && store(s.gl, flow),
    slots = [{}, {}];
  const at = pointer(el),
    phase = +name.at(-1) * 1.3 + (name[0] === "a" ? 2 : 0),
    end = FRAMES - 1;
  let f = MIDDLE,
    shown = -1,
    drag = 0,
    held = null,
    inside = false,
    seen = false,
    raf = 0,
    last = 0;

  function paint() {
    if (Math.abs(f - shown) < 0.004) return;
    shown = f;
    const i = Math.min(end - 1, Math.floor(f)),
      k = f - i;
    if (!s || !shared) {
      c.drawImage(frames[Math.round(f)], 0, 0);
      return;
    }
    const { gl, set } = s;
    // Frame i sits in slot i % 2, so moving on by one frame loads only one picture.
    for (const n of [i, i + 1]) {
      const slot = slots[n % 2];
      if (slot.n !== n) {
        slot.t = store(gl, frames[n], slot.t);
        slot.n = n;
      }
    }
    [slots[i % 2].t, slots[(i + 1) % 2].t, motion].forEach((t, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    });
    set("uK", k);
    set("uRow", i);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    c.drawImage(s.canvas, 0, 0);
  }
  function draw(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (held === null) drag = ease(drag, 0, dt, inside ? 0.3 : 0.9);
    const sway = calm.matches ? 0 : Math.sin((now / 1000) * 0.42 + phase) * 5.2 * (inside || held !== null ? 0.25 : 1);
    f = ease(f, Math.max(0, Math.min(end, MIDDLE + sway + drag)), dt, 7);
    paint();
    if (seen && (!calm.matches || held !== null || Math.abs(f - MIDDLE - drag) > 0.03 || Math.abs(drag) > 0.03))
      raf = requestAnimationFrame(draw);
  }
  const wake = () => {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(draw);
    }
  };
  el.addEventListener("pointerdown", (e) => {
    held = e.clientX;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (held !== null) {
      drag = Math.max(-MIDDLE, Math.min(MIDDLE, drag + ((e.clientX - held) / el.clientWidth) * 18));
      held = e.clientX;
    }
    wake();
  });
  for (const n of ["pointerup", "pointercancel"])
    el.addEventListener(n, () => {
      held = null;
    });
  el.addEventListener("pointerenter", () => {
    inside = true;
  });
  el.addEventListener("pointerleave", () => {
    inside = false;
  });
  paint();
  el.append(canvas);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (seen) wake();
  }).observe(el);
  return {
    show: (k) => {
      f = k;
      shown = -1;
      paint();
      return canvas;
    },
  };
}

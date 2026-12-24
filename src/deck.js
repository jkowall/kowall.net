// The rebreather on the deck: a real-time model lit by the same sky as the rendered picture behind it, and the waterline that uncovers it.
import * as T from "three";
import { buildUnit, partIds } from "./rig.js";
import { program, texture, cover, run, pointer, ease, calm, common } from "./plate.js";

// Where each piece goes when the unit comes apart, in meters from the middle of the bag. Listed parts stay together.
const away = [
  [
    ["loopHoses", "dsv", "hud"],
    [0, 0.37, 0.02],
  ],
  [["controller"], [-0.36, 0.2, 0.06]],
  [["gasLines"], [0.35, 0.17, 0]],
  [["lid"], [-0.36, -0.13, 0.08]],
  [["scrubber"], [-0.17, -0.27, 0.1]],
  [
    ["head", "solenoid", "electronics", "cells"],
    [0.14, -0.27, 0.1],
  ],
  [["regulator"], [-0.4, -0.37, 0.06]],
  [["oxygen"], [0, -0.47, 0.06]],
];
const tags = [
  ["loopHoses", "Breathing loop", "Each breath travels round it, never out.", [0.17, 0.06]],
  ["controller", "Controller", "Shows the oxygen in the loop.", [-0.4, 0.05]],
  ["bag", "Counterlungs", "Soft bags inside hold each breath.", [0.2, -0.05]],
  ["scrubber", "Scrubber", "Absorbs carbon dioxide.", [-0.52, 0.03]],
  ["head", "Oxygen cells", "Measure the oxygen I'm breathing.", [0.15, 0.03]],
  ["oxygen", "Oxygen", "Replaces what my body used.", [0.18, 0.02]],
];

/** Fine noise for cloth and rubber, so the light has something to catch. */
function grain(size, make) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const v = make(x, y);
      data.set([v, v, v, 255], (y * size + x) * 4);
    }
  const t = new T.DataTexture(data, size, size);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** The rendered scene's own sky, stored as an ordinary picture on a log scale so bright spots survive. */
async function skylight(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const c = document.createElement("canvas"),
    w = (c.width = image.naturalWidth),
    h = (c.height = image.naturalHeight),
    x = c.getContext("2d", { willReadFrequently: true });
  x.translate(0, h);
  x.scale(1, -1);
  x.drawImage(image, 0, 0);
  const from = x.getImageData(0, 0, w, h).data,
    to = new Float32Array(from.length),
    top = Math.log2(1 + 256 * 16);
  for (let i = 0; i < from.length; i++) to[i] = i % 4 === 3 ? 1 : (2 ** ((from[i] / 255) * top) - 1) / 16;
  const t = new T.DataTexture(to, w, h, T.RGBAFormat, T.FloatType);
  t.needsUpdate = true;
  return t;
}

export async function deck(section) {
  const canvas = section.querySelector(".unit"),
    plate = section.querySelector(".plate"),
    still = section.querySelector(".still"),
    layer = section.querySelector(".tags");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera((2 * Math.atan(((36 / 46 / 2) * 9) / 16) * 180) / Math.PI, 16 / 9, 0.05, 30);
  camera.position.set(-0.1, 0.56, 1.42);
  camera.lookAt(0.06, 0.33, -0.55);

  const sky = await skylight("img/deck-sky.webp");
  sky.mapping = T.EquirectangularReflectionMapping;
  scene.environment = new T.PMREMGenerator(renderer).fromEquirectangular(sky).texture;
  scene.environmentIntensity = 1.1;
  sky.dispose();
  const sun = new T.DirectionalLight(0xffa860, 6),
    at = new T.Vector3(0.34, 0.3, -0.55);
  sun.position.copy(at).add(new T.Vector3(2.6, 0.42, -0.8));
  sun.target.position.copy(at);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.002;
  Object.assign(sun.shadow.camera, { left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.5, far: 6 });
  const fill = new T.DirectionalLight(0xbfdcff, 0.35);
  fill.position.set(-1.6, 1.8, 2);
  const floor = new T.Mesh(
    new T.PlaneGeometry(8, 8).rotateX(-Math.PI / 2),
    new T.ShadowMaterial({ color: 0x0a0403, opacity: 0.42 }),
  );
  floor.receiveShadow = true;
  scene.add(sun, sun.target, fill, floor);

  // A soft dark patch where the unit meets the deck.
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d"),
    g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "#000c");
  g.addColorStop(0.5, "#0006");
  g.addColorStop(1, "#0000");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const contact = new T.Mesh(
    new T.PlaneGeometry(0.52, 0.24).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }),
  );
  contact.position.set(0.34, 0.002, -0.55);
  scene.add(contact);

  // The model, with cloth weave and rubber grain added to its plain materials.
  const weave = grain(
      64,
      (u, v) => 128 + 90 * Math.sin((u / 64) * Math.PI * 16) * Math.sin((v / 64) * Math.PI * 16) + Math.random() * 24,
    ),
    fine = grain(128, () => 90 + Math.random() * 110);
  weave.repeat.set(46, 46);
  fine.repeat.set(5, 5);
  const unit = buildUnit("gen2", "cartridge"),
    body = new T.Group(),
    done = new Map();
  for (const id of partIds) {
    unit[id].traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      const dull = (m) => {
        if (done.has(m)) return done.get(m);
        let to = m;
        if (m.metalness < 0.5 && (!m.map || id === "bag")) {
          // Near-black cloth and rubber that hardly mirror the sky, as in the rendered scene behind them.
          const cloth = m.roughness >= 0.6;
          to = new T.MeshPhysicalMaterial({
            color: m.color.clone().multiplyScalar(0.42),
            vertexColors: m.vertexColors,
            map: m.map,
            normalMap: m.normalMap,
            roughness: m.roughness,
            metalness: m.metalness,
            side: m.side,
            transparent: m.transparent,
            opacity: m.opacity,
            specularIntensity: cloth ? 0.22 : 0.6,
          });
          if (o.geometry.attributes.uv) {
            to.bumpMap = cloth ? weave : fine;
            to.bumpScale = cloth ? 0.6 : 0.25;
          }
        }
        done.set(m, to);
        return to;
      };
      o.material = Array.isArray(o.material) ? o.material.map(dull) : dull(o.material);
    });
    body.add(unit[id]);
  }
  unit.power.visible = false;
  const box = new T.Box3(),
    v = new T.Vector3(),
    start = {},
    shift = {};
  const spin = new T.Group(),
    tilt = new T.Group();
  tilt.add(body);
  spin.add(tilt);
  scene.add(spin);
  tilt.rotation.x = (-9 * Math.PI) / 180;
  spin.rotation.y = (24 * Math.PI) / 180;
  spin.updateWorldMatrix(true, true);
  box.setFromObject(body);
  const mid = box.getCenter(new T.Vector3());
  // Keep the turning axis through the middle of the unit.
  body.position.copy(tilt.worldToLocal(mid.clone())).negate();
  spin.updateWorldMatrix(true, true);
  box.setFromObject(body);
  const stand = -box.min.y - 0.052;
  spin.position.set(0.34, stand, -0.55);
  for (const id of partIds) start[id] = unit[id].position.clone();
  const home = new T.Vector3();
  box.setFromObject(unit.bag).getCenter(home);
  body.updateWorldMatrix(true, true);
  const local = (o, out) => body.worldToLocal(box.setFromObject(o).getCenter(out));
  spin.updateWorldMatrix(true, true);
  const center = local(unit.bag, new T.Vector3());
  for (const [ids, to] of away) {
    const by = new T.Vector3(...to).add(center).sub(local(unit[ids[0]], v));
    for (const id of ids) shift[id] = by.clone();
  }

  const labels = tags.map(([id, name, text, [dx, dy]]) => {
    const el = document.createElement("div");
    el.innerHTML = `<b>${name}</b><span>${text}</span>`;
    layer.append(el);
    const o = new T.Object3D();
    o.position
      .copy(local(unit[id], new T.Vector3()))
      .add(shift[id] ?? v.set(0, 0, 0))
      .add(new T.Vector3(dx, dy, 0.05));
    body.add(o);
    return { el, o };
  });

  const button = section.querySelector("[data-apart]");
  let goal = 0,
    open = 0,
    turn = 0,
    speed = 0,
    held = null,
    look = 0;
  button.addEventListener("click", () => {
    goal = 1 - goal;
    button.textContent = goal ? "Put it back together" : "Take it apart";
    button.setAttribute("aria-pressed", !!goal);
    if (calm.matches) open = goal;
    loop.wake();
    if (calm.matches) loop.frame(0);
  });
  canvas.addEventListener("pointerdown", (e) => {
    held = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (held === null) return;
    speed = (e.clientX - held) * 0.011;
    turn += speed;
    held = e.clientX;
    loop.wake();
    if (calm.matches) loop.frame(0);
  });
  for (const n of ["pointerup", "pointercancel"])
    canvas.addEventListener(n, () => {
      held = null;
    });
  const mouse = pointer(section),
    smooth = (t) => t * t * (3 - 2 * t);
  let width = 0,
    height = 0;
  const loop = run(
    section,
    canvas,
    (time, dt) => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        k = Math.min(devicePixelRatio, 2);
      const wide = w / h > 1;
      if (w !== width || h !== height) {
        width = w;
        height = h;
        renderer.setPixelRatio(k);
        renderer.setSize(w, h, false);
      }
      open += T.MathUtils.clamp(goal - open, -dt * 0.8, dt * 0.8);
      const e = smooth(open);
      if (held === null) {
        turn += speed;
        speed *= Math.exp(-dt * 3);
        if (Math.abs(speed) < 1e-4) turn += Math.sin(time * 0.35) * 0.0006;
      }
      look = ease(look, mouse.used && wide ? (mouse.x - 0.5) * 0.16 : 0, dt, 3);
      for (const id of partIds) if (shift[id]) unit[id].position.copy(start[id]).addScaledVector(shift[id], e);
      spin.rotation.y = ((24 * Math.PI) / 180) * (1 - e * 0.72) + turn + look;
      tilt.rotation.x = ((-9 * Math.PI) / 180) * (1 - e);
      const size = wide ? 1 : 0.66,
        small = size + e * ((wide ? 0.63 : 0.5) - size);
      spin.scale.setScalar(small);
      spin.position.y = stand * size + (wide ? 0 : 0.235) + e * (wide ? 0.065 : 0.08);
      spin.position.x = wide ? 0.34 - e * 0.015 : 0.39 - e * 0.05;
      contact.material.opacity = 1 - e * 0.8;
      contact.rotation.y = spin.rotation.y;
      // The camera shows the same crop of the picture as the image behind it.
      const [ox, oy, sx, sy] = cover(w / h, 16 / 9, [0.74, 0.5], 1);
      const full = w / sx,
        tall = h / sy;
      camera.aspect = 16 / 9;
      camera.setViewOffset(full, tall, ox * full, oy * tall, w, h);
      renderer.render(scene, camera);
      for (const { el, o } of labels) {
        o.getWorldPosition(v).project(camera);
        el.style.transform = `translate(${Math.max(16, Math.min(w - el.offsetWidth - 8, ((v.x + 1) / 2) * w))}px,${((1 - v.y) / 2) * h}px)`;
        const facing = Math.cos(spin.rotation.y);
        el.style.opacity = open > 0.9 && facing > 0.55 ? 1 : 0;
      }
    },
    2,
  );
  plate.loading = "eager"; // It is lazy until now, so the first screen does not wait for it.
  plate.hidden = false;
  await plate.decode().catch(() => {});
  await renderer.compileAsync(scene, camera);
  section.classList.add("live");
  loop.frame(20);
  still.style.visibility = "hidden";
  canvas.addEventListener("webglcontextlost", () => {
    still.style.visibility = "";
    plate.hidden = true;
  });
  return loop;
}

/** Coming up for air: the picture seen through water below a moving waterline, then drops running off the lens above it. */
export async function surface(track, section) {
  if (calm.matches) return;
  const canvas = section.querySelector(".wet"),
    gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: false, alpha: true });
  if (!gl) return;
  const set = program(
    gl,
    common +
      `
vec3 back(vec2 s){return texture(uA,uOff+clamp(s,0.,1.)*uSize).rgb;}
void main(){
  vec2 q=vec2(p.x*uAspect,p.y);float big=smoothstep(0.,.2,uX)*smoothstep(1.1,.8,uX);
  float line=uX*1.24-.12+(sin(q.x*3.1+uT*1.5)*.020+sin(q.x*6.7-uT*2.1)*.009+(f3(vec2(q.x*4.+uT*.6,uT*.5))-.5)*.05)*(.35+big);
  float d=p.y-line;
  if(d>0.){                                    // under the surface
    float deep=smoothstep(0.,.75,d);vec2 w=vec2(f3(q*4.+vec2(uT*.4,-uT*.7))-.5,f3(q*4.+vec2(5.-uT*.3,uT*.6))-.5);
    vec3 c=back(p+w*(.05+.10*deep)+vec2(0.,-.10*exp(-d*14.)));float l=dot(c,vec3(.3,.6,.1));
    c=mix(c*vec3(.42,.86,.92),vec3(.10,.44,.52)*(.55+l*1.1),.55+.35*deep);c=mix(c,vec3(.11,.50,.57),deep*.72);
    float ray=n(vec2(q.x*6.+d*2.2+uT*.12,uT*.18))*n(vec2(q.x*15.+d*3.-uT*.1,2.));c+=vec3(.75,.9,.78)*ray*exp(-d*2.4)*.40;
    c+=vec3(.8,.95,.95)*specks(q,uT)*.35;
    float rim=exp(-d*95.);c=mix(c,vec3(.80,.95,.93),rim*.55);c*=1.-.55*smoothstep(.026,.010,d)*smoothstep(.0,.010,d);
    o=vec4(c,1.);return;}
  // Above it: a sheet of water, then drops.
  float age=clamp(-d*2.6-.05,0.,1.);float sheet=smoothstep(-.10,0.,d);vec2 u=vec2(q.x*13.,p.y*8.-uT*.12);
  vec2 cell=floor(u);float r=h(cell);vec2 f=fract(u)-.5-(vec2(h(cell+2.3),h(cell+7.7))-.5)*.55;f.y*=.72+.3*r;f.x+=sin(f.y*9.+r*6.)*.03;
  float size=(.12+.26*r*r)*smoothstep(1.,.25,age)*step(.42,r);float drop=smoothstep(size,size*.72,length(f))*step(.02,size)*uLit;
  vec2 bend=drop*f/max(size,.02)*vec2(-.09,-.16)+sheet*vec2(f3(q*9.+uT)-.5,f3(q*9.-uT)-.5)*.10;
  vec3 c=back(p+bend);c*=1.+drop*(.35*smoothstep(-.2,.5,-f.y/max(size,.02))-.30*smoothstep(.55,1.,length(f)/max(size,.02)));c+=drop*smoothstep(.20,.0,length(f/max(size,.02)+vec2(.35,.42)))*.8;
  o=vec4(c,max(drop,sheet*.92*smoothstep(-.10,-.02,d)));}`,
  );
  const image = await texture(gl, 0, "img/deck.webp", "uA", set);
  gl.disable(gl.BLEND);
  let lit = 1,
    x = 0;
  const loop = run(
    track,
    canvas,
    (t, dt) => {
      const r = track.getBoundingClientRect(),
        v = innerHeight,
        a = canvas.width / canvas.height;
      x = Math.max(0, Math.min(1.12, (v * 0.12 - r.top) / (v * 0.86)));
      lit = x >= 1.1 ? Math.max(0, lit - dt * 0.45) : 1;
      canvas.style.visibility = lit > 0 ? "" : "hidden";
      if (lit <= 0) return;
      const b = cover(a, image.naturalWidth / image.naturalHeight, [0.74, 0.5], 1);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      set("uOff", b[0], b[1]);
      set("uSize", b[2], b[3]);
      set("uAspect", a);
      set("uT", t % 1000);
      set("uX", x);
      set("uLit", lit);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    1.25,
  );
  section.classList.add("live");
  return loop;
}

// The Earth on the night Jonah plans the next trip: city lights, a thin edge of day, and a light on every place he has been. Drag to turn it.
import * as T from "three";
import { run, calm, ease } from "./plate.js";

const point = (lat, lon, r = 1) => {
  const a = (lat * Math.PI) / 180,
    b = (lon * Math.PI) / 180;
  return new T.Vector3(Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)).multiplyScalar(r);
};
/** places: [{ name, country, lat, lon, dive }]. Calls open(place) when a light is picked on the globe. */
export async function globe(section, places, open) {
  const canvas = section.querySelector("canvas"),
    spot = section.querySelector(".spot");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setClearColor(0x03060d);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(30, 1, 0.1, 50),
    load = new T.TextureLoader();
  const [day, night, relief] = await Promise.all(
    ["img/earth-day.jpg", "img/earth-night.jpg", "img/earth-relief.jpg"].map((u) => load.loadAsync(u)),
  );
  for (const t of [day, night, relief]) {
    t.anisotropy = 8;
    t.wrapS = T.RepeatWrapping;
  }
  const sun = new T.Vector3(1.0, 0.3, -0.42).normalize();
  const uniforms = {
    day: { value: day },
    night: { value: night },
    relief: { value: relief },
    sun: { value: sun },
    eye: { value: camera.position },
  };
  const world = new T.Group();
  scene.add(world);
  const sphere = new T.SphereGeometry(1, 128, 96);
  sphere.rotateY(-Math.PI / 2);
  world.add(
    new T.Mesh(
      sphere,
      new T.ShaderMaterial({
        uniforms,
        vertexShader: `varying vec2 u;varying vec3 w,s;void main(){u=uv;w=normalize(mat3(modelMatrix)*normal);s=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(s,1.);}`,
        fragmentShader: `uniform sampler2D day,night,relief;uniform vec3 sun,eye;varying vec2 u;varying vec3 w,s;
    void main(){vec3 N=normalize(w),V=normalize(eye-s);vec2 e=vec2(1./2048.,0.);float hx=texture2D(relief,u+e).r-texture2D(relief,u-e).r,hy=texture2D(relief,u+e.yx*2.).r-texture2D(relief,u-e.yx*2.).r;
    vec3 T=normalize(cross(vec3(0,1,0),N)),B=cross(N,T);vec3 M=normalize(N-T*hx*1.6-B*hy*1.6);
    vec3 d=pow(texture2D(day,u).rgb,vec3(2.2)),c=pow(texture2D(night,u).rgb,vec3(2.2));float sea=smoothstep(.02,.0,texture2D(relief,u).r)*smoothstep(.0,.06,d.b-d.r);
    float l=dot(M,sun),k=smoothstep(-.16,.30,l);vec3 moon=normalize(vec3(-.5,.55,.8));float m=max(0.,dot(M,moon));
    vec3 o=d*vec3(.20,.32,.58)*(.035+.50*m)+c*vec3(1.6,1.12,.62)*2.1*(1.-k);o+=d*k*smoothstep(-.12,.9,l)*2.0;
    vec3 H=normalize(V+moon);o+=sea*pow(max(dot(N,H),0.),46.)*vec3(.20,.30,.42);H=normalize(V+sun);o+=sea*pow(max(dot(N,H),0.),60.)*vec3(1.,.8,.55)*k;
    float f=pow(1.-max(dot(N,V),0.),3.2);o+=vec3(.12,.34,.75)*f*(.16+1.05*smoothstep(-.35,.5,dot(N,sun)));
    o=o/(o+.72)*1.42;gl_FragColor=vec4(pow(o,vec3(1./2.2)),1.);}`,
      }),
    ),
  );
  scene.add(
    new T.Mesh(
      new T.SphereGeometry(1.14, 96, 64),
      new T.ShaderMaterial({
        uniforms,
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `varying vec3 w,s;void main(){w=normalize(mat3(modelMatrix)*normal);s=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(s,1.);}`,
        fragmentShader: `uniform vec3 sun,eye;varying vec3 w,s;void main(){vec3 V=normalize(s-eye);float b=length(cross(eye,V));float g=pow(clamp(1.-(b-.995)/.145,0.,1.),3.6);vec3 near=normalize(eye+V*max(0.,-dot(eye,V)));gl_FragColor=vec4(vec3(.16,.42,.95)*g*(.12+.95*smoothstep(-.35,.6,dot(near,sun))),1.);}`,
      }),
    ),
  );
  // Stars.
  const far = new Float32Array(2100);
  for (let i = 0; i < 700; i++) {
    const v = new T.Vector3().randomDirection().multiplyScalar(20);
    far.set([v.x, v.y, v.z], i * 3);
  }
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(far, 3)),
    new T.PointsMaterial({ color: 0x9fb4d0, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.55 }),
  );
  scene.add(stars);

  // One light per place.
  const at = new Float32Array(places.length * 3),
    hue = new Float32Array(places.length * 3),
    kind = new Float32Array(places.length),
    spots = places.map((place, i) => {
      const v = point(place.lat, place.lon, 1.006);
      at.set([v.x, v.y, v.z], i * 3);
      hue.set(place.dive ? [1, 0.4, 0.12] : [1, 0.95, 0.8], i * 3);
      kind[i] = place.dive ? 1.75 : 1;
      return { place, v };
    });
  const g = new T.BufferGeometry()
    .setAttribute("position", new T.BufferAttribute(at, 3))
    .setAttribute("hue", new T.BufferAttribute(hue, 3))
    .setAttribute("kind", new T.BufferAttribute(kind, 1));
  const lights = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { eye: uniforms.eye, k: { value: 1 }, t: { value: 0 }, on: { value: -1 } },
    vertexShader: `attribute vec3 hue;attribute float kind;uniform vec3 eye;uniform float k,t;varying vec3 c;varying float a;void main(){vec3 s=(modelMatrix*vec4(position,1.)).xyz;a=smoothstep(.02,.16,dot(normalize(s),normalize(eye-s)));c=hue;gl_Position=projectionMatrix*viewMatrix*vec4(s,1.);gl_PointSize=k*kind*(20.+(kind>1.?3.*sin(t*2.4):0.));}`,
    fragmentShader: `varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float core=smoothstep(.30,.20,d);float o=(core+exp(-d*d*7.)*.55)*a*step(d,1.);gl_FragColor=vec4(mix(c,vec3(1.),core*.35),o);}`,
  });
  world.add(new T.Points(g, lights));

  let lat = 12,
    lon = -64,
    goal = null,
    vx = 0,
    held = null,
    chosen = null,
    picked = null,
    zoom = 0,
    zoomTo = 0;
  const v = new T.Vector3();
  const aim = () => {
    world.rotation.set((lat * Math.PI) / 180, (-lon * Math.PI) / 180, 0, "XYZ");
  };
  // The label follows the light under the pointer, or else the one that was picked.
  const choose = (s) => {
    chosen = s;
    spot.hidden = !s;
    if (s) spot.textContent = `${s.place.name}, ${s.place.country}`;
  };
  canvas.addEventListener("pointerdown", (e) => {
    held = { x: e.clientX, y: e.clientY, moved: 0 };
    goal = null;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (held) {
      const dx = e.clientX - held.x,
        dy = e.clientY - held.y;
      held.x = e.clientX;
      held.y = e.clientY;
      held.moved += Math.abs(dx) + Math.abs(dy);
      vx = -dx * 0.22;
      lon += vx;
      lat = T.MathUtils.clamp(lat + dy * 0.16, -65, 75);
      if (held.moved > 6) {
        zoomTo = 0;
      }
      loop.wake();
      if (calm.matches) loop.frame(0);
      return;
    }
    if (e.pointerType === "mouse") {
      const s = near(e, 15);
      if ((s ?? picked) !== chosen) choose(s ?? picked);
      canvas.style.cursor = s ? "pointer" : "";
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    if (held && held.moved < 6) {
      const s = near(e, 26);
      if (s) {
        open(s.place);
        fly(s);
      }
    }
    held = null;
  });
  canvas.addEventListener("pointercancel", () => {
    held = null;
  });
  canvas.addEventListener("pointerleave", () => {
    choose(picked);
  });
  function near(e, reach) {
    const b = canvas.getBoundingClientRect();
    let best = null,
      d = reach;
    for (const s of spots) {
      v.copy(s.v).applyMatrix4(world.matrixWorld);
      if (v.clone().normalize().dot(camera.position.clone().sub(v).normalize()) < 0.1) continue;
      v.project(camera);
      const k = Math.hypot(
        ((v.x + 1) / 2) * b.width + b.left - e.clientX,
        ((1 - v.y) / 2) * b.height + b.top - e.clientY,
      );
      if (k < d) {
        d = k;
        best = s;
      }
    }
    return best;
  }
  function fly(s) {
    picked = s;
    choose(s);
    const p = s.place;
    goal = { lat: T.MathUtils.clamp(p.lat, -60, 60), lon: lon + ((((p.lon - lon + 540) % 360) + 360) % 360) - 180 };
    vx = 0;
    zoomTo = 1;
    if (calm.matches) {
      ({ lat, lon } = goal);
      zoom = 1;
      loop.frame(0);
    }
    loop.wake();
  }
  let width = 0,
    height = 0;
  const loop = run(
    section,
    canvas,
    (time, dt) => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        k = Math.min(devicePixelRatio, 2),
        wide = w > 760;
      if (w !== width || h !== height) {
        width = w;
        height = h;
        renderer.setPixelRatio(k);
        renderer.setSize(w, h, false);
      }
      if (goal) {
        lat = ease(lat, goal.lat, dt, 2.6);
        lon = ease(lon, goal.lon, dt, 2.6);
        if (Math.abs(lat - goal.lat) + Math.abs(lon - goal.lon) < 0.02) goal = null;
      } else if (!held) {
        lon += vx;
        vx *= Math.exp(-dt * 3);
        if (!chosen && !calm.matches) lon += dt * 1.6;
      }
      zoom = ease(zoom, zoomTo, dt, 2.2);
      camera.aspect = w / h;
      const size = wide ? 0.8 : Math.min(0.6, (0.92 * w) / h);
      camera.position.z = (1 / (Math.sin((camera.fov * Math.PI) / 360) * size)) * (1 - zoom * 0.22);
      camera.setViewOffset(w, h, wide ? -w * 0.19 : 0, wide ? 0 : h * 0.17, w, h);
      aim();
      world.updateMatrixWorld(true);
      lights.uniforms.k.value = k * (wide ? 1 : 0.82);
      lights.uniforms.t.value = time;
      stars.rotation.y = -lon * 0.002;
      renderer.render(scene, camera);
      if (chosen) {
        v.copy(chosen.v).applyMatrix4(world.matrixWorld);
        const front = v.clone().normalize().dot(camera.position.clone().sub(v).normalize()) > 0.06;
        v.project(camera);
        spot.style.transform = `translate(${T.MathUtils.clamp(((v.x + 1) / 2) * w + 14, 8, w - spot.offsetWidth - 8)}px,${((1 - v.y) / 2) * h - 15}px)`;
        spot.style.opacity = front ? 1 : 0;
      }
    },
    2,
  );
  section.classList.add("live");
  loop.frame(20);
  return Object.assign(loop, {
    fly: (place) => fly(spots.find((s) => s.place === place)),
    at: (a, b) => {
      lat = a;
      lon = b;
    },
  });
}

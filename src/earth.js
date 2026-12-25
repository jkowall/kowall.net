// The Earth on the dives page, in daylight, with a column on every country I've dived in. Drag to turn it.
import * as T from "three";
import { run, calm, ease } from "./plate.js";
import { column, label, placesIn } from "./columns.js";

const point = (lat, lon) => {
  const a = (lat * Math.PI) / 180,
    b = (lon * Math.PI) / 180;
  return new T.Vector3(Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b));
};
const TALLEST = 0.5;

export async function earth(stage) {
  const canvas = document.createElement("canvas");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.1, 50),
    load = new T.TextureLoader();
  const [day, relief] = await Promise.all(
    ["/img/earth-day.jpg", "/img/earth-relief.jpg"].map((url) => load.loadAsync(url)),
  );
  for (const t of [day, relief]) {
    t.anisotropy = 8;
    t.wrapS = T.RepeatWrapping;
  }
  const uniforms = {
    day: { value: day },
    relief: { value: relief },
    sun: { value: new T.Vector3(-0.55, 0.62, 0.75).normalize() },
    eye: { value: camera.position },
    t: { value: 0 },
  };
  const vertexShader = `varying vec2 u;varying vec3 w,s;void main(){u=uv;w=normalize(mat3(modelMatrix)*normal);s=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(s,1.);}`;
  const world = new T.Group();
  scene.add(world);
  world.add(
    new T.Mesh(
      new T.SphereGeometry(1, 128, 96).rotateY(-Math.PI / 2),
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader: `uniform sampler2D day,relief;uniform vec3 sun,eye;varying vec2 u;varying vec3 w,s;
    void main(){vec3 N=normalize(w),V=normalize(eye-s);vec2 e=vec2(1./2048.,0.);float hx=texture2D(relief,u+e).r-texture2D(relief,u-e).r,hy=texture2D(relief,u+e.yx*2.).r-texture2D(relief,u-e.yx*2.).r;
    vec3 T=normalize(cross(vec3(0,1,0),N)),B=cross(N,T),M=normalize(N-T*hx*2.4-B*hy*2.4);
    vec3 d=pow(texture2D(day,u).rgb,vec3(2.2));float sea=smoothstep(.02,.0,texture2D(relief,u).r)*smoothstep(.0,.06,d.b-d.r);
    d=mix(d*1.25,d*vec3(.5,1.25,1.05)+vec3(.0,.030,.045),sea);
    float l=smoothstep(-.35,1.,dot(M,sun));vec3 o=d*(vec3(.05,.12,.17)+vec3(2.3,2.2,2.0)*l);
    vec3 H=normalize(V+sun);o+=sea*vec3(.75,.9,.9)*(pow(max(dot(N,H),0.),90.)*.55+pow(max(dot(N,H),0.),12.)*.06);
    float f=pow(1.-max(dot(N,V),0.),2.8);o+=vec3(.08,.42,.58)*f*(.35+.9*l);
    o=o/(o+.72)*1.42;gl_FragColor=vec4(pow(o,vec3(1./2.2)),1.);}`,
      }),
    ),
  );
  scene.add(
    new T.Mesh(
      new T.SphereGeometry(1.2, 96, 64),
      new T.ShaderMaterial({
        uniforms,
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
        vertexShader,
        fragmentShader: `uniform vec3 sun,eye;varying vec3 w,s;void main(){vec3 V=normalize(s-eye);float b=length(cross(eye,V)),g=pow(clamp(1.-(b-.995)/.19,0.,1.),3.2);vec3 near=normalize(eye+V*max(0.,-dot(eye,V)));gl_FragColor=vec4(vec3(.26,.84,1.),g*(.22+.55*smoothstep(-.5,.7,dot(near,sun))));}`,
      }),
    ),
  );

  const list = placesIn(stage.querySelector("ul"));
  for (const place of list.places) {
    const [lat, lon] = place.el.dataset.at.split(",").map(Number);
    Object.assign(place, { lat, lon, foot: point(lat, lon), bar: column(0.012) });
    place.bar.position.copy(place.foot);
    place.bar.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), place.foot);
    world.add(place.bar);
  }

  let lat = -6,
    lon = -66,
    goal = null,
    speed = 0,
    held = null;
  canvas.addEventListener("pointerdown", (e) => {
    held = { x: e.clientX, y: e.clientY };
    goal = null;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!held) return;
    speed = -(e.clientX - held.x) * 0.24;
    lon += speed;
    lat = T.MathUtils.clamp(lat + (e.clientY - held.y) * 0.16, -50, 60);
    held = { x: e.clientX, y: e.clientY };
    loop.wake();
  });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => (held = null));

  const top = new T.Vector3(),
    toEye = new T.Vector3();
  let width = 0,
    height = 0;
  const loop = run(
    stage,
    canvas,
    (time, dt) => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (w !== width || h !== height) {
        [width, height] = [w, h];
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.position.z = 1 / (Math.sin((camera.fov * Math.PI) / 360) * Math.min(0.74, (0.8 * w) / h));
        camera.updateProjectionMatrix();
      }
      if (goal) {
        lat = ease(lat, goal.lat, dt, 2.4);
        lon = ease(lon, goal.lon, dt, 2.4);
      } else if (!held) {
        lon += speed;
        speed *= Math.exp(-dt * 3);
        if (!calm.matches) lon += dt * 2.4;
      }
      list.grow(dt);
      world.rotation.set((lat * Math.PI) / 180, (-lon * Math.PI) / 180, 0, "XYZ");
      for (const place of list.places) {
        place.bar.visible = place.now > 0.002;
        place.bar.scale.set(1, Math.max(0.012, place.now * TALLEST), 1);
      }
      world.updateMatrixWorld(true);
      renderer.render(scene, camera);
      label(
        list.places.map((place) => {
          top.copy(place.foot).applyMatrix4(world.matrixWorld);
          const seen = top.dot(toEye.copy(camera.position).sub(top).normalize()) > 0.12;
          top.multiplyScalar(1 + Math.max(0.012, place.now * TALLEST)).project(camera);
          return { place, seen, x: ((top.x + 1) / 2) * w, y: ((1 - top.y) / 2) * h };
        }),
        w,
        h,
      );
    },
    2,
  );
  stage.prepend(canvas);
  stage.classList.add("live");
  canvas.addEventListener("webglcontextlost", () => stage.classList.remove("live", "tall"));
  loop.wake();
  return {
    // A year turns the globe to the country with the most dives that year, away from home.
    year(year) {
      list.pick(year);
      speed = 0;
      const away = list.places.filter((p) => p.dives && p.el.textContent !== "Florida");
      const to = year && away.sort((a, b) => b.dives - a.dives)[0];
      goal = to && { lat: to.lat - 26, lon: lon + ((((to.lon - lon + 540) % 360) + 360) % 360) - 180 };
      if (goal && calm.matches) ({ lat, lon } = goal);
      loop.wake();
    },
  };
}

// The Bailout page: open water, and the site's only bubbles. The still picture is this scene stopped at START, so the live one takes over without a jump.
import { program, texture, cover, run, pointer, ease, calm, common } from "./plate.js";

const START = 9.5,
  SPLIT = 7; // Seconds into the dive where the still was taken, and seconds between breaths.
// The camera and the mouthpiece, as render/bailout.py has them. Meters, from the camera: right, away, up.
const LENS = 21 / 36,
  PITCH = (20 * Math.PI) / 180,
  MOUTH = [0.674, 2.8, 0.969],
  ASPECT = 16 / 9;

const water = `
void main(){
  vec2 uv=uOff+p*uSize;vec2 q=uv;
  float top=smoothstep(.34,.02,uv.y);
  q+=vec2(f3(uv*vec2(11.,30.)+vec2(uT*.30,uT*.42))-.5,f3(uv*vec2(11.,30.)+vec2(9.-uT*.26,uT*.36))-.5)*vec2(.016,.022)*top;
  vec2 e=(uv-vec2(uX,uY))/vec2(.24,.32);q+=vec2(sin(uT*.42)*.0022,sin(uT*.8)*.0036)*smoothstep(1.,.45,length(e));
  vec3 c=texture(uA,q).rgb;
  vec2 s=(uv-vec2(.72,-.10))*vec2(1.78,1.);float an=atan(s.x,s.y),still=n(vec2(an*13.+2.,.7));
  float ray=pow(n(vec2(an*15.+uT*.06,uT*.10)),2.2)*n(vec2(an*37.-uT*.05,4.+uT*.05));
  c+=vec3(.26,.55,.66)*ray*smoothstep(1.25,.12,length(s))*.20*(.6+.8*still);
  c+=vec3(.75,.92,.95)*specks(p*vec2(uAspect,1.),uT)*.13;
  o=vec4(c+(h(p*917.)-.5)/160.,1);}`;

const bubbleVertex = `#version 300 es
in vec2 a;in vec4 b;in vec4 k;uniform vec2 uOff,uSize;out vec2 c;out vec4 K;out vec2 at;out float px;uniform float uHigh;
void main(){c=a*1.7;K=k;at=b.xy;px=b.z/uSize.y*uHigh;
  vec2 uv=b.xy+c*vec2(b.z/${ASPECT.toFixed(5)},b.z);vec2 p=(uv-uOff)/uSize;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0,1);}`;
// Air in water works backward from a glass ball. Light through the middle spreads out, so it shows the scene small and upright.
// Past three quarters of the way to the edge, light can't get in at all, and the rim is a mirror. That's what makes bubbles look silver.
const bubbleFragment = `#version 300 es
precision highp float;in vec2 c;in vec4 K;in vec2 at;in float px;out vec4 o;uniform sampler2D uA;
void main(){
  float t=K.x,big=K.y,seed=K.z;vec2 q=c;
  q.x/=1.+.34*big;q.y=q.y>0.?q.y*(1.+1.25*big)+.30*big*(1.-q.x*q.x):q.y*(1.+.10*big);       // Small ones are round; big ones flatten into caps.
  float an=atan(q.y,q.x);q*=1.+big*(.075*sin(an*2.+t*5.1+seed)+.055*sin(an*3.-t*6.7+seed*2.)+.03*sin(an*5.+t*9.+seed*3.))+.02*sin(an*2.+t*8.+seed);
  float r=length(q),w=max(fwidth(r),1e-4);float edge=1.-smoothstep(1.-1.6*w,1.,r);if(edge<=0.)discard;
  r=min(r,.9995);vec2 away=q/max(r,1e-4);
  float bend=r<.75?2.*(asin(min(1.,1.3333*r))-asin(r)):3.14159-2.*asin(r);
  float rim=smoothstep(.70,.78,r);
  vec2 uv=at+away*bend*vec2(.62,.86);vec2 far=clamp(uv,vec2(.02),vec2(.98));
  vec3 e=texture(uA,far,.6).rgb;                                                         // The GPU blurs it by how far the scene is squeezed.
  float up=clamp(-away.y*sin(bend),-1.,1.);
  e*=1.+.55*max(0.,up)*rim-.42*max(0.,-up);                                                 // Bright toward the surface, dark toward the deep.
  e+=vec3(.72,.90,.96)*smoothstep(.35,1.,up)*rim*.30;
  vec3 n=vec3(q.x,-q.y,sqrt(max(0.,1.-r*r)));
  float sun=pow(max(0.,dot(n,normalize(vec3(.22,.80,.52)))),90.),lamp=pow(max(0.,dot(n,normalize(vec3(-.52,-.40,.75)))),160.);
  e+=vec3(1.,.99,.94)*sun*.95+vec3(1.,.95,.88)*lamp*.45;
  e*=1.-.40*smoothstep(1.-3.2*w-.04,1.,r);
  vec3 behind=textureLod(uA,at,3.).rgb;
  o=vec4(mix(behind,e,K.w),edge*smoothstep(0.,.9,px));}`;

/** Bubbles, stepped a fixed 1/60 s at a time from a fixed seed, so that every visit starts from the still. */
export function breath() {
  let seed = 7;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
  const all = [];
  let time = 0,
    owed = 0;
  const add = (big) => {
    const r = big ? 0.024 + 0.044 * rand() ** 1.8 : 0.0035 + 0.014 * rand() ** 2.4,
      a = rand() * 6.283,
      s = big ? 0.05 : 0.09;
    all.push({
      x: MOUTH[0] + Math.cos(a) * s * rand(),
      y: MOUTH[1] - 0.04 + Math.sin(a) * s * rand(),
      z: MOUTH[2] + (rand() - 0.5) * 0.05,
      r,
      big: Math.max(0, Math.min(1, (r - 0.012) / 0.03)),
      rise: 0.2 + 1.05 * Math.sqrt(Math.min(r, 0.04)),
      vx: (rand() - 0.5) * 0.62 - 0.1,
      vy: (rand() - 0.5) * 0.4,
      vz: 0,
      age: 0,
      seed: rand() * 6.283,
      f: 3.2 + rand() * 3,
    });
  };
  return {
    all,
    step(dt, stir) {
      time += dt;
      const part = (time % SPLIT) / 2.3; // Breathe out for 2.3 seconds, then rest.
      if (part < 1) {
        owed += dt * 105 * Math.sin(Math.PI * part ** 0.6);
        while (owed > 1) {
          owed--;
          add(rand() < 0.17);
        }
      }
      for (let i = all.length - 1; i >= 0; i--) {
        const b = all[i];
        b.age += dt;
        const slow = Math.exp(-dt * 1.7),
          swing = (0.05 + 0.11 * b.big) * Math.min(1, b.age * 1.4);
        b.vx *= slow;
        b.vy *= slow;
        b.vz += (b.rise - b.vz) * (1 - Math.exp(-dt * 5));
        if (stir) stir(b, dt);
        b.x += (b.vx + Math.cos(b.age * b.f + b.seed) * swing + Math.sin(time * 0.5 + b.z * 1.3) * 0.035) * dt;
        b.y += (b.vy + Math.sin(b.age * b.f * 0.8 + b.seed) * swing) * dt;
        b.z += b.vz * dt;
        b.r *= 1 + dt * 0.035; // Less pressure on the way up, so they grow.
        if (b.z > MOUTH[2] + 3.6) all.splice(i, 1);
      }
    },
  };
}
/** Where a point lands in the picture (0 to 1 each way), and how far away it is. */
export const project = ({ x, y, z }) => {
  const far = y * Math.cos(PITCH) + z * Math.sin(PITCH),
    up = z * Math.cos(PITCH) - y * Math.sin(PITCH);
  return [0.5 + (LENS * x) / far, 0.5 - (LENS * ASPECT * up) / far, far];
};

export async function bailout(scene) {
  const canvas = scene.querySelector("canvas"),
    gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) return;
  const sea = gl.createVertexArray();
  gl.bindVertexArray(sea);
  const set = program(gl, common + water),
    seaProgram = gl.getParameter(gl.CURRENT_PROGRAM);
  await texture(gl, 0, new URL("img/bailout-water.jpg", import.meta.url).href, "uA", set); // From the script's own address, because a missing page can be at any depth.
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const make = (type, text) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const air = gl.createProgram();
  gl.attachShader(air, make(gl.VERTEX_SHADER, bubbleVertex));
  gl.attachShader(air, make(gl.FRAGMENT_SHADER, bubbleFragment));
  gl.linkProgram(air);
  const u = Object.fromEntries(["uOff", "uSize", "uHigh", "uA"].map((k) => [k, gl.getUniformLocation(air, k)]));
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(air, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const data = new Float32Array(8 * 400),
    buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (const [name, from] of [
    ["b", 0],
    ["k", 16],
  ]) {
    const i = gl.getAttribLocation(air, name);
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, from);
    gl.vertexAttribDivisor(i, 1);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const air_ = breath(),
    hand = pointer(scene),
    was = [0, 0, 0, 0],
    phone = matchMedia("(max-width:860px) and (min-height:521px)");
  let clock = 0,
    spare = 0,
    box = [0, 0, 1, 1],
    met = false;
  while (clock < START) {
    air_.step(1 / 60);
    clock += 1 / 60;
  }
  // A hand moving through the column pushes the bubbles along with it.
  const stir = (b, dt) => {
    const [x, y] = project(b),
      d = Math.hypot((x - was[0]) * ASPECT, y - was[1]);
    if (d < 0.13) {
      const k = (1 - d / 0.13) * dt * 9;
      b.vx += was[2] * k;
      b.vz -= was[3] * k * 0.6;
    }
  };
  const loop = run(scene, canvas, (t, dt) => {
    const a = canvas.width / canvas.height;
    box = cover(a, ASPECT, [0, 0], phone.matches ? 1.25 : 1);
    box[0] = (1 - box[2]) * (phone.matches ? 0.72 : 0.5);
    box[1] = (1 - box[3]) * (phone.matches ? 1 : 0.5); // The same framing as the still picture in 404.html.
    if (dt) {
      const x = box[0] + hand.x * box[2],
        y = box[1] + hand.y * box[3],
        speed = (to, from) => (met ? Math.max(-3, Math.min(3, ((to - from) / dt) * 3)) : 0);
      was[2] = ease(was[2], speed(x, was[0]), dt, 12);
      was[3] = ease(was[3], speed(y, was[1]), dt, 12);
      was[0] = x;
      was[1] = y;
      met = hand.used;
    }
    for (spare += dt; spare >= 1 / 60; spare -= 1 / 60) {
      air_.step(1 / 60, hand.used && stir);
      clock += 1 / 60;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(seaProgram);
    gl.bindVertexArray(sea);
    set("uOff", box[0], box[1]);
    set("uSize", box[2], box[3]);
    set("uAspect", a);
    set("uT", clock);
    set("uX", 0.77);
    set("uY", 0.6);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const seen = air_.all
      .map((b) => [b, ...project(b)])
      .sort((p, q) => q[3] - p[3])
      .slice(-400);
    seen.forEach(([b, x, y, far], i) =>
      data.set(
        [
          x,
          y,
          ((b.r * LENS * ASPECT) / far) * Math.min(1, 0.35 + b.age * 5),
          0,
          b.age,
          b.big * Math.min(1, b.age * 3),
          b.seed,
          Math.exp(-0.1 * (far - 2.6)),
        ],
        i * 8,
      ),
    );
    gl.useProgram(air);
    gl.bindVertexArray(vao);
    gl.uniform2f(u.uOff, box[0], box[1]);
    gl.uniform2f(u.uSize, box[2], box[3]);
    gl.uniform1f(u.uHigh, canvas.height);
    gl.uniform1i(u.uA, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, seen.length * 8);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, seen.length);
  });
  scene.classList.add("live");
  canvas.addEventListener("webglcontextlost", () => scene.classList.remove("live")); // Back to the still picture.
  return loop;
}

const scene = document.querySelector(".bail");
const start = () =>
  bailout(scene)
    .then((b) => {
      window.bailout = b;
    })
    .catch((e) => console.warn("Showing the still picture instead:", e.message));
if (!calm.matches) start(); // With reduced motion, the still picture stays.

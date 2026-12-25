// A rendered picture brought to life on the GPU: depth moves with the pointer, water moves on its own, and a light uncovers a second, lit picture.
export const calm = matchMedia("(prefers-reduced-motion: reduce)");
const vertex = `#version 300 es
in vec2 a;out vec2 p;void main(){p=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0,1);}`;
export const common = `#version 300 es
precision highp float;
in vec2 p;out vec4 o;
uniform sampler2D uA,uB,uD;uniform vec2 uOff,uSize,uTilt,uLight;uniform float uT,uLit,uAspect,uX,uY;
float h(vec2 v){v=fract(v*vec2(123.34,456.21));v+=dot(v,v+45.32);return fract(v.x*v.y);}
float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f3(vec2 v){return n(v)*.55+n(v*2.1+7.)*.3+n(v*4.3+3.)*.15;}
// Specks drifting past the lens, in layers.
float specks(vec2 q,float t){float s=0.;for(int i=0;i<4;i++){float k=float(i),z=5.+k*4.5;vec2 u=q*z+vec2(t*(.10+.03*k)+k*7.3,-t*(.07+.025*k)+k*3.1);u+=.35*vec2(sin(t*.3+u.y),cos(t*.24+u.x));vec2 c=floor(u),f=fract(u)-.5;float r=h(c+k*17.);vec2 g=(vec2(h(c+3.7),h(c+9.1))-.5)*.7;float d=length(f-g);s+=step(.62,r)*smoothstep(.05*r*r,.0,d)*(.35+.65*r)*(1.-k*.16);}return s;}
`;

const shaders = {
  // Under water: a moving surface, sun shafts, caustics on the reef, a hovering diver, and the dive light.
  // uC holds the octopus three times, side by side: hiding, showing its rings, and its outline. Only the light shows it, by uSeen and uRings,
  // and the depth picture keeps it behind anything nearer than uFront.
  // There is a wide reef and a tall one. main.js says where things are in each: uDen, uDeep, and uFront for the octopus, uDiver, uSun, and uGrain.
  reef: `
uniform sampler2D uC;uniform float uSeen,uRings,uDeep,uFront;uniform vec4 uDen,uDiver;uniform vec2 uSun,uGrain;
vec4 octopus(vec2 uv){vec2 k=(uv+uTilt*uDeep-uDen.xy)/uDen.zw;if(uSeen<=0.||k.x<0.||k.y<0.||k.x>1.||k.y>1.)return vec4(0);
  vec2 m=(k-vec2(.21,.18))/vec2(.24,.22);k-=m*vec2(.24,.22)*smoothstep(1.,0.,length(m))*.045*sin(uT*1.5);   // The mantle breathes.
  k=clamp(k,.004,.996);vec2 w=vec2(1./3.,1.);
  float ring=smoothstep(0.,.35,uRings*1.35-n(k*7.)*.6-length(k-vec2(.38,.42))*.5);ring*=.94+.06*sin(uT*2.6+k.x*9.);
  vec3 c=mix(texture(uC,k*w).rgb,texture(uC,(k+vec2(1,0))*w).rgb,ring);return vec4(c,texture(uC,(k+vec2(2,0))*w).r*uSeen);}
vec2 warp(vec2 uv){float d=texture(uD,uv).r;
  float top=smoothstep(.40,.04,uv.y)*(1.-smoothstep(.15,.24,d));
  vec2 g=uv*uGrain*vec2(13.,34.);
  vec2 w=vec2(f3(g+vec2(uT*.35,uT*.5))-.5,f3(g+vec2(9.-uT*.3,uT*.42))-.5)*vec2(.022,.030)*top;
  float near=smoothstep(.30,.62,d)*smoothstep(.45,.62,uv.y);
  w.x+=sin(uT*.75+uv.x*11.+uv.y*5.)*.0021*near;
  vec2 e=(uv-uDiver.xy)/uDiver.zw;float body=smoothstep(1.,.45,length(e));
  w+=vec2(sin(uT*.42)*.0035,sin(uT*.8)*.0060)*body;return w;}
void main(){
  vec2 uv=uOff+p*uSize;vec2 q=uv;for(int i=0;i<4;i++)q=uv+uTilt*(texture(uD,q).r-.22)*.05;
  q+=warp(q);float d=texture(uD,q).r;
  vec3 a=texture(uA,q).rgb,b=texture(uB,q).rgb;vec4 den=octopus(uv);b=mix(b,den.rgb,den.a*(1.-smoothstep(uFront,uFront+.05,d)));
  vec2 L=(p-uLight)*vec2(uAspect,1.);float r=length(L);
  float on=min(uLit,1.);float spot=smoothstep(.42,.06,r+.03*sin(atan(L.y,L.x)*3.))*on;
  vec3 keep=max(vec3(spot),smoothstep(vec3(.45,.20,0.),vec3(1.,.8,.55),vec3(uLit-1.)));   // Arriving, the color drains: red goes first.
  float reach=smoothstep(.10,.40,d);
  float ca=pow(1.-abs(2.*f3(q*uGrain*vec2(26.,40.)*(1.-.4*d)+vec2(uT*.22,-uT*.18))-1.),9.);
  a*=1.+ca*.55*reach;
  vec3 c=mix(a,b*(1.+ca*.12),keep);
  vec2 s=(uv-uSun)*uGrain*vec2(1.78,1.);float an=atan(s.x,s.y),far=1.-smoothstep(.2,.5,d);
  float ray=pow(n(vec2(an*16.+uT*.07,uT*.11)),2.2)*n(vec2(an*39.-uT*.05,4.+uT*.05));
  c+=vec3(.30,.62,.70)*ray*smoothstep(1.25,.12,length(s))*far*.26;
  c+=vec3(.55,.74,.74)*exp(-r*r*16.)*.13*on*(1.-reach*.6);
  float sp=specks(p*vec2(uAspect,1.)+uTilt*.04,uT);c+=vec3(.75,.92,.92)*sp*(.16+.75*exp(-r*r*9.)*on);
  o=vec4(c,1);}`,
  // The fill station: dusk everywhere, and one work lamp over the cylinder you pick.
  tanks: `
void main(){
  vec2 uv=uOff+p*uSize;vec2 q=uv+uTilt*(uv.y-.3)*.008;
  vec3 a=texture(uA,q).rgb,b=texture(uB,q).rgb;
  float dx=(q.x-uLight.x)/.057,near=exp(-pow(abs(dx),2.6));float wash=exp(-dx*dx*.16)*.22;
  float fl=uLit*(1.-.05*n(vec2(uT*9.,1.)));
  vec3 c=mix(a,b,clamp((near+wash)*fl,0.,1.));
  float cone=exp(-pow(dx/(.35+max(0.,q.y-.30)*2.6),2.))*smoothstep(.98,.42,q.y)*smoothstep(.26,.46,q.y);c+=vec3(1.,.68,.38)*cone*.055*fl*(.7+.6*f3(q*vec2(9.,5.)+uT*.06));
  c+=vec3(1.,.8,.55)*specks(p*vec2(uAspect,1.)*.8,uT*.5)*cone*.7*fl;
  o=vec4(c,1);}`,
  // A photo of open water: a slow swell, sun shafts, and specks that drift past.
  open: `
void main(){
  vec2 uv=uOff+p*uSize;vec2 q=uv+uTilt*.010;
  q+=vec2(f3(uv*vec2(5.,8.)+vec2(uT*.10,uT*.16))-.5,f3(uv*vec2(5.,8.)+vec2(7.-uT*.12,3.+uT*.1))-.5)*.0045;
  vec3 c=texture(uA,q).rgb;
  float an=(p.x-.58)*uAspect/(p.y+.7),ray=pow(n(vec2(an*8.+uT*.06,uT*.09)),2.)*n(vec2(an*21.-uT*.05,4.+uT*.05));
  c+=vec3(.22,.50,.62)*ray*smoothstep(1.,0.,p.y)*.30;
  c+=vec3(.70,.90,.95)*specks(p*vec2(uAspect,1.)+uTilt*.05,uT)*.26;
  o=vec4(c+(h(p*917.)-.5)/160.,1);}`,
  // First light: the sun comes across the dock as the picture scrolls in.
  dawn: `
void main(){
  vec2 uv=uOff+p*uSize;vec2 q=uv+uTilt*(uv.y-.5)*.010;
  vec2 e=(q-vec2(.72,.30));float feather=smoothstep(.0,.12,q.x-.36)*smoothstep(.36,.0,abs(e.y+e.x*.45));
  q+=vec2(sin(uT*1.3+q.x*14.),cos(uT*1.7+q.x*17.))*.0011*feather*(.4+.6*n(vec2(uT*.5,2.)));
  vec3 c=texture(uA,q).rgb;float s=smoothstep(-.35,.35,uLit*1.7-.55+(q.x-.5)*.9-(q.y-.5)*.25);
  float leaf=smoothstep(.34,.62,f3(q*vec2(3.4,4.6)+vec2(uT*.045,uT*.02)));
  vec3 cold=vec3(dot(c,vec3(.3,.6,.1)))*vec3(.36,.47,.68);
  c=mix(cold,c*mix(.72,1.10,leaf),s);c+=vec3(1.,.72,.42)*specks(p*vec2(uAspect,1.)*.7,uT*.35)*.30*s;
  o=vec4(c,1);}`,
};

export function program(gl, fragment) {
  const make = (type, text) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const id = gl.createProgram();
  gl.attachShader(id, make(gl.VERTEX_SHADER, vertex));
  gl.attachShader(id, make(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(id);
  gl.useProgram(id);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(id, "a");
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const seen = {};
  return (name, ...v) => {
    const at = (seen[name] ??= gl.getUniformLocation(id, name));
    if (at && v.length) gl[`uniform${v.length}f`](at, ...v);
    return at;
  };
}
async function picture(url) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
export async function texture(gl, unit, url, name, set) {
  return upload(gl, unit, await picture(url), name, set);
}
function upload(gl, unit, image, name, set) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.deleteTexture(gl.getParameter(gl.TEXTURE_BINDING_2D)); // The picture that this one replaces.
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  for (const [k, v] of [
    ["WRAP_S", "CLAMP_TO_EDGE"],
    ["WRAP_T", "CLAMP_TO_EDGE"],
    ["MIN_FILTER", "LINEAR"],
    ["MAG_FILTER", "LINEAR"],
  ])
    gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[v]);
  gl.uniform1i(set(name), unit);
  return image;
}
/** How much of a picture shows when it covers a box, keeping one point of it in view. */
export function cover(boxAspect, imageAspect, [fx, fy], slack = 1.03) {
  const w = Math.min(1, boxAspect / imageAspect) / slack,
    h = Math.min(1, imageAspect / boxAspect) / slack;
  const keep = (f, s) => Math.max(0, Math.min(1 - s, f - s / 2));
  return [keep(fx, w), keep(fy, h), w, h];
}
/** Runs draw(time, dt) while the element is on screen, and once whenever its size changes. */
export function run(element, canvas, draw, scale = 1.5) {
  let raf = 0,
    on = false,
    last = 0,
    time = 20;
  const size = () => {
    const k = Math.min(devicePixelRatio, scale);
    const w = Math.round(canvas.clientWidth * k),
      h = Math.round(canvas.clientHeight * k);
    if (w && h && (canvas.width !== w || canvas.height !== h)) {
      canvas.width = w;
      canvas.height = h;
    }
  };
  const step = (now) => {
    raf = 0;
    const dt = since(now, last);
    last = now;
    if (!calm.matches) time += dt;
    if (canvas.width && canvas.clientWidth) draw(time, dt);
    if (on && !calm.matches) raf = requestAnimationFrame(step);
  };
  const wake = () => {
    if (on && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(step);
    }
  };
  new ResizeObserver(() => {
    size();
    wake();
  }).observe(canvas);
  new IntersectionObserver(
    ([e]) => {
      on = e.isIntersecting;
      wake();
    },
    { rootMargin: "60px" },
  ).observe(element);
  return {
    wake,
    frame: (t, dt = 0) => {
      size();
      time = t;
      draw(t, dt);
    },
  };
}
export async function plate(element, kind, sources, update, canvas = element.querySelector("canvas")) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return;
  const set = program(gl, common + shaders[kind]);
  let aspect;
  /** Puts these pictures in, all at once. */
  const show = async (sources) => {
    const images = await Promise.all(Object.values(sources).map(picture));
    Object.keys(sources).forEach((name, i) => upload(gl, i, images[i], name, set));
    aspect = images[0].naturalWidth / images[0].naturalHeight;
  };
  await show(sources);
  const view = {
    focus: [0.5, 0.5],
    light: [0.5, 0.5],
    lit: 1,
    tilt: [0, 0],
    slack: 1.03,
    box: [0, 0, 1, 1],
    more: {},
  };
  const loop = run(element, canvas, (t, dt) => {
    const a = canvas.width / canvas.height;
    view.wide = a > 1;
    update?.(view, t, dt);
    view.box = cover(a, aspect, view.focus, view.slack);
    gl.viewport(0, 0, canvas.width, canvas.height);
    set("uOff", view.box[0], view.box[1]);
    set("uSize", view.box[2], view.box[3]);
    set("uAspect", a);
    set("uT", t % 1000);
    set("uTilt", ...view.tilt);
    set("uLight", ...view.light);
    set("uLit", view.lit);
    for (const k in view.more) set(k, ...[view.more[k]].flat());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
  element.classList.add("live");
  canvas.addEventListener("webglcontextlost", () => element.classList.remove("live")); // Back to the still picture.
  return Object.assign(loop, { view, show });
}
/** The pointer as 0..1 inside an element, with how long ago it last moved. */
export function pointer(element, target = element) {
  const at = { x: 0.5, y: 0.5, used: false, last: -1e9 };
  const move = (e) => {
    const b = element.getBoundingClientRect();
    at.x = (e.clientX - b.left) / b.width;
    at.y = (e.clientY - b.top) / b.height;
    at.used = true;
    at.last = performance.now();
    at.wake?.();
  };
  target.addEventListener("pointermove", move);
  target.addEventListener("pointerdown", move);
  return at;
}
/** Seconds since the last frame. On a busy page a frame can carry a time from before the last one, so never less than zero. */
export const since = (now, last) => Math.max(0, Math.min(0.05, (now - last) / 1000 || 0));
export const ease = (from, to, dt, speed = 6) => from + (to - from) * (1 - Math.exp(-dt * speed));

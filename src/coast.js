// Florida as a model: the land stands above the water, and each stretch of coast has a column with its dives.
import * as T from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { run, pointer, ease } from "./plate.js";
import { column, label, placesIn } from "./columns.js";

// The map is 800 by 1000. The model is 1.6 by 2, with the middle of the map at the origin.
const across = (x) => (x - 400) / 500,
  TALLEST = 0.62;

const noise = `float h(vec2 v){v=fract(v*vec2(123.34,456.21));v+=dot(v,v+45.32);return fract(v.x*v.y);}
float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f3(vec2 v){return n(v)*.55+n(v*2.1+7.)*.3+n(v*4.3+3.)*.15;}
float edge(vec3 s){return smoothstep(.80,.52,abs(s.x+.06))*smoothstep(1.02,.70,abs(s.z));}`;
const vertexShader = `varying vec3 s,w;void main(){w=normalize(mat3(modelMatrix)*normal);s=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(s,1.);}`;

export function coast(stage) {
  const canvas = document.createElement("canvas");
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(24, 1, 0.1, 50);

  // How close the shore is, from ever smaller copies of the land.
  const outline = stage.querySelector("path").getAttribute("d");
  const drawn = Object.assign(document.createElement("canvas"), { width: 512, height: 512 });
  const pen = drawn.getContext("2d");
  pen.scale(512 / 800, 512 / 1000);
  pen.fillStyle = "#fff";
  pen.fill(new Path2D(outline));
  const land = new T.CanvasTexture(drawn);
  land.minFilter = T.LinearMipmapLinearFilter;
  land.flipY = false;

  const list = placesIn(stage.querySelector("ul"));
  const uniforms = {
    land: { value: land },
    t: { value: 0 },
    spots: { value: list.places.map(() => new T.Vector3()) },
  };
  const material = (fragmentShader) =>
    new T.ShaderMaterial({ uniforms, transparent: true, vertexShader, fragmentShader: noise + fragmentShader });

  const shapes = new SVGLoader()
    .parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${outline}"/></svg>`)
    .paths.flatMap((path) => path.toShapes());
  const solid = new T.ExtrudeGeometry(shapes, {
    depth: 11,
    bevelThickness: 5,
    bevelSize: 1.5,
    bevelSegments: 3,
    curveSegments: 1,
  });
  // The map's y goes down the page, which is toward the camera here. The mirror turns the faces around, so both sides are drawn.
  solid.applyMatrix4(new T.Matrix4().set(0.002, 0, 0, -0.8, 0, 0, 0.002, 0.008, 0, 0.002, 0, -1, 0, 0, 0, 1));
  solid.computeVertexNormals();
  const ground = material(`varying vec3 s,w;
    void main(){vec3 N=normalize(w);if(N.y<-.2)N=-N;float a=f3(s.xz*9.),b=f3(s.xz*34.+4.);
    float up=smoothstep(.5,.95,N.y);vec2 g=vec2(f3(s.xz*22.+vec2(.05,0.))-f3(s.xz*22.-vec2(.05,0.)),f3(s.xz*22.+vec2(0.,.05))-f3(s.xz*22.-vec2(0.,.05)));
    N=normalize(N+vec3(-g.x,0.,-g.y)*.9*up);float l=max(dot(N,normalize(vec3(.55,.62,.35))),0.);
    vec3 c=mix(vec3(.20,.44,.36),vec3(.42,.62,.44),a);c=mix(c,vec3(.52,.58,.44),smoothstep(.55,.8,b)*.4);c=mix(vec3(.86,.80,.64),c,up);
    gl_FragColor=vec4(c*(.36+1.0*l),edge(s));}`);
  ground.side = T.DoubleSide;
  scene.add(new T.Mesh(solid, ground));

  const sea = new T.PlaneGeometry(1.8, 2.2).rotateX(-Math.PI / 2);
  scene.add(
    new T.Mesh(
      sea,
      material(`uniform sampler2D land;uniform float t;uniform vec3 spots[${list.places.length}];varying vec3 s,w;
    void main(){vec2 u=vec2(s.x/1.6+.5,s.z/2.+.5);
    float shore=0.;for(int i=2;i<7;i++)shore+=textureLod(land,u,float(i)).r*.2;
    vec3 c=mix(vec3(.010,.155,.225),vec3(.05,.47,.52),smoothstep(.02,.42,shore));c=mix(c,vec3(.42,.80,.76),smoothstep(.40,.72,shore)*.7);
    vec2 q=s.xz*vec2(16.,22.);float ca=pow(1.-abs(2.*f3(q+vec2(t*.20,-t*.16))-1.),8.);c+=vec3(.25,.55,.58)*ca*(.05+.45*smoothstep(.05,.5,shore));
    float sh=pow(n(s.xz*vec2(40.,70.)+vec2(t*.6,t*.4))*n(s.xz*vec2(55.,48.)-vec2(t*.5,-t*.3)),3.);c+=vec3(.7,.9,.95)*sh*.16;
    for(int i=0;i<${list.places.length};i++){float d=length(s.xz-spots[i].xy),k=spots[i].z;if(k>.004){
      c+=vec3(.45,.92,.96)*exp(-d*d*900.)*.55*min(1.,.3+k);float r=fract(t*.22+float(i)*.37);c+=vec3(.55,.9,.95)*exp(-pow((d-r*(.03+.13*sqrt(k)))*150.,2.))*(1.-r)*.5;}}
    gl_FragColor=vec4(c,edge(s));}`),
    ),
  );
  list.places.forEach((place, i) => {
    const [x, z] = [place.el.style.left, place.el.style.top].map((part) => parseFloat(part) / 100);
    place.foot = new T.Vector3(across(x * 800), 0, z * 2 - 1);
    place.bar = column(0.011);
    place.bar.position.copy(place.foot);
    place.count = place.name.querySelector("b");
    uniforms.spots.value[i].set(place.foot.x, place.foot.z, 0);
    scene.add(place.bar);
  });

  const at = pointer(stage),
    lean = [0, 0],
    v = new T.Vector3();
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
        camera.updateProjectionMatrix();
        for (const place of list.places) place.w = place.h = undefined;
      }
      lean[0] = ease(lean[0], at.used ? at.x - 0.5 : 0, dt, 3);
      lean[1] = ease(lean[1], at.used ? at.y - 0.5 : 0, dt, 3);
      const turn = 0.07 + lean[0] * 0.3,
        rise = 0.9 - lean[1] * 0.14,
        far = 4.7;
      camera.position.set(
        Math.sin(turn) * Math.cos(rise) * far,
        Math.sin(rise) * far,
        Math.cos(turn) * Math.cos(rise) * far,
      );
      camera.lookAt(-0.06, 0.05, 0.02);
      list.grow(dt);
      list.places.forEach((place, i) => {
        place.bar.visible = place.now > 0.002;
        place.bar.scale.set(1, Math.max(0.012, place.now * TALLEST), 1);
        uniforms.spots.value[i].z = place.now;
      });
      uniforms.t.value = time;
      renderer.render(scene, camera);
      label(
        list.places.map((place) => {
          v.copy(place.foot).project(camera);
          return { place, seen: true, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
        }),
        w,
        h,
        [(_, high) => [14, -high / 2], (_, high) => [14, 2], (_, high) => [14, -high - 2]],
      );
    },
    2,
  );
  stage.prepend(canvas);
  stage.classList.add("live");
  canvas.addEventListener("webglcontextlost", () => stage.classList.remove("live"));
  loop.wake();
  return {
    year(year) {
      list.pick(year);
      for (const place of list.places) place.w = place.h = undefined;
      loop.wake();
    },
  };
}

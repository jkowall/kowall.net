// The background of the dives page is one dive: a diver under the surface at the top, dark water behind the numbers, and a reef at the bottom.
// Scrolling is the descent. The pointer carries a light, which brings the colors of the reef back.
import { program, texture, run, pointer, ease, calm, common } from "./plate.js";

const water = `
uniform sampler2D uR;uniform float uReef,uDown,uEnd,uHigh;uniform vec2 uCrop;
void main(){
  float page=p.y+uDown;                                                  // How far down the page, in windows.
  float deep=smoothstep(.0,2.2,page);
  vec3 c=mix(vec3(.010,.255,.430),vec3(.012,.130,.180),deep);
  c*=1.-.28*smoothstep(.2,1.,p.y)*deep;
  // The surface and the diver, a little slower than the page.
  float ya=(p.y+uDown*.82)/uHigh;
  if(ya<1.){
    vec2 uv=vec2(uCrop.x+p.x*uCrop.y,ya),q=uv;float top=smoothstep(.34,.02,uv.y);
    q+=vec2(f3(uv*vec2(11.,30.)+vec2(uT*.30,uT*.42))-.5,f3(uv*vec2(11.,30.)+vec2(9.-uT*.26,uT*.36))-.5)*vec2(.016,.022)*top;
    vec2 e=(uv-vec2(.79,.58))/vec2(.24,.34);q+=vec2(sin(uT*.42)*.0022,sin(uT*.8)*.0042)*smoothstep(1.,.45,length(e));
    c=mix(texture(uA,q).rgb,c,smoothstep(.70,1.,ya));}
  // Shafts of sun that reach past the picture and fade with depth.
  vec2 s=vec2((p.x-.62)*uAspect,page+.25);float an=atan(s.x,s.y);
  float ray=pow(n(vec2(an*13.+uT*.06,uT*.10)),2.2)*n(vec2(an*33.-uT*.05,4.+uT*.05));
  c+=vec3(.20,.50,.62)*ray*smoothstep(3.4,.1,page)*.34;
  // The reef. Its picture has a surface and a diver of its own, which the depth picture takes out.
  vec2 L=(p-uLight)*vec2(uAspect,1.);float r=length(L),lamp=smoothstep(.46,.05,r+.02*sin(atan(L.y,L.x)*3.))*uLit;
  float yr=1.-(uEnd-page)/uHigh;
  if(yr>.25&&uReef>0.){
    vec2 q=vec2(uCrop.x*uX+p.x*uCrop.y,yr);float d=texture(uD,q).r;
    q.x+=sin(uT*.75+q.x*11.+q.y*5.)*.0021*smoothstep(.40,.62,d)*smoothstep(.45,.62,q.y);d=texture(uD,q).r;
    float ca=pow(1.-abs(2.*f3(q*vec2(26.,40.)*(1.-.4*d)+vec2(uT*.22,-uT*.18))-1.),9.);
    vec3 dim=texture(uB,q).rgb,lit=texture(uR,q).rgb;
    vec3 reef=mix(dim*(1.+ca*.55),lit*(1.+ca*.12),max(lamp,.50));
    c=mix(c,reef,max(smoothstep(.31,.40,d)*smoothstep(.27,.5,yr),smoothstep(.66,.92,yr)));}
  c+=vec3(.55,.74,.74)*exp(-r*r*16.)*.10*uLit;
  float sp=specks(vec2(p.x*uAspect,p.y+uDown*.35),uT);c+=vec3(.75,.92,.95)*sp*(.13+.5*exp(-r*r*9.)*uLit);
  o=vec4(c+(h(p*917.)-.5)/160.,1);}`;

export async function descent(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) return;
  const set = program(gl, common + water);
  await texture(gl, 0, "/img/bailout-water.jpg", "uA", set);
  const at = pointer(canvas, window),
    light = [0.5, 0.5];
  let lit = 0,
    reef = 0;
  const loop = run(
    canvas,
    canvas,
    (t, dt) => {
      const high = canvas.clientHeight,
        a = canvas.clientWidth / high,
        // On a phone the pictures are not as tall as the window, so that the whole diver fits.
        tall = Math.max(a / (16 / 9), a < 1 ? 0.64 : 1),
        wide = a / (16 / 9) / tall;
      gl.viewport(0, 0, canvas.width, canvas.height);
      const mouse = at.used && matchMedia("(hover: hover)").matches;
      light[0] = mouse ? ease(light[0], at.x, dt, 8) : 0.5 + 0.3 * Math.sin(t * 0.23);
      light[1] = mouse ? ease(light[1], at.y, dt, 8) : 0.72 + 0.08 * Math.sin(t * 0.37);
      const bottom = document.documentElement.scrollHeight - scrollY < high * 1.9;
      lit = ease(lit, bottom || mouse ? 1 : 0, dt, 2.5);
      set("uT", t % 1000);
      set("uAspect", a);
      set("uDown", scrollY / high);
      set("uEnd", document.documentElement.scrollHeight / high);
      set("uHigh", tall);
      set("uCrop", (1 - wide) * (a < 1 ? 0.97 : 0.5), wide);
      set("uX", a < 1 ? 0.9 : 1);
      set("uLight", ...light);
      set("uLit", lit);
      set("uReef", reef);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    1.25,
  );
  // With motion turned off nothing drifts, but the picture still has to follow the page.
  const still = () => calm.matches && loop.wake();
  addEventListener("scroll", still, { passive: true });
  new ResizeObserver(still).observe(document.body);
  const root = document.documentElement;
  root.classList.add("deep");
  canvas.addEventListener("webglcontextlost", () => root.classList.remove("deep"));
  loop.wake();
  // The reef is at the bottom, so it comes after the top is showing.
  await Promise.all([
    texture(gl, 1, "/img/reef.webp", "uB", set),
    texture(gl, 2, "/img/reef-lit.webp", "uR", set),
    texture(gl, 3, "/img/reef-depth.jpg", "uD", set),
  ]);
  reef = 1;
  loop.wake();
}

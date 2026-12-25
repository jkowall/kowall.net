// What the globe and the Florida coast share: a glowing column for each place, as tall as its dives, and names that keep out of each other's way.
import * as T from "three";
import { calm, ease } from "./plate.js";

/** Reads the places from the list in the page. Each has its element, its dives by year, and the height it is heading for. */
export function placesIn(list) {
  const places = [...list.children].map((el) => {
    const years = JSON.parse(el.dataset.years);
    return { el, name: el.querySelector("span"), years, all: Object.values(years).reduce((a, b) => a + b, 0), now: 0 };
  });
  const pick = (year) => {
    for (const p of places) p.dives = year ? (p.years[year] ?? 0) : p.all;
    const most = Math.max(...places.map((p) => p.dives), 1);
    for (const p of places) {
      p.goal = p.dives / most;
      if (calm.matches) p.now = p.goal;
    }
  };
  pick("");
  return { places, pick, grow: (dt) => places.forEach((p) => (p.now = ease(p.now, p.goal, dt, 4))) };
}

const glow = {
  transparent: true,
  depthWrite: false,
  vertexShader: `varying float up;varying vec3 n,v;void main(){up=position.y;n=normalize(normalMatrix*normal);vec4 s=modelViewMatrix*vec4(position,1.);v=normalize(-s.xyz);gl_Position=projectionMatrix*s;}`,
};
/** One column, one unit tall, standing on its origin. Scale y to set its height. */
export function column(radius) {
  const group = new T.Group();
  const tube = (r, fragmentShader, more) => {
    const shape = new T.CylinderGeometry(r, r, 1, 24, 1, false).translate(0, 0.5, 0);
    group.add(new T.Mesh(shape, new T.ShaderMaterial({ ...glow, ...more, fragmentShader })));
  };
  tube(
    radius,
    `varying float up;varying vec3 n,v;void main(){float f=max(dot(n,v),0.);gl_FragColor=vec4(mix(vec3(.38,.80,.84),vec3(1.,.97,.90),smoothstep(.0,.8,up))*(.62+.42*f),1.);}`,
    { transparent: false, depthWrite: true },
  );
  tube(
    radius * 3.2,
    `varying float up;varying vec3 n,v;void main(){float f=max(dot(n,v),0.);gl_FragColor=vec4(.50,.95,1.,pow(f,3.)*.32*(1.-up*.6));}`,
  );
  return group;
}

const SIDES = [
  (w, h) => [12, -h / 2],
  (w, h) => [-w - 12, -h / 2],
  (w, h) => [-w / 2, -h - 12],
  (w, h) => [-w / 2, 12],
  (w, h) => [12, 6],
  (w, h) => [-w - 12, 6],
];
/** Puts each name next to its place, the biggest first, and hides a name that has no room. spots: [{ place, x, y, seen }] in pixels. */
export function label(spots, width, height, sides = SIDES) {
  const taken = [];
  for (const { place, x, y, seen } of spots.toSorted((a, b) => b.place.dives - a.place.dives)) {
    const { name } = place;
    place.w ??= name.offsetWidth;
    place.h ??= name.offsetHeight;
    const fits = (side) => {
      const [dx, dy] = sides[side](place.w, place.h);
      const box = [x + dx, y + dy, x + dx + place.w, y + dy + place.h];
      if (box[0] < 6 || box[1] < 6 || box[2] > width - 6 || box[3] > height - 6) return;
      if (taken.some((t) => box[0] < t[2] + 6 && t[0] < box[2] + 6 && box[1] < t[3] + 2 && t[1] < box[3] + 2)) return;
      return box;
    };
    // The side it already has comes first, so that names don't jump around while the globe turns.
    const order = [place.side ?? 0, ...sides.keys()];
    const side = seen && place.dives ? order.find(fits) : undefined;
    name.style.opacity = side === undefined ? 0 : 1;
    if (side === undefined) continue;
    place.side = side;
    const box = fits(side);
    taken.push(box);
    name.style.transform = `translate(${box[0].toFixed(1)}px,${box[1].toFixed(1)}px)`;
  }
}

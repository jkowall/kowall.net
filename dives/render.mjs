// render(log, trips, page) puts the charts, the maps, and the tables of src/dives.json, and the trips of
// src/liveaboards.json, into src/dives.html. build.mjs calls it.
import { FLORIDA, WORLD } from "./land.mjs";

export const UNKNOWN = "Area not recorded";

// Rounded points just off each town. They say which stretch of coast an area is, and are never the position of a dive.
const POINTS = {
  "Hobe Sound": [27.07, -80.05],
  Jupiter: [26.93, -80.02],
  "Palm Beach": [26.71, -79.99],
  "Boynton Beach": [26.53, -80.02],
  "Deerfield Beach and Boca Raton": [26.33, -80.05],
  "Fort Lauderdale and Pompano Beach": [26.17, -80.07],
  Miami: [25.76, -80.09],
  "Key Largo": [25.06, -80.36],
  Islamorada: [24.9, -80.57],
};

// Where each country goes on the world map, and the side its name goes on, so that neighbors don't collide.
const COUNTRIES = {
  Belize: [17.2, -88, "left low"],
  Colombia: [4, -81.6, "below"],
  Dominica: [15.5, -61.4, "right"],
  Egypt: [25.5, 34.9, "right"],
  Florida: [26.3, -80, "above"],
  Honduras: [16.3, -86.5, "below"],
  Indonesia: [-5, 124, "below"],
  Mexico: [20.4, -87, "left high"],
  Palau: [7.2, 134.3, "right"],
  "Papua New Guinea": [-5.2, 150.1, "above"],
  Philippines: [10, 122, "above"],
};

// Two names are too long for the map on a phone. The table has them in full.
const SHORT = {
  "Deerfield Beach and Boca Raton": "Deerfield, Boca Raton",
  "Fort Lauderdale and Pompano Beach": "Fort Lauderdale, Pompano",
};

const dives = (n) => `${n} ${n === 1 ? "dive" : "dives"}`;
const percent = (part) => `${(part * 100).toFixed(1)}%`;

const years = (a) => `data-years='${JSON.stringify(a.byYear)}'`;
const most = (view) => Math.max(...view.areas.filter((a) => a.area !== UNKNOWN).map((a) => a.dives));
const size = (a, view) => `--size:${Math.sqrt(a.dives / most(view)).toFixed(4)}`;

function pointOf(points, area) {
  if (!points[area]) throw new Error(`dives/render.mjs has no point on the map for "${area}"`);
  return points[area];
}

function chart(view) {
  const top = Math.max(...Object.values(view.byYear));
  return Object.entries(view.byYear)
    .map(([year, all]) => {
      const loop = view.rebreatherByYear[year];
      const part = (n, name) =>
        n
          ? `<i class="${name}" aria-hidden="true" style="--part:${(n / top).toFixed(4)}">${name === "loop" ? n : ""}</i>`
          : "";
      return (
        `<li><button type="button" data-year="${year}" aria-pressed="false">` +
        `<small class="vh">${year}: ${dives(all)}, ${loop} on a rebreather</small><b aria-hidden="true">${all}</b>` +
        `${part(all - loop, "open-circuit")}${part(loop, "loop")}<span aria-hidden="true">${year}</span></button></li>`
      );
    })
    .join("");
}

function coast(view) {
  return view.areas
    .filter((a) => a.area !== UNKNOWN)
    .map((a) => {
      const [lat, lon] = pointOf(POINTS, a.area);
      const x = ((lon + 80.75) * Math.cos((26 * Math.PI) / 180)) / 1.96;
      return (
        `<li style="left:${percent(x)};top:${percent((27.2 - lat) / 2.45)};${size(a, view)}" ${years(a)}>` +
        `<i></i><span><b>${a.dives}</b> ${SHORT[a.area] ?? a.area}</span></li>`
      );
    })
    .join("");
}

// The names and numbers are in the list next to the chart, so the map is a picture to a screen reader.
function world(view) {
  return view.areas
    .filter((a) => a.area !== UNKNOWN)
    .map((a) => {
      const [lat, lon, side] = pointOf(COUNTRIES, a.area);
      return (
        `<li class="${side}" data-at="${lat},${lon}" style="left:${percent((lon + 120) / 290)};top:${percent((52 - lat) / 80)};${size(a, view)}" ${years(a)}>` +
        `<i></i><span>${a.area}</span></li>`
      );
    })
    .join("");
}

const list = (view) =>
  view.areas
    .map((a) => `<li style="${size(a, view)}" ${years(a)}><span>${a.area}</span><b>${a.dives}</b><i></i></li>`)
    .join("");

function table(view, total) {
  const all = Object.keys(view.byYear);
  const row = (name, a) =>
    `<tr><th scope="row">${name}</th>${all.map((y) => `<td>${a.byYear[y] ?? 0}</td>`).join("")}` +
    `<td>${a.dives}</td><td>${a.rebreather}</td><td>${a.days}</td><td>${a.hours}</td></tr>`;
  const head = ["Area", ...all, "Dives", "Rebreather", "Days", "Hours"]
    .map((h) => `<th scope="col">${h}</th>`)
    .join("");
  return (
    `<thead><tr>${head}</tr></thead><tbody>${view.areas.map((a) => row(a.area, a)).join("")}</tbody>` +
    `<tfoot>${row(total, view)}</tfoot>`
  );
}

// Newest first, as in the file.
const boats = (trips) =>
  trips.map((t) => `<li><span>${t.year}</span><a href="${t.url}">${t.boat}</a><small>${t.place}</small></li>`).join("");

export function render(log, trips, page) {
  const unknown = log.areas.find((a) => a.area === UNKNOWN) ?? { dives: 0, byYear: {} };
  const parts = {
    chart: () => chart(log),
    coast: () => FLORIDA,
    map: () => coast(log),
    table: () => table(log, "All of Florida"),
    unknown: () => `<span ${years(unknown)}><b>${unknown.dives}</b></span>`,
    days: () => log.days,
    hours: () => log.hours,
    "world-chart": () => chart(log.world),
    "world-land": () => WORLD,
    "world-map": () => world(log.world),
    "world-list": () => list(log.world),
    "world-table": () => table(log.world, "Everywhere"),
    "world-dives": () => log.world.dives,
    "world-days": () => log.world.days,
    "world-hours": () => log.world.hours,
    "world-rebreather": () => log.world.rebreather,
    "boat-trips": () => trips.length,
    boats: () => new Set(trips.map((t) => t.boat)).size,
    "boats-since": () => Math.min(...trips.map((t) => t.year)),
    "boat-list": () => boats(trips),
    through: () => log.through,
  };
  return page.replace(/<!--([\w-]+)-->/g, (mark, name) => (parts[name] ? parts[name]() : mark));
}

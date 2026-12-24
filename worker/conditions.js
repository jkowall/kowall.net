// GET /conditions.json: water temperature, waves and tide off South Florida, from NOAA.
// No database. Cloudflare's cache holds a fresh copy for ten minutes, and the last good readings for a week.
const BUOY = { place: "Hollywood Beach buoy", url: "https://www.ndbc.noaa.gov/station_page.php?station=41122" };
const PIER = { place: "Lake Worth Pier", url: "https://tidesandcurrents.noaa.gov/stationhome.html?id=8722670" };
const INLET = { place: "Pompano Beach", url: "https://tidesandcurrents.noaa.gov/stationhome.html?id=8722862" };
const BUOY_DATA = "https://www.ndbc.noaa.gov/data/realtime2/41122.txt";
const SHORE_DATA = "https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?units=metric&time_zone=gmt&format=json";
const HOUR = 36e5,
  LATE = 3 * HOUR;

const utc = (t) => new Date(t.replace(" ", "T") + "Z").toISOString();
const number = (v) => (v === undefined || v === "" || v === "MM" || !Number.isFinite(+v) ? null : +v);

/** The newest of each kind in the buoy's file. It can send waves and temperature on different lines. */
export function buoy(text) {
  const lines = text.split("\n"),
    names = lines[0].replace("#", "").trim().split(/\s+/);
  if (!names.includes("WVHT") || !names.includes("WTMP")) throw new Error("The buoy's file has a new format");
  let water = null,
    waves = null;
  for (const line of lines.slice(1)) {
    const cells = line.trim().split(/\s+/),
      get = (name) => cells[names.indexOf(name)];
    if (line[0] === "#" || cells.length < names.length) continue; // A heading, or where the download was cut.
    const at = utc(`${get("YY")}-${get("MM")}-${get("DD")} ${get("hh")}:${get("mm")}`),
      c = number(get("WTMP")),
      m = number(get("WVHT"));
    if (!water && c !== null) water = { c, at, ...BUOY };
    if (!waves && m !== null) waves = { m, s: number(get("DPD")), at, ...BUOY };
    if (water && waves) break;
  }
  return { water, waves };
}
export function pierWater(json) {
  if (json.error) throw new Error(json.error.message);
  const last = json.data.filter((r) => number(r.v) !== null).at(-1);
  return last ? { c: +last.v, at: utc(last.t), ...PIER } : null;
}
export function inletTide(json) {
  if (json.error) throw new Error(json.error.message);
  return { marks: json.predictions.map((p) => ({ at: utc(p.t), m: +p.v, high: p.type === "H" })), ...INLET };
}

async function get(url, read) {
  const answer = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!answer.ok) throw new Error(`${new URL(url).host} answered ${answer.status}`);
  return read(answer);
}
/** The newest few days of the buoy's 45 day file. */
async function top(answer) {
  const reader = answer.body.getReader(),
    decode = new TextDecoder();
  let text = "";
  while (text.length < 16384) {
    const { done, value } = await reader.read();
    if (done) return text;
    text += decode.decode(value, { stream: true });
  }
  reader.cancel().catch(() => {});
  return text;
}

/** Asks NOAA for everything. Whatever fails is filled in from `last` and marked `down`. */
export async function read(now = Date.now(), last = {}) {
  const from = new Date(now - 24 * HOUR).toISOString().slice(0, 10).replaceAll("-", ""),
    json = (answer) => answer.json();
  const [sea, shore, tide] = await Promise.allSettled([
    get(BUOY_DATA, top).then(buoy),
    get(`${SHORE_DATA}&station=8722670&product=water_temperature&interval=h&range=24`, json).then(pierWater),
    get(
      `${SHORE_DATA}&station=8722862&product=predictions&datum=MLLW&interval=hilo&begin_date=${from}&range=192`,
      json,
    ).then(inletTide), // A week ahead, so the tide outlasts an outage.
  ]);
  for (const r of [sea, shore, tide]) if (r.status === "rejected") console.warn("Conditions:", r.reason?.message);
  const at = (r) => (r?.at ? Date.parse(r.at) : -Infinity),
    newest = (...all) => all.sort((a, b) => at(b) - at(a))[0];
  // The buoy is out where the reefs are, so the pier only steps in when the buoy is late.
  const offshore = sea.value?.water,
    water = now - at(offshore) < LATE ? offshore : newest(offshore, shore.value, last.water);
  const mark = (reading, ok) => ({ ...reading, down: !ok });
  return {
    checked: new Date(now).toISOString(),
    water: mark(water, sea.value || shore.value),
    waves: mark(newest(sea.value?.waves, last.waves), sea.value),
    tide: mark(tide.value ?? last.tide, tide.value),
  };
}

export async function conditions(request, ctx) {
  if (request.method !== "GET" && request.method !== "HEAD")
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const cache = caches.default,
    key = (name) => new URL(`/conditions.json/${name}`, request.url).href;
  const send = (body, seconds) =>
    new Response(body, {
      headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${seconds}` },
    });
  const fresh = await cache.match(key("fresh"));
  if (fresh) return send(await fresh.text(), 60);
  const last = await cache
    .match(key("last"))
    .then((r) => r?.json())
    .catch(() => null);
  const now = await read(Date.now(), last ?? {}),
    body = JSON.stringify(now),
    failed = now.water.down || now.waves.down || now.tide.down;
  ctx.waitUntil(
    Promise.all([
      cache.put(key("fresh"), send(body, failed ? 60 : 600)),
      cache.put(key("last"), send(body, 7 * 86400)),
    ]),
  );
  return send(body, 60);
}

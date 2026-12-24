// The water off South Florida right now, from NOAA: temperature, waves and tide.
// `describe` turns the readings into words. It needs no page and no network, so every state can be tested.
const HOUR = 36e5,
  LATE = 3 * HOUR,
  GONE = 24 * HOUR,
  FEET = 3.28084;
const BUOY = "https://www.ndbc.noaa.gov/station_page.php?station=41122",
  INLET = "https://tidesandcurrents.noaa.gov/stationhome.html?id=8722862";

const local = (t, options) => new Date(t).toLocaleString("en-US", { timeZone: "America/New_York", ...options });
const clock = (t, zone) =>
  local(t, { hour: "numeric", minute: "2-digit", timeZoneName: zone }).replace(/\s/g, "\u00a0"); // So a time never breaks across lines.
const day = (t) => local(t, { month: "short", day: "numeric" });
const when = (t, now) => (day(t) === day(now) ? "" : `${day(t)}, `) + clock(t, "short");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
export function ago(ms) {
  const m = Math.max(0, Math.round(ms / 6e4));
  return m < 1 ? "just now" : m < 60 ? `${plural(m, "minute")} ago` : `${plural(Math.round(m / 60), "hour")} ago`;
}

const none = (note, url) => ({ state: "none", value: "No reading", more: "", note, url });
const DOWN = "NOAA isn't answering right now.";

/** A measured value: current, late but worth showing, or too old to show. */
function measured(r, now, quiet, [value, more] = []) {
  if (!r?.at) return none(r?.down === false ? quiet : DOWN, BUOY);
  const age = now - Date.parse(r.at),
    at = when(r.at, now);
  if (age > GONE) return none(`${r.place}: nothing since ${at}.`, r.url);
  if (age > LATE)
    return { state: "old", value, more, note: `Old reading. ${r.place}, ${ago(age)} (${at}).`, url: r.url };
  return {
    state: "ok",
    value,
    more,
    note: `${r.place}, ${ago(age)}.${r.down ? " I can't get a newer one right now." : ""}`,
    url: r.url,
  };
}
/** Between a predicted high and low, the tide follows half a cosine: the usual way to read a tide table. */
function turning(r, now) {
  if (!r?.marks) return none(DOWN, INLET);
  const i = r.marks.findIndex((m) => Date.parse(m.at) > now);
  if (i < 1) return none("I have no tide predictions for today.", r.url);
  const [a, b, next] = r.marks.slice(i - 1, i + 2),
    part = (now - Date.parse(a.at)) / (Date.parse(b.at) - Date.parse(a.at));
  const feet = (a.m + ((b.m - a.m) * (1 - Math.cos(Math.PI * part))) / 2) * FEET,
    turn = (m, zone) => `${m.high ? "high" : "low"} at ${clock(m.at, zone)}`;
  const soon = next ? `Next ${turn(b)}, then ${turn(next, "short")}` : `Next ${turn(b, "short")}`;
  return {
    state: "ok",
    part: b.high ? part : 1 + part,
    value: `${feet.toFixed(1).replace(/^-0\.0$/, "0.0")} ft`,
    more: b.high ? "and rising" : "and falling",
    note: `${soon}. Predicted for ${r.place}.`,
    url: r.url,
  };
}
export const describe = ({ water, waves, tide }, now) => ({
  water: measured(
    water,
    now,
    "The buoy hasn't sent a temperature lately.",
    water?.at && [`${Math.round(water.c * 1.8 + 32)}°F`, `${water.c.toFixed(1)}°C`],
  ),
  waves: measured(
    waves,
    now,
    "The buoy hasn't sent any waves lately.",
    waves?.at && [`${(waves.m * FEET).toFixed(1)} ft`, waves.s ? `every ${plural(Math.round(waves.s), "second")}` : ""],
  ),
  tide: turning(tide, now),
});

/** Holds the strip's place, and returns the function that fills it and keeps it current. On the live site, worker/conditions.js answers `url`. */
export function conditions(strip, url = "conditions.json") {
  const $ = (q, el = strip) => el.querySelector(q);
  let data = null,
    asked = 0;
  const write = () => {
    $("dl").hidden = !data;
    $(".instead").hidden = !!data;
    $(".instead span").hidden = false;
    if (!data) return;
    const is = describe(data, data.snapshot ? Date.parse(data.checked) : Date.now());
    $(".asof").hidden = !data.snapshot;
    $(".asof").textContent = `As of ${day(data.checked)}, ${clock(data.checked, "short")}`;
    for (const row of strip.querySelectorAll("[data-reading]")) {
      const r = is[row.dataset.reading],
        link = $("a", row),
        dot = $("circle", row);
      row.dataset.state = r.state;
      $("b", row).textContent = r.value;
      $("span", row).textContent = r.more;
      link.textContent = r.note;
      link.href = r.url;
      if (dot && r.part !== undefined) {
        dot.setAttribute("cx", 4 + r.part * 34);
        dot.setAttribute("cy", 13 + 9 * Math.cos(Math.PI * r.part));
      }
    }
  };
  const refresh = async () => {
    asked = Date.now();
    try {
      const answer = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (!answer.ok) throw new Error(`answered ${answer.status}`);
      data = await answer.json();
    } catch (e) {
      console.warn("Conditions:", e.message);
      for (const r of [data?.water, data?.waves]) if (r?.at) r.down = true;
    }
    write();
  };
  // The readings are taller than the sentence they replace. Without this, a jump from the menu lands in the wrong place.
  $("dl").hidden = false;
  $(".instead").hidden = true;
  for (const row of strip.querySelectorAll("[data-reading]")) {
    $("b", row).textContent = "\u00a0";
    const tide = row.dataset.reading === "tide";
    $("a", row).textContent = tide
      ? "Asking NOAA for the next high and low tide in Pompano Beach..."
      : "Asking NOAA...";
    $("a", row).href = tide ? INLET : BUOY;
  }
  const tick = () => {
    if (!document.hidden) Date.now() - asked > 6e5 ? refresh() : write();
  };
  return () => {
    setInterval(tick, 6e4);
    document.addEventListener("visibilitychange", tick);
    return refresh();
  };
}

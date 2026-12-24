import test from "node:test";
import assert from "node:assert/strict";
import { buoy, pierWater, inletTide, read } from "../../worker/conditions.js";
import { describe } from "../../src/conditions.js";

const H = 36e5,
  now = Date.parse("2026-12-24T19:20:00Z"),
  plain = (s) => s.replace(/\s/g, " ");
const file = `#YY  MM DD hh mm WDIR WSPD GST  WVHT   DPD   APD MWD   PRES  ATMP  WTMP  DEWP  VIS PTDY  TIDE
#yr  mo dy hr mn degT m/s  m/s     m   sec   sec degT   hPa  degC  degC  degC  nmi  hPa    ft
2026 12 24 18 56  MM   MM   MM    MM    MM    MM  MM     MM    MM  25.1    MM   MM   MM    MM
2026 12 24 18 26  MM   MM   MM   0.7     6   4.1  88     MM    MM  25.0    MM   MM   MM    MM
2026 12 24 17 5`;
const pier = {
  data: [
    { t: "2026-12-24 18:00", v: "24.4" },
    { t: "2026-12-24 19:00", v: "" },
  ],
};
const tides = {
  predictions: [
    ["2026-12-24 15:20", 0.8, "H"],
    ["2026-12-24 21:20", 0, "L"],
    ["2026-12-25 03:30", 0.7, "H"],
  ].map(([t, v, type]) => ({ t, v: String(v), type })),
};
const none = { error: { message: "No data was found." } };
/** NOAA, as far as the Worker can tell. A source that is left out doesn't answer. */
function noaa(t, sources) {
  t.mock.restoreAll();
  t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async (url) => {
    const it = sources[url.includes("ndbc") ? "buoy" : url.includes("water_temperature") ? "pier" : "tide"];
    if (it === undefined) throw new Error("no answer");
    return new Response(typeof it === "string" ? it : JSON.stringify(it));
  });
}
const all = { buoy: file, pier, tide: tides };

test("waves and temperature can come from different lines, and a cut line is skipped", () => {
  const r = buoy(file);
  assert.equal(r.water.c, 25.1);
  assert.equal(r.waves.m, 0.7);
  assert.equal(r.waves.at, "2026-12-24T18:26:00.000Z");
});
test("a new file format or a NOAA error is a failure, never a number", () => {
  assert.throws(() => buoy("<html>"));
  assert.throws(() => pierWater(none));
  assert.throws(() => inletTide(none));
});
test("everything is up", async (t) => {
  noaa(t, all);
  const d = describe(await read(now), now);
  assert.deepEqual(
    [d.water.value, d.waves.value, d.waves.more, d.tide.value, d.tide.more],
    ["77°F", "2.3 ft", "every 6 seconds", "0.7 ft", "and falling"],
  );
  assert.equal(d.water.note, "Hollywood Beach buoy, 24 minutes ago.");
  assert.equal(plain(d.tide.note), "Next low at 4:20 PM, then high at 10:30 PM EST. Predicted for Pompano Beach.");
});
test("the buoy is down: the pier gives the temperature, and the waves say why they're missing", async (t) => {
  noaa(t, { pier, tide: tides });
  const d = describe(await read(now), now);
  assert.equal(d.water.value, "76°F");
  assert.match(d.water.note, /^Lake Worth Pier, 1 hour ago/);
  assert.equal(d.waves.state, "none");
  assert.equal(d.waves.note, "NOAA isn't answering right now.");
});
test("the buoy answers without waves: that isn't called an outage", async (t) => {
  noaa(t, { ...all, buoy: file.replace("0.7 ", " MM ") });
  assert.equal(describe(await read(now), now).waves.note, "The buoy hasn't sent any waves lately.");
});
test("the buoy is late: a newer reading from the pier wins", async (t) => {
  noaa(t, { ...all, pier: { data: [{ t: "2026-12-25 00:00", v: "24" }] } });
  assert.match(describe(await read(now + 5 * H), now + 5 * H).water.note, /^Lake Worth Pier, 20 minutes ago/);
});
test("NOAA goes down: the last readings stay, then turn old, then go away. The tide carries on.", async (t) => {
  noaa(t, all);
  const last = await read(now);
  noaa(t, {});
  const later = async (h) => describe(await read(now + h * H, last), now + h * H);
  const soon = await later(1);
  assert.equal(soon.waves.state, "ok");
  assert.match(soon.waves.note, /I can't get a newer one right now\.$/);
  const old = await later(5);
  assert.equal(old.waves.state, "old");
  assert.equal(plain(old.waves.note), "Old reading. Hollywood Beach buoy, 6 hours ago (1:26 PM EST).");
  assert.equal(old.tide.state, "ok");
  const gone = await later(30);
  assert.equal(gone.waves.value, "No reading");
  assert.equal(plain(gone.waves.note), "Hollywood Beach buoy: nothing since Dec 24, 1:26 PM EST.");
  assert.equal(gone.tide.note, "I have no tide predictions for today.");
});
test("NOAA is down and nothing was kept", async (t) => {
  noaa(t, {});
  for (const last of [{}, await read(now)])
    for (const r of Object.values(describe(await read(now, last), now))) {
      assert.equal(r.state, "none");
      assert.equal(r.note, "NOAA isn't answering right now.");
    }
});
test("a tide just under zero isn't written as -0.0", async (t) => {
  noaa(t, {
    ...all,
    tide: {
      predictions: [
        { t: "2026-12-24 19:19", v: "-0.01", type: "L" },
        { t: "2026-12-25 01:00", v: "0.8", type: "H" },
      ],
    },
  });
  assert.equal(describe(await read(now), now).tide.value, "0.0 ft");
});

// The data files, and the code that turns them into HTML.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { render } from "../../activity/render.mjs";
import { render as renderDives } from "../../dives/render.mjs";
import { SHOWN, items } from "../../talks/talks.mjs";

const json = (file) => JSON.parse(fs.readFileSync(new URL(`../../${file}`, import.meta.url)));
const talk = { title: "A talk", venue: "A place", kind: "talk", date: "2026-01", url: "https://example.com/" };

test("talks come out newest first, whatever order the file is in", () => {
  const all = json("talks/talks.json");
  const { first, rest, total } = items(all);
  const dates = [...`${first}\n${rest}`.matchAll(/datetime="([^"]+)"/g)].map(([, date]) => date);
  assert.equal(total, all.length);
  assert.equal(dates.length, all.length);
  assert.equal(first.split("<li ").length - 1, SHOWN);
  assert.deepEqual(dates, dates.toSorted().reverse());
});

test("a talk's title can't add HTML to the page", () => {
  assert.match(items([{ ...talk, title: '<img src="x">' }]).first, /&lt;img src=&quot;x&quot;&gt;/);
});

test("a talk with a missing or wrong field stops the build, and says which one", () => {
  assert.throws(() => items([{ ...talk, url: undefined }]), /"A talk" has no url/);
  assert.throws(() => items([{ ...talk, date: "January" }]), /needs a date like/);
  assert.throws(() => items([{ ...talk, kind: "keynote" }]), /has kind "keynote"/);
  assert.throws(() => items([{ ...talk, url: "http://example.com/" }]), /needs an https link/);
});

test("past Jaeger years are exact, and the latest one is rounded down with a plus", () => {
  const html = render({
    jaeger: [
      { year: 2025, reviewed: 131, wrote: 12 },
      { year: 2026, reviewed: 294, wrote: 56 },
    ],
    opensearch: { discussed: 61 },
  });
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  assert.match(text, /2026 290\+ reviewed 50\+ written/);
  assert.match(text, /2025 131 reviewed 12 written/);
  assert.match(text, /merged more than 290 pull requests I reviewed and more than 50 I wrote/);
});

test("a new year joins the Jaeger counts once it has something to show", () => {
  const years = (reviewed) =>
    render({
      jaeger: [
        { year: 2026, reviewed: 294, wrote: 56 },
        { year: 2027, reviewed, wrote: 0 },
      ],
      opensearch: { discussed: 61 },
    }).includes("2027");
  assert.equal(years(3), false);
  assert.equal(years(14), true);
});

test("the dives add up, in Florida and around the world", () => {
  const log = json("src/dives.json");
  const sum = (values) => Object.values(values).reduce((total, n) => total + n, 0);
  for (const view of [log, log.world]) {
    for (const key of ["dives", "rebreather"]) assert.equal(sum(view.areas.map((area) => area[key])), view[key]);
    assert.equal(sum(view.byYear), view.dives);
    assert.equal(sum(view.rebreatherByYear), view.rebreather);
    for (const [year, n] of Object.entries(view.byYear)) {
      assert.equal(sum(view.areas.map((area) => area.byYear[year] ?? 0)), n, `the areas in ${year}`);
      assert.ok(view.rebreatherByYear[year] <= n, `rebreather dives in ${year}`);
    }
  }
  assert.equal(log.world.areas.find((area) => area.area === "Florida").dives, log.dives);
});

test("a dive area without a point on the map stops the build", () => {
  const log = json("src/dives.json");
  log.areas[0].area = "Atlantis";
  log.world.areas[0].area = "Lemuria";
  assert.throws(() => renderDives(log, [], "<!--map-->"), /no point on the map for "Atlantis"/);
  assert.throws(() => renderDives(log, [], "<!--world-map-->"), /no point on the map for "Lemuria"/);
});

test("the liveaboard trips are complete, newest first, and say only the year", () => {
  const trips = json("src/liveaboards.json");
  for (const trip of trips) {
    assert.deepEqual(Object.keys(trip), ["year", "boat", "place", "url"]);
    assert.ok(Number.isInteger(trip.year) && trip.boat && trip.place && trip.url.startsWith("https://"), trip.boat);
  }
  const years = trips.map((trip) => trip.year);
  assert.deepEqual(
    years,
    years.toSorted((a, b) => b - a),
  );
});

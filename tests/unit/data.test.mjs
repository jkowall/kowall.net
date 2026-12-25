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

test("the dive areas add up to the total", () => {
  const log = json("src/dives.json");
  for (const key of ["dives", "rebreather"])
    assert.equal(
      log.areas.reduce((sum, area) => sum + area[key], 0),
      log[key],
    );
  assert.equal(
    Object.values(log.byYear).reduce((sum, n) => sum + n, 0),
    log.dives,
  );
  assert.equal(
    Object.values(log.rebreatherByYear).reduce((sum, n) => sum + n, 0),
    log.rebreather,
  );
  for (const [year, n] of Object.entries(log.byYear)) {
    assert.equal(
      log.areas.reduce((sum, area) => sum + (area.byYear[year] ?? 0), 0),
      n,
      `the areas in ${year}`,
    );
    assert.ok(log.rebreatherByYear[year] <= n, `rebreather dives in ${year}`);
  }
});

test("a dive area without a point on the map stops the build", () => {
  const log = json("src/dives.json");
  log.areas[0].area = "Atlantis";
  assert.throws(() => renderDives(log, "<!--map-->"), /no point on the map for "Atlantis"/);
});

// node update.mjs: counts Jonah's merged Jaeger pull requests by year and writes activity.json for the next build.
// Public repositories only. Any failure exits with an error and leaves the last good file in place.
import fs from "node:fs";

const USER = "jkowall",
  FIRST = 2022,
  FILE = new URL("activity.json", import.meta.url);
const BOTS = ["app/dependabot", "renovate-bot"]; // Dependency bots. Reviews of their requests don't count.
const token = process.env.GITHUB_TOKEN; // Without one, GitHub allows only ten searches a minute, which is too few.

async function count(q) {
  const url = "https://api.github.com/search/issues?" + new URLSearchParams({ q: `is:public ${q}`, per_page: 1 });
  const r = await fetch(url, {
    headers: {
      accept: "application/vnd.github+json",
      "user-agent": "personal-site",
      ...(token && { authorization: `Bearer ${token}` }),
    },
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for: ${q}`);
  const body = await r.json();
  if (body.incomplete_results) throw new Error(`GitHub gave a partial answer for: ${q}`);
  return body.total_count;
}

const years = [],
  others = [USER, ...BOTS].map((a) => `-author:${a}`).join(" ");
for (let year = FIRST; year <= new Date().getUTCFullYear(); year++) {
  const merged = `is:pr org:jaegertracing merged:${year}-01-01..${year}-12-31`;
  years.push({
    year,
    reviewed: await count(`${merged} reviewed-by:${USER} ${others}`),
    wrote: await count(`${merged} author:${USER}`),
  });
}
const discussed = await count(`is:issue org:opensearch-project commenter:${USER} -author:${USER}`);
if (!discussed || !years.some((y) => y.reviewed)) throw new Error("GitHub returned nothing.");
fs.writeFileSync(FILE, JSON.stringify({ jaeger: years, opensearch: { discussed } }, null, 2) + "\n");
console.log("Updated activity.json.");

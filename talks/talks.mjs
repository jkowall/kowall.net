// Turns talks.json into the list items for the page. build.mjs puts the newest in place of <!--talks-->, and the rest in place of <!--talks-rest-->.
export const SHOWN = 7;
const KINDS = { talk: "Talk", article: "Article", podcast: "Podcast", interview: "Interview" };
const MONTHS = "January February March April May June July August September October November December".split(" ");
const safe = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function check(t) {
  for (const key of ["title", "venue", "kind", "date", "url"])
    if (!t[key]) throw new Error(`talks.json: "${t.title ?? t.url}" has no ${key}`);
  if (!KINDS[t.kind])
    throw new Error(`talks.json: "${t.title}" has kind "${t.kind}", use ${Object.keys(KINDS).join(", ")}`);
  if (!/^\d{4}-(0[1-9]|1[0-2])(-\d\d)?$/.test(t.date))
    throw new Error(`talks.json: "${t.title}" needs a date like 2026-04-25 or 2026-04`);
  if (!t.url.startsWith("https://")) throw new Error(`talks.json: "${t.title}" needs an https link`);
}

export function items(talks) {
  talks.forEach(check);
  const html = talks
    .toSorted((a, b) => b.date.localeCompare(a.date))
    .map((t) => {
      const [year, month] = t.date.split("-"),
        kind = t.venue.toLowerCase().includes(t.kind) ? "" : KINDS[t.kind] + ", ";
      return `<li data-kind="${t.kind}"><a href="${safe(t.url)}">${safe(t.title)}</a><span>${kind}${safe(t.venue)}, <time datetime="${t.date}">${MONTHS[month - 1]} ${year}</time>${t.with ? `, with ${safe(t.with)}` : ""}</span></li>`;
    });
  return { first: html.slice(0, SHOWN).join("\n"), rest: html.slice(SHOWN).join("\n"), total: html.length };
}

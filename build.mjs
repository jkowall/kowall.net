// node build.mjs: writes the finished static site to dist/.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { build, transform } from "esbuild";
import { render } from "./activity/render.mjs";
import { render as renderDives } from "./dives/render.mjs";
import { items } from "./talks/talks.mjs";

process.chdir(import.meta.dirname);
const read = (file) => fs.readFileSync(file, "utf8");
const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const safe = (text) => String(text).replace(/[&<>"]/g, (c) => escapes[c]);

fs.rmSync("dist", { recursive: true, force: true });
fs.cpSync("public", "dist", { recursive: true });

await build({
  entryPoints: ["src/main.js", "src/bailout.js", "src/speaking.js", "src/dives.js"],
  outdir: "dist",
  bundle: true,
  splitting: true,
  format: "esm",
  target: "es2022",
  minify: true,
  legalComments: "linked",
  logLevel: "warning",
});
for (const file of ["style.css", "speaking.css"])
  fs.writeFileSync(`dist/${file}`, (await transform(read(`src/${file}`), { loader: "css", minify: true })).code);

// Totals from the dive log, wherever the page or a place says <!--dives-->, <!--rebreather-->, or <!--since-->.
const log = JSON.parse(read("src/dives.json"));
const withDives = (text) =>
  text
    .replaceAll("<!--dives-->", log.dives)
    .replaceAll("<!--rebreather-->", log.rebreather)
    .replaceAll("<!--since-->", log.since);

const compare = new Intl.Collator("en").compare;
const places = JSON.parse(withDives(read("src/places.json"))).sort(
  (a, b) => compare(a.country, b.country) || compare(a.name, b.name),
);
const place = (p) => {
  const photo = p.photo ? ` data-photo="${p.photo}" data-alt="${safe(p.alt)}"` : "";
  return (
    `<li data-at="${p.lat},${p.lon}"${p.dive ? " data-dive" : ""}${photo}>` +
    `<button type="button" data-fly>${safe(p.name)}</button><span>${safe(p.country)}</span>` +
    `<p>${safe(p.text)}</p><a href="${safe(p.url)}">${safe(p.label)}</a></li>`
  );
};

const talks = items(JSON.parse(read("talks/talks.json")));
const person = JSON.stringify(JSON.parse(read("src/person.json"))).replaceAll("<", "\\u003c");
const page = read("src/index.html")
  .replace("<!--person-->", () => `<script type="application/ld+json">${person}</script>`)
  .replaceAll("<!--count-->", places.length)
  .replace("<!--places-->", () => places.map(place).join(""))
  .replace("<!--talks-->", () => talks.first)
  .replace("<!--talks-rest-->", () => talks.rest)
  .replaceAll("<!--talks-total-->", talks.total)
  .replace("<!--activity-->", () => render(JSON.parse(read("activity/activity.json"))));
fs.writeFileSync("dist/index.html", withDives(page));
for (const file of ["404.html", "speaking.html"]) fs.copyFileSync(`src/${file}`, `dist/${file}`);

// The dives page, at /dives.
fs.writeFileSync(
  "dist/dives.html",
  withDives(renderDives(log, JSON.parse(read("src/liveaboards.json")), read("src/dives.html"))),
);
fs.writeFileSync("dist/dives.css", (await transform(read("src/dives.css"), { loader: "css", minify: true })).code);

// The content security policy allows inline scripts by their hash, so it always matches the page.
const inline = [...page.matchAll(/<script>([\s\S]*?)<\/script\b[^>]*>/gi)].map(
  ([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`,
);
fs.writeFileSync("dist/_headers", read("public/_headers").replace("<script-hashes>", inline.join(" ")));

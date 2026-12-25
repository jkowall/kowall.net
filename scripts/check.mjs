// node scripts/check.mjs, after a build: the rules that a machine can check. AGENTS.md has all of them.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

process.chdir(path.join(import.meta.dirname, ".."));
const problems = [];
const read = (file) => fs.readFileSync(file, "utf8");
const under = (folder) => fs.readdirSync(folder, { recursive: true }).map((name) => path.join(folder, name));

// Every file that git tracks or would add.
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split("\n")
  .filter((file) => file && fs.existsSync(file));
const texts = files.filter((file) => !/\.(jpg|webp|png|woff2)$/.test(file));

// Text: no em dashes, no secrets, no paths of someone's computer, and no email addresses except the public one.
const ALLOWED = ["jkowall@kowall.net", "41898282+github-actions[bot]@users.noreply.github.com"];
const banned = [
  ["an em dash", /\u2014/],
  ["a private key", /-----BEGIN [A-Z ]*PRIVATE KEY/],
  [
    "an access token",
    /\b(gh[pousr]_\w{30,}|github_pat_\w{30,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,}|sk-[\w-]{24,}|xox[abprs]-[\w-]{10,})/,
  ],
  ["a path of someone's computer", /(?<![\w.])(\/home\/(?!runner)\w+\/|\/Users\/\w+\/|[A-Z]:\\{1,2}\w+\\)/],
];
for (const file of texts) {
  if (file === "package-lock.json" || file === "LICENSE") continue;
  const lines = read(file).split("\n");
  lines.forEach((line, i) => {
    if (file !== "scripts/check.mjs")
      for (const [what, pattern] of banned) if (pattern.test(line)) problems.push(`${file}:${i + 1} has ${what}`);
    for (const [address] of line.matchAll(/[\w.+[\]-]+@(?:[\w-]+\.)+[a-z]{2,}(?!\/)/gi))
      if (!ALLOWED.includes(address) && !/^\w+@(v|example)/.test(address))
        problems.push(`${file}:${i + 1} has the email address ${address}`);
  });
}

// Pictures: no location, camera, or editing data. The color profile may stay, and so may content credentials (C2PA),
// which only say where a file came from.
function* chunks(file, bytes) {
  if (file.endsWith(".jpg")) {
    for (
      let at = 2;
      at < bytes.length && bytes[at] === 0xff && bytes[at + 1] !== 0xda;
      at += 2 + bytes.readUInt16BE(at + 2)
    )
      yield [`APP${bytes[at + 1] - 0xe0}`, bytes.subarray(at + 4, at + 4 + 16).toString("latin1")];
  } else if (file.endsWith(".webp")) {
    for (let at = 12; at < bytes.length; at += 8 + ((bytes.readUInt32LE(at + 4) + 1) & ~1))
      yield [bytes.subarray(at, at + 4).toString("latin1"), ""];
  } else {
    for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at))
      yield [bytes.subarray(at + 4, at + 8).toString("latin1"), ""];
  }
}
const plain = {
  ".jpg": (name, start) =>
    /^APP(-\d+|0)$/.test(name) ||
    (name === "APP2" && start.startsWith("ICC_PROFILE")) ||
    name === "APP14" ||
    name === "APP11",
  ".webp": (name) => ["VP8 ", "VP8L", "VP8X", "ALPH", "ICCP", "ANIM", "ANMF", "C2PA"].includes(name),
  ".png": (name) => /^(IHDR|PLTE|IDAT|IEND|tRNS|gAMA|cHRM|sRGB|iCCP|sBIT|bKGD|pHYs|cICP|caBX)$/.test(name),
};
const pictures = under("public").filter((file) => plain[path.extname(file)]);
for (const file of pictures)
  for (const [name, start] of chunks(file, fs.readFileSync(file)))
    if (!plain[path.extname(file)](name, start))
      problems.push(`${file} has extra data inside (${name.trim()}). Export it again without metadata.`);

// The dive log: totals, never single dives.
const single = /"(date|lat|lon|time|start|maxDepthFt|minutes)"/.exec(read("src/dives.json"));
if (single) problems.push(`src/dives.json has "${single[1]}". It holds totals only.`);

// The finished pages: every address inside the site exists, and each picture is described.
const pages = ["dist/index.html", "dist/404.html", "dist/speaking.html", "dist/dives.html"];
const ids = Object.fromEntries(
  pages.map((page) => [page, [...read(page).matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id)]),
);
for (const page of pages) {
  const html = read(page);
  const sets = [...html.matchAll(/\ssrcset="([^"]*)"/g)].flatMap(([, set]) =>
    set.split(", ").map((one) => one.split(" ")[0]),
  );
  for (const address of [...[...html.matchAll(/\s(?:href|src)="([^"]*)"/g)].map(([, one]) => one), ...sets]) {
    if (/^(https:|mailto:)/.test(address)) continue;
    const [file, anchor] = address.split("#");
    // Cloudflare serves index.html at /, and speaking.html at /speaking.
    const names = file === "/" ? ["index.html"] : [file, `${file}.html`];
    const target = file ? names.map((name) => path.join("dist", name)).find((name) => fs.existsSync(name)) : page;
    if (!target || (anchor && !ids[target]?.includes(anchor)))
      problems.push(`${page} points to ${address}, which isn't there`);
  }
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g))
    if (!/\salt="/.test(tag)) problems.push(`${page} has a picture without alt text: ${tag.slice(0, 90)}`);
  for (const [, photo] of html.matchAll(/<li data-at=[^>]*\sdata-photo="([^"]+)"/g))
    if (!fs.existsSync(`dist/img/place/${photo}.webp`))
      problems.push(`${page} needs img/place/${photo}.webp, which isn't there`);
  for (const [, data] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs))
    for (const [, picture] of data.matchAll(/"image": ?"https:\/\/kowall\.net\/([^"]+)"/g))
      if (!fs.existsSync(path.join("dist", picture)))
        problems.push(`${page} tells search engines about ${picture}, which isn't there`);
  const left = /<!--[\w-]+-->/.exec(html);
  if (left) problems.push(`${page} still has ${left[0]}, which the build should have filled in`);
}

// Words that must stay as they are.
const home = read("dist/index.html").replaceAll("&#39;", "'");
for (const notice of [
  "Barefoot Choptima is not affiliated with or endorsed by Dive Rite; the manufacturer's current checklist is authoritative.",
  "names and logos are trademarks of The Linux Foundation and LF Projects.",
])
  if (!home.includes(notice)) problems.push(`The home page is missing the notice "${notice.slice(0, 60)}..."`);

// What search engines are told about Jonah: each link and the job are also on the page.
const about = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(home)[1])["@graph"];
const jonah = about.find((one) => one["@type"] === "ProfilePage").mainEntity;
const links = about
  .flatMap((one) => [one.url, one.codeRepository])
  .concat(jonah.sameAs, jonah.worksFor.url, jonah.alumniOf.url);
for (const link of links)
  if (link && link !== "https://kowall.net/" && !home.includes(`href="${link}"`))
    problems.push(`src/person.json has ${link}, which the page doesn't link to`);
if (!home.includes(`<h3>${jonah.worksFor.name}</h3><p class="role">${jonah.jobTitle}</p>`))
  problems.push(`src/person.json says ${jonah.jobTitle} at ${jonah.worksFor.name}, but the career section doesn't`);

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${texts.length} text files, ${pictures.length} pictures, and all ${pages.length} pages pass.`);

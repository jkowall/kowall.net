// node scripts/links.mjs [report file], after a build: opens every outside link on the site, and lists the dead ones.
// Some sites refuse robots. Those answers prove nothing, so they are counted but not reported as dead.
import fs from "node:fs";
import path from "node:path";

const report = process.argv[2];
const html = ["index.html", "404.html", "speaking.html", "dives.html"]
  .map((f) => fs.readFileSync(path.join(import.meta.dirname, "../dist", f), "utf8"))
  .join("\n");
const links = new Map();
for (const [, address, words] of html.matchAll(/<a\b[^>]*\shref="(https:[^"]+)"[^>]*>([\s\S]*?)<\/a>/g))
  links.set(
    address.replaceAll("&amp;", "&"),
    words
      .split(/<[^>]*>?/)
      .join("")
      .trim(),
  );

const DEAD = [404, 410];
const headers = { "user-agent": "Mozilla/5.0 (compatible; link-check)", accept: "text/html,*/*" };
async function open(address) {
  for (let turn = 1; ; turn++) {
    try {
      const answer = await fetch(address, { headers, signal: AbortSignal.timeout(20_000) });
      await answer.body?.cancel();
      if (answer.ok) return "fine";
      if (DEAD.includes(answer.status)) return `dead (${answer.status})`;
      if (answer.status < 500 || turn === 2) return `refused (${answer.status})`;
    } catch (error) {
      const code = error.cause?.code ?? error.name;
      if (code === "ENOTFOUND" && turn === 2) return "dead (the site is gone)";
      if (/CERT|ALTNAME/.test(code)) return `dead (${code})`;
      if (turn === 2) return `no answer (${code})`;
    }
    await new Promise((done) => setTimeout(done, 5000));
  }
}

// One link at a time for each site, and up to eight sites at once.
const sites = Map.groupBy(links.keys(), (address) => new URL(address).host);
const queue = [...sites.values()];
const results = [];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let site; (site = queue.shift());) for (const address of site) results.push([address, await open(address)]);
  }),
);

const those = (kind) => results.filter(([, result]) => result.startsWith(kind)).sort();
const dead = those("dead");
console.log(
  `${links.size} links: ${those("fine").length} fine, ${dead.length} dead, ${links.size - those("fine").length - dead.length} that can't be checked.`,
);
for (const [address, result] of [...dead, ...those("refused"), ...those("no answer")])
  console.log(`${result}: ${address}`);
if (report && dead.length)
  fs.writeFileSync(
    report,
    `These links on the site no longer work:\n\n${dead.map(([address, result]) => `- "${links.get(address)}": ${address}, ${result}`).join("\n")}\n`,
  );
process.exitCode = dead.length ? 1 : 0;

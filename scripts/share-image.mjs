// node scripts/share-image.mjs, after a build: takes public/og.jpg (the picture that shows when someone shares the site)
// from the page itself, and makes public/apple-touch-icon.png from public/favicon.svg.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const root = path.join(import.meta.dirname, "..");
const types = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const server = http.createServer((request, response) => {
  const file = path.join(root, "dist", request.url === "/" ? "index.html" : new URL(request.url, "http://x").pathname);
  response.setHeader("Content-Type", types[path.extname(file)] ?? "application/octet-stream");
  fs.createReadStream(file)
    .on("error", () => response.writeHead(404).end())
    .pipe(response);
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.addStyleTag({ content: ".top, .hero .hint { display: none !important }" });
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(root, "public/og.jpg"), quality: 84 });

await page.setViewportSize({ width: 180, height: 180 });
const icon = fs
  .readFileSync(path.join(root, "public/favicon.svg"), "utf8")
  .replace(' rx="14"', "")
  .replace(/a14 14[^z]*z/, "v25H0z");
await page.setContent(`<style>body{margin:0}svg{display:block;width:180px;height:180px}</style>${icon}`);
await page.screenshot({ path: path.join(root, "public/apple-touch-icon.png") });
await browser.close();
server.close();

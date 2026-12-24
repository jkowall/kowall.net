// The page has to hold up without JavaScript, without 3D, and with motion turned off.
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { goTo, visit, walk } from "./site.mjs";

const places = JSON.parse(fs.readFileSync(new URL("../src/places.json", import.meta.url)));
const talks = JSON.parse(fs.readFileSync(new URL("../talks/talks.json", import.meta.url)));

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("everything can still be read", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".job:visible")).toHaveCount(8);
    await expect(page.locator("#places li")).toHaveCount(places.length);
    await expect(page.locator(".works li")).toHaveCount(talks.length);
    await expect(page.locator("#conditions .instead")).toBeVisible();
    await expect(page.locator("#travel [data-random]")).toBeHidden();
  });
});

test("without WebGL, the still pictures show and nothing breaks", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
      return /webgl/.test(kind) ? null : real.call(this, kind, ...rest);
    };
  });
  const problems = await visit(page);
  await walk(page);
  for (const scene of ["#home", "#shark", "#travel", "#wildlife"]) {
    await goTo(page, scene);
    const still = page.locator(`${scene} > .still`);
    await expect(still).toHaveCSS("opacity", "1");
    await expect.poll(() => still.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  }
  expect(problems).toEqual([]);
});

test.describe("with motion turned off", () => {
  test.use({ reducedMotion: "reduce" });
  test("the first scene holds still", async ({ page }) => {
    await visit(page);
    await page.waitForTimeout(3000);
    const before = await page.screenshot();
    await page.waitForTimeout(1000);
    expect((await page.screenshot()).equals(before)).toBe(true);
  });
});

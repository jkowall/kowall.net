import { expect, test } from "@playwright/test";
import { DESKTOP, PHONE, expectNoSidewaysScroll, visit, walk } from "./site.mjs";

const SIZES = [{ width: 320, height: 640 }, PHONE, { width: 768, height: 1024 }, { width: 1100, height: 760 }, DESKTOP];

test.describe("the whole page", () => {
  test.use({ reducedMotion: "reduce" });
  for (const size of SIZES)
    test(`loads without a problem at ${size.width} by ${size.height}`, async ({ page }) => {
      await page.setViewportSize(size);
      const problems = await visit(page);
      await walk(page);
      await expectNoSidewaysScroll(page);
      const broken = await page.$$eval("img", (all) =>
        all.filter((i) => i.complete && i.currentSrc && !i.naturalWidth).map((i) => i.src),
      );
      expect(broken).toEqual([]);
      expect(problems).toEqual([]);
    });

  test("has each section once, under one main heading", async ({ page }) => {
    await visit(page);
    await expect(page.locator("h1")).toHaveText("Jonah Kowall");
    for (const id of [
      "home",
      "diving",
      "rebreather",
      "career",
      "source",
      "talks",
      "apps",
      "experiment",
      "travel",
      "wildlife",
      "contact",
    ])
      await expect(page.locator(`#${id}`)).toHaveCount(1);
  });
});

test("the scenes run with motion on", async ({ page }) => {
  const problems = await visit(page);
  await walk(page);
  expect(problems).toEqual([]);
  expect(await page.context().cookies(), "cookies").toEqual([]);
});

test("late frames on a slow device break nothing", async ({ page }) => {
  // A busy browser hands a frame the time it should have started, which can be before the scene last woke up.
  await page.addInitScript(() => {
    const next = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (draw) => next((now) => draw(now - 700));
  });
  const problems = await visit(page);
  for (const section of ["#source", "#apps"]) {
    const turning = page.locator(`${section} .turn`).first();
    await turning.scrollIntoViewIfNeeded();
    await expect(turning.locator("canvas")).toBeVisible();
    await page.waitForTimeout(500);
  }
  expect(problems).toEqual([]);
});

test("the menu works on a phone, and closes when a section is picked", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await visit(page);
  const menu = page.locator("#menu");
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Menu" }).click();
  await menu.getByRole("link", { name: "Travel" }).click();
  await expect(menu).toBeHidden();
  await expect
    .poll(() => page.locator("#travel").evaluate((el) => Math.abs(el.getBoundingClientRect().top)))
    .toBeLessThan(80);
});

test("sends the security headers, for this host only", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("default-src 'none'");
  expect(headers["content-security-policy"]).toMatch(
    /script-src 'self' 'sha256-[\w+/=]+' https:\/\/static\.cloudflareinsights\.com;/,
  );
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["strict-transport-security"]).toBe("max-age=31536000");
});

test.describe("download size", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "The same files go to every browser.");
  // The goal is a first screen under 1 MB. It was 1.08 MB on a desktop and 1.27 MB on a phone at the launch.
  for (const [name, size, most] of [
    ["a phone", PHONE, 1500],
    ["a desktop", DESKTOP, 1500],
  ])
    test(`the first screen on ${name} stays under ${most} KB`, async ({ page }) => {
      await page.setViewportSize(size);
      let bytes = 0;
      page.on("response", async (response) => {
        bytes += (await response.body().catch(() => "")).length;
      });
      await visit(page);
      await page.waitForTimeout(4000);
      expect(Math.round(bytes / 1000)).toBeLessThan(most);
    });
});

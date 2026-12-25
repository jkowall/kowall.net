import { expect, test } from "@playwright/test";
import { DESKTOP, PHONE, expectNoSidewaysScroll, visit } from "./site.mjs";

/** The names on a map that leave it, or that touch another name. */
const crowded = async (map) => {
  await map.scrollIntoViewIfNeeded();
  // A 3D map starts with its names stacked in a corner, unseen, and its first frame puts them in place.
  const ready = (map) => !map.classList.contains("tall") || !!map.querySelector('li span[style*="opacity: 1"]');
  await expect.poll(() => map.evaluate(ready), { timeout: 20_000 }).toBe(true);
  return map.evaluate((map) => {
    const edge = map.getBoundingClientRect();
    const names = [...map.querySelectorAll("li span")]
      .filter((el) => el.style.opacity !== "0")
      .map((el) => [el.textContent, el.getBoundingClientRect()])
      .filter(([, r]) => r.width > 0);
    const out = names.filter(([, r]) => r.left < edge.left || r.right > edge.right || r.bottom > edge.bottom);
    const touch = (a, b) => a.top < b.bottom && b.top < a.bottom && a.left < b.right && b.left < a.right;
    const touching = names.filter(([, a], i) => names.some(([, b], j) => j > i && touch(a, b)));
    return [...out, ...touching].map(([name]) => name);
  });
};

for (const size of [
  DESKTOP,
  { width: 1160, height: 760 },
  { width: 768, height: 1024 },
  PHONE,
  { width: 320, height: 640 },
])
  test(`the dives page fits at ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const problems = await visit(page, "/dives");
    await expect(page.locator("h1")).toHaveText("My dives");
    await expect(page.locator("#florida")).toBeHidden();
    await expectNoSidewaysScroll(page);
    expect(await crowded(page.locator(".earth"))).toEqual([]);
    await page.getByRole("link", { name: "Florida", exact: true }).click();
    await expect(page.locator("#worldwide")).toBeHidden();
    await expectNoSidewaysScroll(page);
    expect(await crowded(page.locator(".coast"))).toEqual([]);
    expect(problems).toEqual([]);
  });

test("the home page leads to the Florida dives, and back", async ({ page }) => {
  await visit(page);
  await page.getByRole("link", { name: /dives in Florida/ }).click();
  await expect(page).toHaveURL("/dives#florida");
  await expect(page.locator("#florida")).toBeVisible();
  await expect(page.locator("#worldwide")).toBeHidden();
  await page.getByRole("link", { name: "Back to diving" }).click();
  await expect(page).toHaveURL("/#diving");
  await page.getByRole("link", { name: "See all my dives" }).click();
  await expect(page).toHaveURL("/dives");
});

test("the switch keeps the address, and the back button works", async ({ page }) => {
  await visit(page, "/dives");
  const florida = page.getByRole("link", { name: "Florida", exact: true });
  await expect(page.getByRole("link", { name: "Worldwide" })).toHaveAttribute("aria-current");
  await florida.click();
  await expect(page).toHaveURL("/dives#florida");
  await expect(florida).toHaveAttribute("aria-current");
  await page.goBack();
  await expect(page.locator("#worldwide")).toBeVisible();
  await expect(page.locator("#florida")).toBeHidden();
});

test("the liveaboards are listed with their boats", async ({ page }) => {
  await visit(page, "/dives");
  await expect(page.getByText(/^On a lot of my trips/)).toContainText(
    "11 of these trips since 2019, on 10 different boats",
  );
  await expect(page.locator(".boats li")).toHaveCount(11);
  await expect(page.getByRole("link", { name: "Roatan Aggressor" })).toHaveCount(2);
});

test("the 3D parts start, or the flat maps stay, and a year turns the globe to where I was", async ({ page }) => {
  const problems = await visit(page, "/dives");
  const earth = page.locator(".earth");
  // GitHub's Firefox has no WebGL. There, the still pictures and the flat maps have to stay.
  if (!(await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2")))) {
    await expect(earth.locator("svg")).toBeVisible();
    await expect(earth).not.toHaveClass(/tall|live/);
    await expect(page.locator("html")).not.toHaveClass(/deep/);
    await page.getByRole("link", { name: "Florida", exact: true }).click();
    await expect(page.locator(".coast svg")).toBeVisible();
    expect(problems).toEqual([]);
    return;
  }
  await expect(page.locator("html")).toHaveClass(/deep/);
  await earth.scrollIntoViewIfNeeded();
  await expect(earth).toHaveClass(/live/);
  await page
    .locator("#worldwide")
    .getByRole("button", { name: /^2024: / })
    .click();
  await earth.scrollIntoViewIfNeeded();
  const name = earth.locator("li", { hasText: "Palau" }).locator("span");
  await expect(name).toHaveCSS("opacity", "1", { timeout: 20_000 });
  await page.getByRole("link", { name: "Florida", exact: true }).click();
  await page.locator(".coast").scrollIntoViewIfNeeded();
  await expect(page.locator(".coast")).toHaveClass(/live/);
  expect(problems).toEqual([]);
});

test("a year changes the places, and choosing it again brings all years back", async ({ page }) => {
  await visit(page, "/dives#florida");
  const view = page.locator("#florida");
  const miami = view.locator(".coast li", { hasText: "Miami" });
  const year = view.getByRole("button", { name: /^2024: / });
  await expect(miami).toHaveText("37 Miami");
  await year.click();
  await expect(miami).toHaveText("7 Miami");
  await expect(view.locator(".when")).toHaveText("in 2024");
  await expect(year).toHaveAttribute("aria-pressed", "true");
  await view.getByRole("button", { name: /^2026: / }).click();
  await expect(miami).toHaveClass("none");
  await view.getByRole("button", { name: "Show all years" }).click();
  await expect(miami).toHaveText("37 Miami");
  await year.click();
  await year.click();
  await expect(view.locator(".when")).toHaveText("");

  await page.getByRole("link", { name: "Worldwide" }).click();
  await page
    .locator("#worldwide")
    .getByRole("button", { name: /^2024: / })
    .click();
  await expect(page.locator(".ranks li", { hasText: "Palau" })).toHaveText("Palau29");
  await expect(page.locator(".ranks li", { hasText: "Egypt" })).toHaveText("Egypt0");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the dives page shows both views in full", async ({ page }) => {
    await page.goto("/dives");
    await expect(page.locator(".columns li")).toHaveCount(14);
    await expect(page.locator(".ranks li", { hasText: "Palau" })).toBeVisible();
    await expect(page.getByText("104 Palm Beach")).toBeVisible();
    await expect(page.locator("tfoot").last()).toContainText("All of Florida");
    await expect(page.locator(".log .tools").first()).toBeHidden();
  });
});

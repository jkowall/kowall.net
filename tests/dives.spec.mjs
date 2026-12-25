import { expect, test } from "@playwright/test";
import { DESKTOP, PHONE, expectNoSidewaysScroll, visit } from "./site.mjs";

for (const size of [DESKTOP, { width: 768, height: 1024 }, PHONE, { width: 320, height: 640 }])
  test(`the dives page fits at ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const problems = await visit(page, "/dives");
    await expect(page.locator("h1")).toHaveText("My Florida dives");
    await expectNoSidewaysScroll(page);
    // Every name stays on the map, and no two names touch.
    const crowded = await page.locator(".coast").evaluate((map) => {
      const edge = map.getBoundingClientRect();
      const names = [...map.querySelectorAll("li span")].map((el) => [el.textContent, el.getBoundingClientRect()]);
      const out = names.filter(([, r]) => r.right > edge.right || r.bottom > edge.bottom);
      const touching = names.filter(([, a], i) =>
        names.some(([, b], j) => j > i && a.top < b.bottom && b.top < a.bottom),
      );
      return [...out, ...touching].map(([name]) => name);
    });
    expect(crowded).toEqual([]);
    expect(problems).toEqual([]);
  });

test("the home page leads to the dives page, and back", async ({ page }) => {
  await visit(page);
  await page.getByRole("link", { name: /dives in Florida/ }).click();
  await expect(page).toHaveURL("/dives");
  await page.getByRole("link", { name: "Back to diving" }).click();
  await expect(page).toHaveURL("/#diving");
});

test("a year changes the map, and choosing it again brings all years back", async ({ page }) => {
  await visit(page, "/dives");
  const miami = page.locator(".coast li", { hasText: "Miami" });
  const year = page.getByRole("button", { name: /^2024: / });
  await expect(miami).toHaveText("37 Miami");
  await year.click();
  await expect(miami).toHaveText("7 Miami");
  await expect(page.locator(".when")).toHaveText("in 2024");
  await expect(year).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^2026: / }).click();
  await expect(miami).toHaveClass("none");
  await page.getByRole("button", { name: "Show all years" }).click();
  await expect(miami).toHaveText("37 Miami");
  await year.click();
  await year.click();
  await expect(page.locator(".when")).toHaveText("");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the dives page still has the chart, the map, and the table", async ({ page }) => {
    await page.goto("/dives");
    await expect(page.locator(".columns li")).toHaveCount(7);
    await expect(page.getByText("104 Palm Beach")).toBeVisible();
    await expect(page.locator("tfoot")).toContainText("All of Florida");
    await expect(page.locator(".log .tools")).toBeHidden();
  });
});

import { expect, test } from "@playwright/test";
import { DESKTOP, PHONE, expectNoSidewaysScroll, visit } from "./site.mjs";

for (const size of [DESKTOP, PHONE])
  test(`a missing address gets the Bailout page at ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const answer = page.waitForResponse("**/some/missing/page");
    const problems = await visit(page, "/some/missing/page", { missing: true });
    expect((await answer).status()).toBe(404);
    await expect(page.locator("h1")).toHaveText("Bailout");
    // The address is three levels deep, so this fails if the page asks for its picture or styles from the wrong place.
    await expect
      .poll(() => page.locator(".bail .still").evaluate((img) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    await expect(page.locator(".bail .words")).toHaveCSS("position", "absolute");
    await expectNoSidewaysScroll(page);
    await page.getByRole("link", { name: "Go to the home page" }).click();
    await expect(page).toHaveURL("/");
    expect(problems).toEqual([]);
  });

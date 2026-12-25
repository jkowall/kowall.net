import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { PHONE, visit, walk } from "./site.mjs";

test.use({ reducedMotion: "reduce" });

const scan = async (page) => {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
    .analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
};

for (const [name, size, address] of [
  ["the home page on a desktop", { width: 1280, height: 720 }, "/"],
  ["the home page on a phone", PHONE, "/"],
  ["the dives page on a desktop", { width: 1280, height: 720 }, "/dives"],
  ["the Florida dives on a phone", PHONE, "/dives#florida"],
  ["the speaking page on a desktop", { width: 1280, height: 720 }, "/speaking"],
  ["the speaking page on a phone", PHONE, "/speaking"],
  ["the Bailout page", { width: 1280, height: 720 }, "/missing"],
])
  test(`${name} passes the accessibility scan`, async ({ page }) => {
    await page.setViewportSize(size);
    await visit(page, address, { missing: address === "/missing" });
    await walk(page);
    expect(await scan(page)).toEqual([]);
  });

test("the list of places passes the scan while it's open", async ({ page }) => {
  await visit(page);
  await page.locator("[popovertarget=places]").first().click();
  await expect(page.locator("#places")).toBeVisible();
  expect(await scan(page)).toEqual([]);
});

test("the first Tab offers a way past the menu", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari only moves to links with Tab when a setting is on.");
  await visit(page);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to the content" })).toBeFocused();
});

import { expect, test } from "@playwright/test";
import { DESKTOP, PHONE, expectNoSidewaysScroll, goTo, visit } from "./site.mjs";

for (const size of [DESKTOP, { width: 768, height: 1024 }, PHONE, { width: 320, height: 640 }])
  test(`the speaking page fits at ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const problems = await visit(page, "/speaking");
    await expect(page.locator("h1")).toHaveText("Invite me to speak");
    await expectNoSidewaysScroll(page);
    expect(problems).toEqual([]);
  });

test("the talks section leads to the speaking page, and back", async ({ page }) => {
  await visit(page);
  await goTo(page, "#talks");
  await page.locator("#talks").getByRole("link", { name: "Invite me to speak" }).click();
  await expect(page).toHaveURL("/speaking");
  await page.getByRole("link", { name: "Back to talks" }).click();
  await expect(page).toHaveURL("/#talks");
});

test("the contact section and the speaking page lead to the booking page", async ({ page }) => {
  for (const address of ["/#contact", "/speaking"]) {
    await visit(page, address);
    const booking = page.getByRole("link", { name: "Book a time with me" });
    await expect(booking).toBeVisible();
    await expect(booking).toHaveAttribute("href", "https://sched.kowall.net");
  }
});

test("organizers can copy either bio without the links, and download the photo", async ({ page }) => {
  // Not every engine lets a test read the clipboard, so the page gets one that the test can read.
  await page.addInitScript(() => {
    const writeText = async (text) => void (window.copied = text);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  });
  const problems = await visit(page, "/speaking");
  for (const [name, id, paragraphs] of [
    ["Copy the full bio", "#full", 7],
    ["Copy the short bio", "#short", 1],
  ]) {
    await page.getByRole("button", { name }).click();
    const copied = (await page.evaluate(() => window.copied)).split("\n\n");
    expect(copied).toHaveLength(paragraphs);
    expect(copied).toEqual(await page.locator(`${id} p`).allInnerTexts());
  }
  await expect(page.getByText("Copied. Paste it anywhere.")).toHaveCount(2);

  const address = await page.getByRole("link", { name: "Download the photo" }).getAttribute("href");
  const photo = await page.request.get(address);
  expect(photo.headers()["content-type"]).toBe("image/jpeg");
  expect(problems).toEqual([]);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("both bios are there to read, without buttons that do nothing", async ({ page }) => {
    await page.goto("/speaking");
    await expect(page.locator("#full p")).toHaveCount(7);
    await expect(page.locator("#short p")).toHaveCount(1);
    await expect(page.getByRole("button")).toHaveCount(0);
  });
});

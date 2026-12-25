// Things a visitor can work: the globe and its list, the photo slider, and the talks.
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { DESKTOP, PHONE, goTo, visit } from "./site.mjs";

const places = JSON.parse(fs.readFileSync(new URL("../src/places.json", import.meta.url)));
const talks = JSON.parse(fs.readFileSync(new URL("../talks/talks.json", import.meta.url)));

test.use({ reducedMotion: "reduce" });

for (const size of [DESKTOP, PHONE])
  test(`places can be found and opened at ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const problems = await visit(page);
    await goTo(page, "#travel");
    const list = page.locator("#places"),
      rows = list.locator("li:visible"),
      card = page.locator("#travel .card");

    await page.getByRole("button", { name: "Pick one for me" }).click();
    await expect(card.locator("h3")).toBeVisible();

    await page.getByRole("button", { name: `All ${places.length} places` }).click();
    await expect(rows).toHaveCount(places.length);
    await list.getByRole("searchbox").fill("são paulo");
    await expect(rows.locator("button")).toHaveText(["Sao Paulo"]);
    await list.getByRole("searchbox").fill("");
    await list.getByRole("checkbox").check();
    await expect(rows).toHaveCount(places.filter((p) => p.dive).length);
    await list.getByRole("searchbox").fill("zzzz");
    await expect(list.getByText("No places match.")).toBeVisible();

    await list.getByRole("searchbox").fill("malpelo");
    await rows.locator("button").click();
    await expect(list).toBeHidden();
    await expect(card.locator("h3")).toHaveText("Malpelo");
    await expect(card.locator("img")).toBeVisible();
    await expect
      .poll(
        () =>
          page.locator("#travel .words").evaluate((el) => {
            const words = el.getBoundingClientRect(),
              scene = el.closest(".scene").getBoundingClientRect();
            return words.top - scene.top >= 56 && words.bottom <= scene.bottom;
          }),
        { message: "the card fits in the scene" },
      )
      .toBe(true);
    expect(problems).toEqual([]);
  });

for (const size of [DESKTOP, PHONE])
  test(`the "?" shows where the octopus hides at ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const problems = await visit(page);
    const drawn = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
    test.skip(!drawn, "This browser can't draw the reef here, so there is no octopus.");
    const ask = page.getByRole("button", { name: "Where is the octopus?" }),
      note = page.locator("#clue"),
      circle = page.locator(".clue i");
    await expect(note).toBeHidden();
    await ask.click();
    await expect(ask).toHaveAttribute("aria-expanded", "true");
    await expect(note).toHaveText(/hiding in the circle/);
    await expect(circle).toBeVisible();
    await expect(note).toBeInViewport({ ratio: 1 });

    const box = await circle.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(note).toHaveText(/You found the octopus/);
    await expect(note).toBeVisible();
    expect(problems).toEqual([]);
  });

test("an upright screen gets the tall reef, and turning the phone swaps it", async ({ page }) => {
  const asked = new Set();
  page.on("request", (request) => {
    const file = new URL(request.url()).pathname.split("/").pop();
    if (/^(reef|octopus)(-|\.)(?!1000)/.test(file)) asked.add(file);
  });
  await page.setViewportSize(PHONE);
  const problems = await visit(page);
  const still = page.locator(".hero .still");
  await expect.poll(() => still.evaluate((el) => el.currentSrc)).toContain("reef-tall-lit");
  await page.waitForLoadState("networkidle");
  expect([...asked].filter((file) => !file.includes("tall"))).toEqual([]);

  asked.clear();
  await page.setViewportSize({ width: PHONE.height, height: PHONE.width });
  await expect.poll(() => still.evaluate((el) => el.currentSrc)).toContain("reef-lit");
  const drawn = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
  if (drawn) await expect.poll(() => [...asked].some((file) => file.startsWith("octopus."))).toBe(true);
  expect(problems).toEqual([]);
});

test("the photo slider follows the pointer and the keyboard", async ({ page }) => {
  const problems = await visit(page);
  await goTo(page, ".compare", "center");
  const slider = page.getByRole("slider", { name: "Move between before and after" });
  const box = await page.locator(".compare").boundingBox();
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.5);
  await expect(slider).toHaveValue("20");
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveValue("22");
  await expect(slider).toHaveAttribute("aria-valuetext", "22% before, 78% after");

  await page.getByRole("button", { name: "Longnose hawkfish" }).click();
  const [before, after] = await page.locator(".compare img").all();
  await expect(before).toHaveAttribute("src", "img/tool/hawkfish-before.webp");
  await expect(after).toHaveAttribute("src", "img/tool/hawkfish-after.webp");
  await expect(after).toHaveAttribute("alt", /hawkfish/);
  expect(problems).toEqual([]);
});

test("the talks can be searched, filtered, and opened up", async ({ page }) => {
  const problems = await visit(page);
  await goTo(page, ".works");
  const rows = page.locator(".works li:visible"),
    search = page.locator("#talks-q"),
    all = page.locator(".works .all");
  const kinds = page.locator(".works .kinds");
  const spoken = talks.filter((t) => t.kind === "talk").length;

  await expect(rows).toHaveCount(7);
  await expect(all).toHaveText(`Show all ${talks.length}`);
  await search.fill("gartner");
  await expect(rows.first()).toContainText(/gartner/i);
  await search.fill("");
  await kinds.getByRole("button", { name: "Talks" }).click();
  await all.click();
  await expect(rows).toHaveCount(spoken);
  await expect(rows.nth(7).getByRole("link")).toBeFocused(); // The first new one, so a keyboard keeps its place.
  await all.click();
  await expect(rows).toHaveCount(7);
  await search.fill("zzzz");
  await expect(rows).toHaveCount(0);
  await expect(page.locator(".works .count")).toContainText("Nothing matches");
  expect(problems).toEqual([]);
});

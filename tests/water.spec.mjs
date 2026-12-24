import { expect, test } from "@playwright/test";
import { goTo, readings, visit } from "./site.mjs";

const strip = (page) => page.locator("#conditions");

test("the water strip shows the readings, with their age and place", async ({ page }) => {
  const problems = await visit(page);
  await goTo(page, "#conditions", "center");
  await expect(strip(page)).toContainText("77°F");
  await expect(strip(page)).toContainText("2.3 ft");
  await expect(strip(page)).toContainText("Hollywood Beach buoy, 30 minutes ago.");
  await expect(strip(page)).toContainText("Predicted for Pompano Beach.");
  await expect(strip(page).locator(".instead")).toBeHidden();
  expect(problems).toEqual([]);
});

test("an old reading says so", async ({ page }) => {
  const water = readings();
  water.waves.at = new Date(Date.now() - 6 * 3_600_000).toISOString();
  await visit(page, "/", { water });
  await goTo(page, "#conditions", "center");
  await expect(strip(page).locator("[data-reading=waves]")).toContainText("Old reading.");
});

test("when nothing answers, it links to NOAA instead", async ({ page }) => {
  await visit(page, "/", { water: null });
  await goTo(page, "#conditions", "center");
  await expect(strip(page).getByText("I can't load the readings right now.")).toBeVisible();
  await expect(strip(page).getByRole("link", { name: "Hollywood Beach buoy" })).toBeVisible();
  await expect(strip(page).locator("dl")).toBeHidden();
});

test("the Worker answers with readings, and not with a file", async ({ request }) => {
  const answer = await request.get("/conditions.json");
  expect(answer.status()).toBe(200);
  expect(answer.headers()["content-type"]).toContain("application/json");
  const body = await answer.json();
  expect(Date.now() - Date.parse(body.checked)).toBeLessThan(15 * 60_000);
  expect(Object.keys(body)).toEqual(expect.arrayContaining(["water", "waves", "tide"]));
  expect((await request.post("/conditions.json")).status()).toBe(405);
});

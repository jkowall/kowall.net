import { expect, test } from "@playwright/test";
import { PHONE, goTo, visit } from "./site.mjs";

const JOBS = ["Spacelift", "Paessler", "Aiven", "Logz.io", "Kentik", "AppDynamics", "Gartner", "Before Gartner"];

/** Where the job being read is, and whether all of it can be seen. */
const state = (page) =>
  page.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect();
    const job = box(".job.on"),
      shot = box(".shot"),
      tank = box(".picker [aria-current]");
    const pinned = document.querySelector(".career").classList.contains("pin");
    return {
      job: document.querySelector(".job.on h3").textContent,
      pinned,
      // Pinned: the whole job fits between the header and the tanks. Otherwise it starts right under the tanks.
      inView: pinned
        ? job.top >= box(".top").bottom - 1 && job.bottom <= innerHeight * 0.72
        : job.top >= shot.bottom - 4 && job.top <= innerHeight - 120, // The first job lands two pixels past its start.
      tankInView: tank.left >= -1 && tank.right <= innerWidth + 1,
    };
  });

for (const [size, pinned] of [
  [{ width: 1280, height: 720 }, true],
  [{ width: 1440, height: 810 }, true],
  [{ width: 1920, height: 1000 }, true],
  [{ width: 720, height: 860 }, false],
  [PHONE, false],
])
  test(`every tank shows its whole job at ${size.width} by ${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    const problems = await visit(page);
    await goTo(page, ".stage");
    const tanks = page.locator(".picker button");
    await expect(tanks).toHaveCount(JOBS.length);
    for (const i of [7, 0, 4, 1, 6, 2, 5, 3]) {
      await tanks.nth(JOBS.length - 1 - i).evaluate((button) => button.click()); // The oldest job is on the left.
      await expect
        .poll(() => state(page), { message: JOBS[i] })
        .toEqual({ job: JOBS[i], pinned, inView: true, tankInView: true });
    }
    expect(problems).toEqual([]);
  });

test("scrolling goes through the jobs in order", async ({ page }) => {
  await visit(page);
  await goTo(page, "#career");
  const seen = [];
  const step = () =>
    page.evaluate(async () => {
      scrollBy({ top: innerHeight * 0.12, behavior: "instant" });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      return [
        document.querySelector(".job.on h3").textContent,
        document.querySelector("#career").getBoundingClientRect().bottom > 0,
      ];
    });
  for (let more = true, job; more;) {
    [job, more] = await step();
    if (seen.at(-1) !== job) seen.push(job);
  }
  expect(seen).toEqual(JOBS);
});

test("arrow keys move between tanks", async ({ page }) => {
  await visit(page);
  await goTo(page, ".stage");
  await page.locator(".picker button").last().focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await state(page)).job).toBe("Aiven");
});

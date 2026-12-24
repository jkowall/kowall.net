// Shared by the tests: opening the page, and noticing whatever goes wrong while it's open.
import { expect } from "@playwright/test";

export const PHONE = { width: 390, height: 844 };
export const DESKTOP = { width: 1440, height: 810 };

const ago = (hours) => new Date(Date.now() - hours * 3_600_000).toISOString();

/** What the Worker answers on a normal day. Tests never depend on NOAA. */
export const readings = () => ({
  checked: ago(0.1),
  water: {
    c: 25,
    at: ago(0.5),
    place: "Hollywood Beach buoy",
    url: "https://www.ndbc.noaa.gov/station_page.php?station=41122",
    down: false,
  },
  waves: {
    m: 0.7,
    s: 6,
    at: ago(0.5),
    place: "Hollywood Beach buoy",
    url: "https://www.ndbc.noaa.gov/station_page.php?station=41122",
    down: false,
  },
  tide: {
    marks: [-5, 1.2, 7.4, 13.6, 19.8].map((hours, i) => ({ at: ago(-hours), m: i % 2 ? 0 : 0.8, high: i % 2 === 0 })),
    place: "Pompano Beach",
    url: "https://tidesandcurrents.noaa.gov/stationhome.html?id=8722862",
    down: false,
  },
});

/** Opens an address and returns the list of problems, which grows while the page is open. */
export async function visit(page, address = "/", { water = readings(), missing = false } = {}) {
  const problems = [];
  await page.route("**/conditions.json", (route) => (water ? route.fulfill({ json: water }) : route.abort()));
  page.on("pageerror", (error) => problems.push(`script error: ${error.message}`));
  page.on("console", (line) => {
    if (/Content.Security.Policy/i.test(line.text())) problems.push(line.text());
  });
  page.on("request", (request) => {
    const { protocol, hostname } = new URL(request.url());
    if (protocol.startsWith("http") && hostname !== "127.0.0.1") problems.push(`asked another site: ${request.url()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && !(missing && response.request().isNavigationRequest()))
      problems.push(`${response.status()} for ${response.url()}`);
  });
  await page.goto(address);
  return problems;
}

/** Scrolls from the top to the bottom, so that every section starts. */
export async function walk(page) {
  for (let y = 0, end = 1; y < end;) {
    [y, end] = await page.evaluate(() => {
      scrollBy({ top: innerHeight * 0.8, behavior: "instant" });
      return [Math.ceil(scrollY + innerHeight + 1), document.documentElement.scrollHeight];
    });
    await page.waitForTimeout(60);
  }
}

export const goTo = (page, selector, block = "start") =>
  page.locator(selector).evaluate((el, block) => el.scrollIntoView({ behavior: "instant", block }), block);

export async function expectNoSidewaysScroll(page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    "extra width",
  ).toBeLessThanOrEqual(0);
}

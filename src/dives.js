// The dives page: choosing a year changes the map. Everything is already in the page for all years.
const root = document.querySelector(".log");
const buttons = [...root.querySelectorAll("[data-year]")];
const areas = [...root.querySelectorAll(".coast li")].map((li) => ({
  li,
  count: li.querySelector("b"),
  years: JSON.parse(li.dataset.years),
  most: Number(li.dataset.most),
}));
const unknown = root.querySelector("[data-unknown]");
const unknownYears = JSON.parse(unknown.dataset.unknown);
const sum = (years) => Object.values(years).reduce((total, n) => total + n, 0);
const pick = (years, year) => (year ? (years[year] ?? 0) : sum(years));

function show(year) {
  for (const button of buttons) button.setAttribute("aria-pressed", button.dataset.year === year);
  root.classList.toggle("one", year !== "");
  for (const { li, count, years, most } of areas) {
    const n = pick(years, year);
    count.textContent = n;
    li.classList.toggle("none", n === 0);
    li.style.setProperty("--size", Math.sqrt(n / most));
  }
  unknown.textContent = pick(unknownYears, year);
  root.querySelector(".when").textContent = year && `in ${year}`;
}

for (const button of buttons)
  button.addEventListener("click", () =>
    show(button.getAttribute("aria-pressed") === "true" ? "" : button.dataset.year),
  );
root.querySelector(".tools").hidden = false;

// The dives page: one view at a time, and a year changes what it shows. Without this script, both views are there in full.
const views = [...document.querySelectorAll(".view")];
const links = [...document.querySelectorAll(".views a")];

// The 3D parts come when they are near. Without WebGL, or if one fails, the flat map stays.
const webgl = Boolean(document.createElement("canvas").getContext("webgl2"));
function onSight(stage, start) {
  if (!webgl) return;
  stage.classList.add("tall");
  const seen = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      start(stage).catch((error) => {
        console.warn(error);
        stage.classList.remove("tall", "live");
      });
    },
    { rootMargin: "300px" },
  );
  seen.observe(stage);
}
if (webgl)
  import("./descent.js")
    .then((m) => m.descent(document.querySelector(".descent")))
    .catch((error) => console.warn(error));

function open(id) {
  const view = views.find((one) => one.id === id) ?? views[0];
  for (const one of views) one.hidden = one !== view;
  for (const link of links) link.toggleAttribute("aria-current", link.hash === `#${view.id}`);
}

for (const view of views) {
  const buttons = [...view.querySelectorAll("[data-year]")];
  const places = [...view.querySelectorAll("[data-years]")].map((el) => {
    const years = JSON.parse(el.dataset.years);
    return { el, years, count: el.querySelector("b"), all: Object.values(years).reduce((sum, n) => sum + n, 0) };
  });
  // The biggest place sets the scale. "Area not recorded" has no size of its own.
  const most = Math.max(...places.filter(({ el }) => el.matches("li")).map(({ all }) => all));

  let model;
  onSight(view.querySelector(".earth, .coast"), async (stage) => {
    model = await (view.id === "florida"
      ? import("./coast.js").then((m) => m.coast(stage))
      : import("./earth.js").then((m) => m.earth(stage)));
    model.year(view.querySelector("[data-year][aria-pressed=true]").dataset.year);
  });

  const show = (year) => {
    for (const button of buttons) button.setAttribute("aria-pressed", button.dataset.year === year);
    view.classList.toggle("one", year !== "");
    for (const { el, years, count, all } of places) {
      const n = year ? (years[year] ?? 0) : all;
      if (count) count.textContent = n;
      el.classList.toggle("none", n === 0);
      el.style.setProperty("--size", Math.sqrt(n / most));
    }
    view.querySelector(".when").textContent = year && `in ${year}`;
    model?.year(year);
  };
  for (const button of buttons)
    button.addEventListener("click", () =>
      show(button.getAttribute("aria-pressed") === "true" ? "" : button.dataset.year),
    );
  view.querySelector(".tools").hidden = false;
  view.querySelector("h2").classList.add("vh"); // The switch above already says it.
}

// The address keeps the view, so a link can go straight to Florida.
for (const link of links)
  link.addEventListener("click", (event) => {
    event.preventDefault();
    if (link.hash !== location.hash) history.pushState(null, "", link.hash);
    open(link.hash.slice(1));
  });
addEventListener("popstate", () => open(location.hash.slice(1)));
open(location.hash.slice(1));
if (location.hash) scrollTo({ top: 0, behavior: "instant" });

// Before and after slider. A real range input carries the value, so arrow keys and screen readers work;
// the pointer moves the line from anywhere on the photo.
for (const box of document.querySelectorAll(".compare")) {
  box.insertAdjacentHTML(
    "beforeend",
    `<input type="range" min="0" max="100" step="2" value="50" aria-label="Move between before and after"><div class="split" aria-hidden="true"><svg viewBox="0 0 46 46"><path d="M18 16l-7 7 7 7M28 16l7 7-7 7"/></svg></div>`,
  );
  const range = box.querySelector("input");
  let at = 50,
    from = 50,
    held = null;
  const show = (value) => {
    at = Math.max(0, Math.min(100, value));
    box.style.setProperty("--at", at + "%");
    range.setAttribute("aria-valuetext", `${Math.round(at)}% before, ${100 - Math.round(at)}% after`);
  };
  const follow = (e) => {
    const r = box.getBoundingClientRect();
    show(((e.clientX - r.left) / r.width) * 100);
    range.value = at;
  };

  range.addEventListener("input", () => show(+range.value));
  box.addEventListener("pointerdown", (e) => {
    if (e.button || held !== null) return;
    held = e.pointerId;
    from = at;
    box.setPointerCapture(held);
    // A finger may be starting to scroll the page, so touch waits for a sideways move or a tap.
    if (e.pointerType !== "touch") {
      e.preventDefault();
      range.focus({ preventScroll: true, focusVisible: false });
      follow(e);
    }
  });
  box.addEventListener("pointermove", (e) => {
    if (e.pointerId === held) follow(e);
  });
  box.addEventListener("pointerup", (e) => {
    if (e.pointerId === held) {
      follow(e);
      held = null;
    }
  });
  box.addEventListener("pointercancel", (e) => {
    if (e.pointerId === held) {
      held = null;
      show(from);
      range.value = at;
    }
  });
  show(50);

  // The photo buttons. Both pictures load before either one changes, and the last button pressed wins.
  const [was, now] = box.querySelectorAll("img"),
    picks = [...box.parentElement.querySelectorAll("[data-photo]")];
  let latest;
  for (const pick of picks)
    pick.addEventListener("click", async () => {
      latest = pick;
      for (const other of picks) other.setAttribute("aria-pressed", other === pick);
      const srcs = ["before", "after"].map((side) => `img/tool/${pick.dataset.photo}-${side}.webp`);
      await Promise.allSettled(srcs.map((src) => Object.assign(new Image(), { src }).decode()));
      if (latest !== pick) return;
      [was.src, now.src] = srcs;
      was.alt = pick.dataset.was;
      now.alt = pick.dataset.now;
    });
}

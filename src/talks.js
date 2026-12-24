// Search and filters for the talks list. The list itself is already in the page.
const SHOWN = 7;
const plain = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’]/g, "'")
    .toLowerCase();

export function talks(root) {
  const form = root.querySelector(".find"),
    box = form.querySelector("input"),
    kinds = [...form.querySelectorAll("[data-kinds]")];
  const count = form.querySelector(".count"),
    all = root.querySelector(".all"),
    list = root.querySelector("ul"),
    more = root.querySelector("details");
  let open = more.open,
    kind = "";
  list.append(...more.querySelectorAll("li"));
  more.remove(); // one list from here on
  const rows = [...list.children].map((li) => ({ li, kind: li.dataset.kind, text: plain(li.textContent) }));

  function draw() {
    const words = plain(box.value).split(/\s+/).filter(Boolean);
    const hits = rows.filter(
      (r) => (!kind || kind.split(" ").includes(r.kind)) && words.every((w) => r.text.includes(w)),
    );
    const shown = new Set(open ? hits : hits.slice(0, SHOWN));
    for (const r of rows) r.li.hidden = !shown.has(r);
    count.textContent = !hits.length
      ? "Nothing matches. Try another word, or choose Everything."
      : shown.size < hits.length
        ? `Showing ${shown.size} of ${hits.length}, newest first`
        : `${hits.length} ${hits.length === 1 ? "item" : "items"}, newest first`;
    all.hidden = hits.length <= SHOWN;
    all.textContent = open ? "Show fewer" : `Show all ${hits.length}`;
    return hits;
  }

  box.addEventListener("input", () => {
    open = false;
    draw();
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  for (const b of kinds)
    b.addEventListener("click", () => {
      kind = b.dataset.kinds;
      open = false;
      for (const k of kinds) k.setAttribute("aria-pressed", k === b);
      draw();
    });
  all.addEventListener("click", () => {
    open = !open;
    const hits = draw();
    // Keep the reader's place: on to the first new item, or back to the top of the list.
    if (open) hits[SHOWN].li.querySelector("a").focus({ preventScroll: true });
    else {
      all.focus({ preventScroll: true });
      form.scrollIntoView({ block: "center" });
    }
  });
  form.hidden = false;
  draw();
}

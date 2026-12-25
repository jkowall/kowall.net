import { plate, pointer, ease, calm } from "./plate.js";
import { conditions } from "./conditions.js";
import { talks } from "./talks.js";
import "./compare.js";

const $ = (q, el = document) => el.querySelector(q),
  $$ = (q, el = document) => [...el.querySelectorAll(q)];
const clamp = (v, from, to) => Math.max(from, Math.min(to, v));
const site = (window.site = {});
const soon = (el, start) =>
  new IntersectionObserver(
    (e, me) => {
      if (e.some((x) => x.isIntersecting)) {
        me.disconnect();
        start().catch((err) => console.warn("Showing the still picture instead:", err.message));
      }
    },
    { rootMargin: "900px" },
  ).observe(el);

// Menu, and the sun that crosses the header as the day goes by.
const menu = $("#menu");
menu.addEventListener("click", (e) => {
  if (e.target.closest("a") && menu.matches(":popover-open")) menu.hidePopover();
});
const wide = matchMedia("(min-width:861px)"),
  nav = () => {
    if (wide.matches) menu.removeAttribute("popover");
    else menu.setAttribute("popover", "");
  };
wide.addEventListener("change", nav);
nav();
const arc = $(".day path"),
  dot = $(".day circle"),
  clock = $(".day span"),
  stops = $$("[data-day]"),
  length = arc.getTotalLength(),
  within = { rebreather: "diving", experiment: "apps" };
let queued = false;
function hour() {
  const y = innerHeight * 0.5;
  let k = 0;
  stops.forEach((el, i) => {
    if (el.getBoundingClientRect().top <= y) k = i;
  });
  const box = stops[k].getBoundingClientRect(),
    from = +stops[k].dataset.day,
    to = +(stops[k + 1]?.dataset.day ?? 1),
    part = clamp((y - box.top) / box.height, 0, 1);
  const p = arc.getPointAtLength((0.27 + (from + (to - from) * part) * 0.56) * length);
  dot.setAttribute("cx", p.x);
  dot.setAttribute("cy", p.y);
  dot.style.fill = p.y > 21 ? "#8fa6c9" : "#ffd27a";
  if (clock.textContent !== stops[k].dataset.label) clock.textContent = stops[k].dataset.label;
  const here = within[stops[k].id] ?? stops[k].id;
  for (const a of $$("a", menu))
    if (a.hash === "#" + here) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
}

// The reef is two pictures: a wide one, and a tall one for phones and tablets held upright. This is what sits where, in parts of each picture.
const reefs = {
  wide: {
    files: { uA: "img/reef.webp", uB: "img/reef-lit.webp", uD: "img/reef-depth.jpg", uC: "img/octopus.webp" },
    den: [0.772, 0.585],
    more: {
      uDen: [0.73542, 0.51481, 0.08854, 0.15741],
      uDeep: 0.0055,
      uFront: 0.5,
      uDiver: [0.665, 0.37, 0.17, 0.24],
      uSun: [0.655, -0.06],
      uGrain: [1, 1],
    },
  },
  tall: {
    files: {
      uA: "img/reef-tall.webp",
      uB: "img/reef-tall-lit.webp",
      uD: "img/reef-tall-depth.jpg",
      uC: "img/octopus-tall.webp",
    },
    den: [0.739, 0.496],
    more: {
      uDen: [0.62407, 0.43056, 0.2787, 0.14769],
      uDeep: 0.0165,
      uFront: 2,
      uDiver: [0.56, 0.35, 0.44, 0.13],
      uSun: [0.6, -0.04],
      uGrain: [0.5, 1.78],
    },
  },
};
const upright = matchMedia("(max-aspect-ratio: 6/7)"),
  pick = () => (upright.matches ? reefs.tall : reefs.wide);
let reef = pick();

// The octopus on the red sponge. It takes a visitor's own light, held close, to see it. Then it notices, and shows its blue rings.
let seen = 0,
  rings = 0,
  held = 0,
  told = false;
// The "?" in the corner says where to look, and draws a circle there. The same note speaks up when someone finds the octopus.
const clue = $(".clue"),
  ask = $("button", clue),
  note = $("p", clue),
  where = note.textContent;
function say(kind, text = where) {
  clue.className = `clue ${kind}`;
  ask.setAttribute("aria-expanded", kind === "where");
  if (kind) note.textContent = text;
}
ask.addEventListener("click", () => {
  say(clue.classList.contains("where") ? "" : "where");
  over.wake?.();
});
function hunt(v, dt, idle) {
  const [x, y, w, h] = v.box,
    far = Math.hypot(
      (((x + v.light[0] * w - reef.den[0]) / w) * innerWidth) / innerHeight,
      (y + v.light[1] * h - reef.den[1]) / h,
    );
  const near = over.used && !idle && v.lit <= 1 && far < (seen > 0.5 ? 0.24 : 0.15);
  held = near ? held + dt : 0;
  seen = calm.matches ? +near : ease(seen, +near, dt, near ? 5 : 2.5);
  rings = calm.matches ? +near : ease(rings, +(held > 0.9), dt, held > 0.9 ? 1.6 : 3);
  if (seen < 0.004) seen = 0;
  v.more = { ...reef.more, uSeen: seen, uRings: rings };
  clue.style.setProperty("--x", `${((reef.den[0] - x) / w) * 100}%`);
  clue.style.setProperty("--y", `${((reef.den[1] - y) / h) * 100}%`);
  if (rings > 0.6 && !told) {
    told = true;
    say("found", "You found the octopus. Blue rings mean back off.");
  }
  if (told && seen < 0.5) {
    told = false;
    setTimeout(() => {
      if (!told && clue.classList.contains("found")) say("");
    }, 4000);
  }
}

// The reef.
const hero = $("#home"),
  over = pointer(hero);
let down = 0;
plate(hero, "reef", reef.files, (v, t, dt) => {
  // On a phone the text covers the bottom of the picture, so the bottom is what always shows. A tablet has room to show the middle.
  const tall = reef === reefs.tall;
  v.focus = tall ? [0.5, innerWidth < 600 ? 1 : 0.5] : v.wide ? [0.5, 0.55] : [0.69, 1];
  v.slack = v.wide || tall ? 1.03 : 1.24;
  const rest = v.wide ? [0.75, 0.76] : [0.62, tall ? 0.56 : 0.52]; // The visitor's light waits around here, on the reef.
  if (!down) v.light = rest;
  down += dt || 1e-6;
  v.lit = 1 + clamp(1.25 - down / 2.8, 0, 1);
  const idle = !over.used || performance.now() - over.last > (rings > 0.5 ? 25000 : 7000); // Time to look at the octopus.
  const x = idle ? rest[0] + Math.sin(t * 0.23) * (v.wide ? 0.17 : 0.3) : over.x,
    y = idle ? rest[1] + Math.sin(t * 0.37) * 0.06 : over.y;
  v.light = [ease(v.light[0], x, dt, idle ? 1.4 : 11), ease(v.light[1], y, dt, idle ? 1.4 : 11)];
  v.tilt = [
    ease(v.tilt[0], over.used ? 0.5 - over.x : Math.sin(t * 0.2) * 0.3, dt, 2.5),
    ease(v.tilt[1], over.used ? 0.5 - over.y : Math.cos(t * 0.17) * 0.2, dt, 2.5),
  ];
  if (calm.matches) {
    v.lit = 1;
    v.light = over.used ? [over.x, over.y] : v.wide ? [0.7, 0.8] : [0.5, 0.55];
    v.tilt = [0, 0];
  }
  hunt(v, dt, idle && !calm.matches);
})
  .then((r) => {
    site.reef = r;
    if (!r) document.documentElement.classList.add("flat");
    over.wake = r?.wake;
    if (calm.matches) r?.frame(20);
    // Someone may turn the phone, also while the pictures load.
    const turn = async () => {
      const next = pick();
      if (next === reef) return;
      await r.show(next.files);
      reef = next;
      if (calm.matches) r.frame(20);
      turn();
    };
    if (!r) return;
    turn();
    upright.addEventListener("change", turn);
  })
  .catch((e) => console.warn(e.message));

// The water strip, and the talks list.
soon($("#conditions"), conditions($("#conditions")));
talks($(".works"));

// The thresher shark.
const shark = $("#shark"),
  near = pointer(shark);
soon(shark, async () => {
  site.shark = await plate(shark, "open", { uA: "img/photo/thresher.webp" }, (v, t, dt) => {
    v.focus = shark.clientWidth > 860 ? [0.5, 0.5] : [0.44, 0.5];
    v.tilt = calm.matches
      ? [0, 0]
      : [ease(v.tilt[0], near.used ? 0.5 - near.x : 0, dt, 2), ease(v.tilt[1], near.used ? 0.5 - near.y : 0, dt, 2)];
  });
  if (calm.matches) site.shark?.frame(20);
});

// Up through the surface, onto the deck.
const track = $(".surface"),
  deck = $("#rebreather");
soon(track, async () => {
  const m = await import("./deck.js");
  site.wet = await m.surface(track, deck);
  site.deck = await m.deck(deck);
});

// Eight tanks, one lamp, and it lights the job being read. On a big enough window the scene stays put and each job takes its turn above the tanks.
const career = $("#career"),
  heading = $(".head", career),
  shot = $(".shot"),
  frame = $(".frame"),
  list = $(".jobs"),
  jobs = $$(".job"),
  last = jobs.length - 1;
const STEP = 0.42; // How much of a window to scroll for each job when the scene is pinned.
let job = 0,
  pinned = false,
  going = null; // going: where a click on a tank is taking the page.
const buttons = jobs.map((el, i) => {
  const b = document.createElement("button"),
    s = document.createElement("span");
  b.type = "button";
  s.textContent = el.dataset.short ?? $("h3", el).textContent;
  b.append(s);
  b.style.left = `${el.dataset.x}%`;
  b.addEventListener("click", () => go(i));
  b.addEventListener("keydown", (e) => {
    const k = { ArrowRight: -1, ArrowLeft: 1 }[e.key];
    if (k && jobs[i + k]) {
      e.preventDefault();
      buttons[i + k].focus({ preventScroll: true });
      go(i + k);
    }
  });
  return b;
});
$(".picker").append(...buttons.toReversed()); // Oldest on the left, as in the picture.
const beside = pointer(shot);
soon(career, async () => {
  let x = +jobs[job].dataset.x / 100;
  site.tanks = await plate(
    shot,
    "tanks",
    { uA: "img/tanks.webp", uB: "img/tanks-lit.webp" },
    (v, t, dt) => {
      const goal = +jobs[job].dataset.x / 100;
      x = calm.matches ? goal : ease(x, goal, dt, 6);
      v.focus = [0.5, 1];
      v.slack = 1;
      v.light = [x, 0.7];
      v.tilt = [beside.used && !calm.matches ? 0.5 - beside.x : 0, 0];
    },
    $("canvas", frame),
  );
  if (calm.matches) site.tanks?.frame(20);
});
function show(i, force) {
  if (i === job && !force) return;
  job = i;
  jobs.forEach((el, k) => el.classList.toggle("on", k === i));
  buttons.forEach((b, k) => {
    if (k === i) b.setAttribute("aria-current", "true");
    else b.removeAttribute("aria-current");
  });
  // Where the picture is wider than the window, slide it to keep the lit tank in view.
  const w = frame.offsetWidth,
    room = shot.clientWidth;
  frame.style.translate = `${w > room ? clamp(room / 2 - (jobs[i].dataset.x / 100) * w, room - w, 0) : (room - w) / 2}px 0`;
  if (calm.matches) site.tanks?.frame(20);
  else site.tanks?.wake();
}
// How far the page has to scroll for each job, and which one is being read now.
const under = () => (getComputedStyle(shot).position === "sticky" ? shot.offsetHeight : 0);
function range(i) {
  if (pinned) {
    const top = heading.getBoundingClientRect().bottom + scrollY + i * STEP * innerHeight;
    return [top, top, top];
  }
  // Reading moves from the top of the space under the tanks to the bottom of it, so the first and the last job both get their turn.
  const top = list.getBoundingClientRect().top + scrollY - under(),
    all = list.offsetHeight,
    k = Math.max(0.05, 1 - (innerHeight - under()) / all),
    { offsetTop: a, offsetHeight: h } = jobs[i];
  return [top + a * k, top + a - 6, top + (a + h) * k];
}
function read() {
  if (going !== null) return;
  let i = 0;
  if (pinned) i = clamp(Math.round((scrollY - range(0)[0]) / (STEP * innerHeight)), 0, last);
  else for (let k = 1; k <= last; k++) if (scrollY >= range(k)[0] - 1) i = k;
  show(i);
}
function go(i, jump) {
  const [from, best, to] = range(i),
    y = Math.round(pinned ? best : clamp(best, from + 2, Math.max(from + 2, to - 4)));
  show(i);
  // On a slow device, a second click can come before the first one has moved the page. If it asks for where the page already is,
  // Chrome ignores it and keeps going to the first one, so a real step of one pixel calls that off.
  if (going !== null && Math.abs(scrollY - y) < 2) scrollTo({ top: y + 1, behavior: "instant" });
  going = Math.abs(scrollY - y) < 2 ? null : y;
  scrollTo({ top: y, behavior: jump || calm.matches ? "instant" : "smooth" });
}
// The tank that was clicked stays lit until the page gets there, or until the reader scrolls somewhere else.
const arrive = (e) => {
  if (going !== null && !e.defaultPrevented) {
    going = null;
    read();
  }
};
for (const name of ["scrollend", "wheel", "touchmove", "keydown"]) addEventListener(name, arrive, { passive: true });
list.addEventListener("focusin", (e) => {
  const i = jobs.indexOf(e.target.closest(".job"));
  if (pinned && i >= 0 && i !== job) go(i, true);
});
// The scene is pinned when the window has room for the whole picture and the longest job. Finding out means trying it,
// so it only happens when the window changes size, and the page is put back where it was.
let across = 0;
function fit() {
  const y = scrollY,
    was = pinned,
    stage = $(".stage"),
    bar = $(".top").offsetHeight + 14,
    resized = across && across !== innerWidth;
  let w = 0,
    tall = 0;
  across = innerWidth;
  if (!calm.matches && innerWidth >= 1000) {
    career.classList.add("pin");
    career.style.setProperty("--from", "0px");
    tall = list.offsetHeight;
    w = Math.min(innerWidth, (innerHeight - bar - tall - 26) / 0.305);
  }
  pinned = w > 0 && w >= innerWidth * 0.74;
  career.classList.toggle("pin", pinned);
  if (pinned) {
    stage.style.setProperty("--w", `${w}px`);
    career.style.setProperty("--from", `${bar + Math.max(0, innerHeight - bar - tall - w * 0.305) * 0.42}px`);
    career.style.setProperty("--run", `${last * STEP * 100}vh`);
  } else {
    stage.style.removeProperty("--w");
    if (!was && w) scrollTo({ top: y, behavior: "instant" });
  }
  if (
    was &&
    pinned &&
    resized &&
    going === null &&
    heading.getBoundingClientRect().bottom < 0 &&
    career.getBoundingClientRect().bottom > innerHeight
  )
    go(job, true);
  show(job, true);
  read();
}
addEventListener("resize", fit);
calm.addEventListener("change", fit);
document.fonts.ready.then(fit);
fit();
new ResizeObserver(() => hour()).observe(document.documentElement); // The header clock, when a list opens and the page gets longer.

// Objects that turn.
for (const el of $$(".turn"))
  soon(el, async () => {
    const m = await import("./turn.js");
    (site.turns ??= {})[el.dataset.turn] = await m.turn(el);
  });

// Places. The list on the page holds every sentence, and the globe reads it.
const travel = $("#travel"),
  all = $("#places"),
  card = $(".card"),
  random = $("[data-random]");
const places = $$("li[data-at]", all).map((el) => {
  const [lat, lon] = el.dataset.at.split(",").map(Number);
  return {
    el,
    lat,
    lon,
    name: $("button", el).textContent,
    country: $("span", el).textContent,
    dive: "dive" in el.dataset,
  };
});
let earth,
  order = [];
const start = () =>
  (earth ??= import("./globe.js").then((m) => m.globe(travel, places, open)).then((g) => (site.globe = g)));
soon(travel, start);
function open(p) {
  const { photo, alt } = p.el.dataset,
    link = $("a", p.el).cloneNode(true),
    make = (tag, text, name) =>
      Object.assign(document.createElement(tag), { textContent: text, className: name ?? "" }),
    more = make("p", "", "more");
  more.append(link);
  const image = photo ? [Object.assign(new Image(480, 320), { src: `img/place/${photo}.webp`, alt })] : [];
  card.replaceChildren(
    ...image,
    make("h3", p.name),
    make("p", p.country, "role"),
    make("p", $("p", p.el).textContent),
    more,
  );
  card.hidden = false;
  $(".intro", travel).hidden = true;
  random.textContent = "Pick another";
}
const find = $("[type=search]", all),
  dives = $("[type=checkbox]", all),
  plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
all.addEventListener("input", () => {
  const words = plain(find.value).split(/\s+/);
  let n = 0;
  for (const { el, dive } of places) {
    const text = plain(el.textContent),
      ok = (!dives.checked || dive) && words.every((w) => text.includes(w));
    el.hidden = !ok;
    n += ok;
  }
  $(".none", all).hidden = n > 0;
});
const visit = (p) => {
  open(p);
  start()
    .then((g) => g?.fly(p))
    .catch(() => {});
};
all.addEventListener("click", (e) => {
  const li = e.target.closest("[data-fly]")?.closest("li");
  if (!li) return;
  all.hidePopover();
  travel.scrollIntoView();
  visit(places.find((p) => p.el === li));
});
random.addEventListener("click", () => {
  if (!order.length) order = places.toSorted(() => Math.random() - 0.5);
  visit(order.pop());
});

// First light.
const dawn = $("#wildlife"),
  by = pointer(dawn);
soon(dawn, async () => {
  let lit = 0;
  site.dawn = await plate(dawn, "dawn", { uA: "img/feather.webp" }, (v, t, dt) => {
    const top = dawn.getBoundingClientRect().top / innerHeight;
    lit = calm.matches ? 1 : ease(lit, clamp(1.05 - top * 1.15, 0, 1), dt, 3);
    v.lit = lit;
    v.focus = v.wide ? [0.55, 0.5] : [0.6, 0.5];
    v.tilt = [ease(v.tilt[0], by.used ? 0.5 - by.x : 0, dt, 3), 0];
  });
  if (calm.matches) site.dawn?.frame(20);
});

const scrolled = () => {
  queued = false;
  hour();
  read();
};
addEventListener(
  "scroll",
  () => {
    if (going !== null && Math.abs(scrollY - going) < 2) going = null;
    if (!queued) {
      queued = true;
      requestAnimationFrame(scrolled);
    }
  },
  { passive: true },
);
addEventListener("resize", hour);
hour();

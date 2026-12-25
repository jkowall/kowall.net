# AGENTS.md: kowall.net development guide

Rules for AI assistants and people working on this repository. Read this first, then the files your task touches.

## What this is

Jonah Kowall's personal website: one page, plus the dives page at `/dives`, the page for event organizers at `/speaking`, and the "Bailout" page for missing addresses. It is static files on Cloudflare Workers, with one small Worker route for water readings.

## Content rules

1. Write in the first person, in plain sentences, the way Jonah talks. If you have the `jonah-voice` skill, use it. The two bios at `/speaking` are the exception, because organizers paste them. The long one is Jonah's own text, so change facts in it, not the style.
2. No em dashes, anywhere in the repository.
3. Don't invent facts about Jonah, and don't add personal details that aren't on the site yet without asking.
4. Link everything that has a page of its own.
5. The dive log is totals by year, by country, and by area in Florida. No dates or positions of single dives, in the pages or in the repository. The points on the maps are towns and countries, not dive sites. A new area or country needs a point in `dives/render.mjs`. A liveaboard trip is its year, boat, and place, and nothing else.
6. Use only photos that Jonah picked. Credit anyone else's. No recognizable strangers, and no location data inside the file.
7. Keep the Dive Rite notice under the apps word for word. Never use an equipment maker's logo or product photo.
8. The Jaeger, OpenSearch, and OpenTelemetry logos are trademarks. Ask Jonah before you change the 3D versions or add another logo.
9. The water strip reports what NOAA measured. It never says whether it's safe to dive.

## How the page works

The sections, in order: `#home` (reef), `#diving` (with `#conditions`, the water strip), `#rebreather`, `#career` (eight tanks), `#source` (three logos, then the Jaeger work by year), `#talks` (the list of talks and writing), `#apps` (three medals), `#experiment` (photo color), `#travel` (globe), `#wildlife`, and `#contact`. Each has a `data-day` from 0 to 1 and a `data-label`, which move the sun in the header.

| File | What it does |
| --- | --- |
| `src/index.html` | Every word except the places and talks |
| `src/style.css` | One stylesheet, in page order. The colors are variables at the top |
| `src/person.json` | What the page tells search engines: who Jonah is, the current job, the projects, and the profiles |
| `src/speaking.html`, `src/speaking.css`, `src/speaking.js` | The page for event organizers: topics, two bios to copy, and a photo |
| `src/main.js` | Starts each scene when it comes near the window, and runs the career section, the places list, and the hidden octopus |
| `src/plate.js` | Pictures brought to life with shaders: the reef, open water, the tanks, the feather, and the Bailout page |
| `src/deck.js`, `src/rig.js` | The waterline, and the rebreather, which comes apart |
| `src/turn.js` | The logos and medals: 17 pictures of each, with measured motion between them |
| `src/globe.js` | The globe. It reads the list of places that is already in the page |
| `src/compare.js`, `src/talks.js`, `src/conditions.js` | The photo slider, the talks list, and the water strip |
| `worker/` | Answers `/conditions.json` from NOAA, and keeps the last good readings for a week |
| `src/dives.html`, `src/dives.css`, `src/dives.js`, `dives/` | The dives page: the words, the look, the Worldwide and Florida switch, and the code that turns `src/dives.json` and `src/liveaboards.json` into the charts, maps, tables, and list of boats |
| `src/descent.js`, `src/earth.js`, `src/coast.js`, `src/columns.js` | The 3D on the dives page: the background, the globe, the Florida model, and the columns and names those two share. Without WebGL the flat maps stay |
| `activity/`, `talks/` | Data, and the code that turns it into HTML when the site is built |

- **Career.** The tanks are one picture with eight cylinders. `data-x` on each `.job` is the center of its cylinder, in percent of the picture's width. If the window has room for the longest job, the scene is pinned and each job takes its turn. Otherwise, the tanks stick to the top and the jobs scroll underneath, so no text is ever cut off.
- **Two reefs.** `reef.webp` is wide. `reef-tall.webp` is for upright windows, up to 6 wide by 7 tall, so a phone sees the whole diver. Each has a `-lit` copy, which is also the still picture, and a `-depth` copy. A phone downloads only the tall set. The 6/7 is in `src/index.html`, `src/style.css`, and `src/main.js`, so change all three together.
- **Octopus.** It sits on the red sponge, so each reef has its own: `octopus.webp` and `octopus-tall.webp`. If a reef is rendered again, it needs a new one, and new numbers in `reefs` in `src/main.js`. The "?" in the corner of the reef says where to look.
- **A new job.** It goes in the career section, `src/person.json`, and both bios in `src/speaking.html`. `npm run check` compares the job and links in `src/person.json` with the page.
- **Font.** `archivo.woff2` holds only what the styles use: weights 400 to 700, and widths 100% to 108%. For anything outside that, trim a new one from the [full font](https://github.com/Omnibus-Type/Archivo).
- **Photos.** They are WebP files without any hidden data, which `npm run check` enforces. A gallery photo is 1600 px wide, with an 800 px copy named `-800` for small screens. On phones, `sizes` says 60vw, less than the real width, so a sharp screen takes the small copy too. A globe photo is 960 by 640. A before or after picture is 960 by 960, with a 164 px button picture named `-s`. Every photo needs alt text that says what it shows.
- **Bailout.** A missing page can be at any depth, so every address in `src/404.html` starts with `/`.

## Technical rules

- Nothing on the page may ask another site for anything, except the script that Cloudflare adds to kowall.net to count visitors. The content security policy in `public/_headers` blocks everything else. `build.mjs` fills in the hash of the inline script.
- Never add `includeSubDomains` or `preload` to the HSTS header. Other kowall.net names don't belong to this site.
- A deploy takes over every domain that `wrangler.jsonc` lists, so list only kowall.net and www. A redirect rule in Cloudflare, "Website: www and http go to https://kowall.net", sends www there. Other kowall.net names belong to other projects.
- `src/rig.js` is generated from jkowall/Barefoot-Choptima by `scripts/rig.mjs`. Change the model there.
- `three` is pinned. Look at the rebreather and the globe before you accept a new version.
- Every scene needs a still picture that says the same thing, for visitors without 3D or with motion turned off.
- After the first scene changes, run `node scripts/share-image.mjs` to retake the picture for shared links.

## Checks

- Every change: `npm run check`.
- Anything that changes how a page looks or works: also `npm test`, and look at it at 390, 768, and 1440 px.
- `wrangler.jsonc` or `public/_headers`: also `npm run check:deploy`.

## Boundaries

- Changes go through a pull request. Jonah merges it, or tells you to. Cloudflare deploys every push to `main`. The only commits made straight to `main` are the weekly Jaeger counts.
- Changing DNS and changing Cloudflare settings each need Jonah's yes.

# kowall.net

The source of [kowall.net](https://kowall.net/), Jonah Kowall's personal website. The page is one dive day. It starts at midday on a reef, comes up through the surface, and ends the next morning, with the jobs, open source, apps, and places along the way.

## Run it

You need Node 24 (the version is in `.node-version`) and npm.

```bash
npm install
npm start
```

`npm start` builds the site into `dist/` and serves it with Wrangler, the way Cloudflare does.

## Change it

| To change | Edit |
| --- | --- |
| The text and the jobs | `src/index.html` |
| Places on the globe | `src/places.json`: a name, a position, a sentence, and a link |
| Talks and writing | `talks/talks.json`: one line for each, in any order |
| The page for event organizers, with the bios | `src/speaking.html` |
| The job, projects, and profiles that search engines read | `src/person.json` |
| Photos | `public/img/`, with the words in `src/index.html` or `src/places.json`. [AGENTS.md](AGENTS.md) has the sizes |
| Dive totals, by year and by place | `src/dives.json`. The words around them are in `src/dives.html` |
| Liveaboard trips | `src/liveaboards.json`, newest first: a year, a boat, a place, and a link |
| Jaeger counts by year | Nothing. A GitHub job updates `activity/activity.json` every Monday |
| Water temperature, waves, and tide | Nothing. `worker/` asks NOAA when someone visits |

## How it's made

- Plain HTML, CSS, and JavaScript, without a site framework. `build.mjs` puts the data into the page and bundles the scripts with esbuild.
- three.js draws the rebreather and the globe. The other scenes are pictures rendered in Blender, which small WebGL shaders bring to life.
- Everything can be read without JavaScript, without 3D, and with motion turned off.
- It sets no cookies. The only thing it loads from another site is the script that Cloudflare adds to count visitors.

## Check it

| Command | What it checks |
| --- | --- |
| `npm run check` | The build, the rules in [AGENTS.md](AGENTS.md) that a machine can check, and the unit tests |
| `npm test` | The pages in Chromium: five window sizes, every control, the accessibility scan, and the fallbacks |
| `npm run check:deploy` | The Cloudflare settings, without deploying |
| `npm run check:links` | Every outside link |

GitHub also runs the browser tests in Firefox and in WebKit, which is Safari's engine. To use a Chrome that is already installed, set `PLAYWRIGHT_CHROME_EXECUTABLE` to its path. Otherwise, run `npx playwright install chromium` once.

## How it goes live

Cloudflare builds and deploys every push to `main`, so a merge is live within minutes. Each pull request gets its own preview address. No deploy key is kept in this repository.

| When | What GitHub does |
| --- | --- |
| Every pull request, and every push to `main` | Runs the checks above and scans the code with CodeQL |
| Mondays | Opens pull requests for new versions of packages and actions (Dependabot), checks every outside link, and updates the Jaeger counts |

[CHANGELOG.md](CHANGELOG.md) lists what changed for visitors.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems as [SECURITY.md](SECURITY.md) explains.

## License

The code is under the [Apache License 2.0](LICENSE). The words, photos, and rendered pictures are not: [LICENSE-CONTENT.md](LICENSE-CONTENT.md) has the details and the credits.

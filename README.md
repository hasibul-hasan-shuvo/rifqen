# Rifqen website

The Rifqen company site: a scroll-driven 3D story. Gold particles form the Rq
monogram, a seed grows roots and a sprout (vision and mission), marble arches
carry the values, and one light per brand waits at the end.

Hosted on **GitHub Pages**. No build step, no framework: plain HTML, CSS and
JavaScript modules.

## Where things are

```
index.html                 page skeleton (empty panels, filled from the JSON)
data/site.json             ALL text, values and brands  ← edited by the admin panel
data/site.schema.json      what every field in site.json means
assets/css/site.css        styles
assets/js/
  main.js                  entry point: load content → build 3D → hook scroll → intro
  content.js               loads site.json and writes the text into the panels
  lib/helpers.js           math helpers, safe text and link handling, {Count} templates
  story/layout.js          story length, number of arches, chapters (from the content)
  story/state.js           the numbers the timeline animates and the 3D world reads
  story/timeline.js        the "script": what happens at each point of the scroll
  story/scroll.js          smooth scroll, progress bar, chapter rail
  ui/effects.js            grain, loader, gold cursor, magnetic buttons
  world/index.js           renderer, camera, lights, frame loop, brand-light clicks
  world/monogram.js        scene 1: particles → Rq logo → seed
  world/seed.js            the seed and its rising light (vision: towards Allah)
  world/ground.js          ground, roots (vision: value for people), floating dust
  world/sprout.js          mission: sprout with three leaves
  world/gateways.js        values: marble arches (one per two values)
  world/brand-lights.js    brands: one light per brand, click to open its site
  world/labels.js          HTML labels that follow 3D objects
  world/textures.js        marble, star pattern and glow textures drawn in code
scripts/site-contract.mjs    the rules site.json must follow (shared with the admin panel)
scripts/check-site-json.mjs  checks a site.json file (used by CI)
scripts/write-public-json.mjs writes the public copy (no hidden brands, no unpublished links)
previews/                  earlier design rounds, kept for reference
brand/                     logo files
```

## Content

Don't edit `data/` by hand day to day: use the admin panel in the
`rifqen-backend` repo. It saves `data/site.json` there, and a GitHub Action
copies it into this repo, which redeploys the site in about a minute.

What adapts automatically:

- **Brands**: 1 to 8. Add, remove, reorder or hide them; the lights, labels,
  buttons, chapter rail and headings ("Four brands, four worlds") follow.
  Each brand has a name, category, description, color, light shape, link and
  status. When the status is "live" and a link is set, its light and button
  open the brand's website; otherwise they say "Coming soon".
- **Values**: 1 to 6. Two values share one arch, so 5 or 6 values add a third
  arch and the scroll gets a little longer.
- **Headings** can use `{Count}`, `{count}`, `{brands}`, `{worlds}`,
  `{lights}` and `{list}`, filled with the number and names of visible brands.
- **Text** supports `**bold**` and `*italic*`. Everything else is escaped.

## Run locally

```sh
npm start          # or: python3 -m http.server 8080
# open http://localhost:8080
```

`npm run check` validates `data/site.json`. `npm run format` formats the code
with Prettier (`npm install` first).

## One-time GitHub Pages setup

1. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
2. Push to `main`. `.github/workflows/deploy.yml` checks the content, writes
   the public copy of `site.json` and deploys. `check.yml` runs on every PR. The address is shown in the workflow run.
3. Optional: **Settings → Pages → Custom domain** (for example `rifqen.com`).

Note: GitHub Pages on a **private** repo needs a paid GitHub plan (Pro, Team or
Enterprise). On the free plan, make this repo public (the admin panel repo
stays private), or host elsewhere.

## Libraries

Loaded from CDNs in `index.html`: three.js r128 (with its SVGLoader,
RoomEnvironment and bloom post-processing), GSAP 3.12.5 + ScrollTrigger, and
Lenis 1.1.13 for smooth scrolling.

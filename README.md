# Motion Circuit | Alexander Smozhankov — Playable Ads Developer

A bilingual portfolio with eight playable ads, project breakdowns and downloadable Russian and English PDF portfolios.

## Website

Live portfolio: https://asmozankov.github.io/motion-circuit/

## Experience

- Five years at Studio Cation.
- PixiJS and Three.js; 2D and 3D gameplay.
- Active contribution to project asset preparation and processing; experience with Photoshop, Blender and Spine 2D.
- Independent decisions about playable scenarios, game logic and visuals.
- Creative work for AZUR, GLERA, VIZOR, ROYAL ARK, MELSOFT and more.

## Run locally

Requires Node.js, with no dependencies or build step:

```sh
node start.mjs
```

Open http://127.0.0.1:4173.

The initial language follows the device's primary language: Russian for `ru`, English otherwise. Manual selection is remembered. A project can be linked directly, for example `?project=claw&lang=en#project-case`.

GitHub Pages publishes the `main` branch from the repository root. The `.nojekyll` file enables direct static publishing.

## Contact

[LinkedIn](https://www.linkedin.com/in/aliaxandr-smazhankou-711505274/)

[asmozankov@gmail.com](mailto:asmozankov@gmail.com)

## Visual system

Onest for reading and UI, Unbounded for display headings, with locally served Latin/Cyrillic fonts. Five monochrome company marks move continuously in a seamless single row, without external company links. A pause toggle, reduced-motion support and offscreen suspension are included. The developer introduction, biography and working approach have been expanded and rewritten in Russian and English, including independent scenario and visual decisions, asset preparation, Photoshop, Blender, Spine 2D and recent AI use. Both PDFs use the updated developer profile. Project descriptions retain their earlier wording. Content-versioned script and stylesheet URLs keep updates visible.

Font licenses and logo sources are documented in `ASSETS.md`.

## Portfolio analytics (Umami)

The production page includes a public Umami Website ID and the tracker URL in the
`analytics.js` script tag in `index.html`. Empty either data attribute to disable
analytics. Do not put an Umami API token or login credentials in the repository.

Only the top-level production portfolio page on `asmozankov.github.io` loads the
tracker. Local development, other paths, embedded copies, Do Not Track, Global
Privacy Control and the Umami opt-out are excluded. There is one pageview per
HTML document load; switching tabs, languages or URL fragments does not add
another pageview. The landing URL retains recognized campaign UTM fields and
valid project/language links, not arbitrary queries or fragments. The referrer
is reduced to its origin. Use campaign labels, never personal identifiers, in UTM
values.

Events:
- `demo_start`: project, language, and source (cover, case, switch, restart). This
  means the user requested a demo launch or relaunch, not confirmed play or
  completion. Demo iframe contents are not tracked or modified.
- `pdf_download_click`: requested RU/EN file language, not proof of a completed download.
- `contact_click`: email or linkedin channel, not the address, profile URL or message contents.

The tracker is optional and asynchronous; blocking or losing its request must not
prevent normal site use. It may undercount clicks while unavailable. Country and
other standard dimensions are provided by Umami, not by identifying visitors.

To exclude your own visits, open browser developer tools on the production
portfolio and run `localStorage.setItem('umami.disabled', 1)` before reloading;
to re-enable, remove that flag. See [Umami documentation](https://docs.umami.is/docs/exclude-my-own-visits).

Local checks (mock tracker; no network traffic):
```sh
node --test tests/analytics.test.mjs
```

# The Displacement Ledger (handoff)

A policy-facing briefing page for screen funders (BFI / albert audience). It compares the albert-style
footprint of a conventional shoot (12 tCO2 baseline from The Displaced Shoot) with the compute used by the
AI version, and keeps avoided ("Scope 4") emissions in a separate ledger, following WBCSD guidance.

Made in a Claude chat, 11 December 2026, and dropped here unencrypted so it can be brought into the site.

## Files

- `index.html`: one self-contained page (inline CSS and JS, Google Fonts Archivo + Atkinson Hyperlegible).
- `clips/`: eight short 640px clips with poster stills, cut from `site/videos/the-displaced-shoot.mp4` and
  `site/videos/the-sustainable-set-480p.mp4`. The page loads them as `clips/<name>.mp4` and `.jpg`.

## Bringing it into the site

1. Restore `src/` (`DAI_PASSWORD=… node tools/unlock-src.mjs`).
2. Copy `index.html` to `src/ledger.html` (or a name that fits the nav) and the `clips/` folder alongside it,
   or repoint the `clips/…` paths to wherever the site keeps media.
3. Add it to the shared nav (`shared/nav.js`) and, if wanted, swap its fonts for the site's own.
4. Rebuild and lock: `DAI_PASSWORD=… node tools/lock.mjs --backup`.
5. Delete this `incoming/` folder, since everything here is served unencrypted on GitHub Pages.

## Figures to check before it goes to a room

- The split of the 12 t across albert categories is illustrative (only the total is the project baseline).
- Residual physical production defaults to 0.4 t, an assumption.
- Task energy and grid factors match `resources/sustainable-set/stations/ai-impacts.js`.
- The self-accounting meter assumes 0.06 kWh/GB and a 20 W device.

A companion 10-slide deck (live calculations beside each clip) lives in Claude as
"The Displacement Machine pitch deck"; its closing slide points to this page.

## Task for the site build (requested 11 Dec 2026)

Set this up under the **research design page** (`project-design.html` in `src/`):

- Add a section with its own heading, e.g. "The Displacement Ledger: a briefing tool for screen funders",
  and one or two lines on what it is (albert footprint, AI compute, avoided emissions kept separate).
- Add a tab or sub-tab in that page's existing tab pattern (`shared/subtabs.js`) that opens the ledger page
  (`ledger.html` once moved into `src/`).
- Offer it as a download: link `displacement-ledger.zip` (page + clips, works offline from a folder)
  with a plain "Download the briefing tool (zip, 3 MB)" link.
- Optionally also link the hosted Claude version: https://claude.ai/artifact/GyeuopnRFAtZrQfvao42v2
  (private until it is shared from claude.ai, so only add this once sharing is switched on).
- Rebuild and lock as usual, then remove `displaced-ai/incoming/`.

# The Displacement Machine

The site for The Displacement Machine project: a landing page (`index.html`), a home page (`home.html`) on how AI's footprint is
displaced into data centres, grids, water and mines, a Virtual Classroom (`going-green.html`, with the Island Shoot game and the Going Green question tool), a page
with three films (`films.html`: The Displaced Shoot, From Virtual Production to AI, The Sustainable Set), a detective game
(Eco Noir), a Policy page, and Project Design with the Displacement Ledger and the ethics pages.

## What is in this folder

| Path | What it is |
|---|---|
| `site/` | The published site. Since 15 December 2026 it is open: pages are published as plain HTML, with no password. |
| `source.tar.gz.enc` | An encrypted backup of the site source (without videos and the 3D walkthrough's models and libraries). |
| `tools/lock.mjs` | Builds `site/` from `src/`: `--open` publishes plain pages with link previews and a sitemap and rebuilds the Ledger download; without it every page is encrypted behind the password; `--backup` refreshes `source.tar.gz.enc`. |
| `tools/unlock-src.mjs` | Restores `src/` from the encrypted backup. |
| `src/` | The plain source. Not committed (it would make the lock pointless in a public repository). |

## The Eco Noir game

The game lives in `src/eco-noir/` (`play.html`, its fonts and 30 video files in `eco-noir/videos/`, about 77 MB; `opening.mp4` and `convoy.mp4` are cut from A1 and the 40-second f_4 by `tools/noir-sound/join-long-take.sh`) with its page in
`src/eco-noir.html`, and is rebuilt with the rest of the site. The encrypted backup leaves the clips out, so in a fresh
checkout copy `site/eco-noir/videos/` back into `src/eco-noir/videos/` before rebuilding.
The narration and score are in `eco-noir/audio/`. `tools/noir-sound/` holds what made them: `lines.json` (the narration, which must match
`LINES` in `play.html`), `voice.py` (Kokoro; its `timings.json` goes into `LINE_TIMES` in `play.html`), `score.py` (needs `fluidsynth` and `fluid-soundfont-gm`) and `join-long-take.sh` (the opening and the convoy).
The game was first published in commit 7e762eb. To bring in a new version made elsewhere, compare it with that commit's
`play.html` and merge the differences, because the published copy has since had its phone layout, cut points and text revised.

## The Island Shoot game

A 3D game prototype in `src/island-shoot/` with its page in `src/island-shoot.html`. It is plain JavaScript modules on three.js, with no build
step. `data/areas.js` holds the eight areas, the jobs, the methods and their figures; `stations/` builds each area; `game/` runs the day, the
points and the debrief; `ui/` draws the interface; `engine/` is the island, the people and the controls, described in `engine/API.md`.
The published copy leaves out the working notes and test pages. The encrypted backup leaves out `assets/` and `vendor/` (about 46 MB), so in a fresh checkout copy them back from
`site/island-shoot/` before rebuilding. Build with `--island`, otherwise the game is left out of `site/`.

## Putting it online (GitHub Pages)

1. On GitHub open the repository → **Settings → Pages**.
2. Under **Build and deployment** choose **Deploy from a branch**, pick the branch that holds this folder and `/ (root)`.
3. The site is then at `https://<user>.github.io/sustainable/displaced-ai/site/`.

## Changing the site later

```bash
DAI_PASSWORD='…' node tools/unlock-src.mjs          # restores src/
# copy the videos back from site/videos/ into src/videos/ and from site/eco-noir/videos/ into src/eco-noir/videos/
# the withdrawn 3D walkthrough is no longer published; its models and libraries are in this repository's history
#   (commit 4311dc2, displaced-ai/site/resources/sustainable-set/)
# edit src/…
DAI_PASSWORD='…' node tools/lock.mjs --open --backup --island   # rebuild the open site/ and the encrypted backup
```

To change the password, run `lock.mjs --backup` with the new one; the old password stops working.

## What the lock did and did not cover (before the site was opened)

Every HTML page (its text, layout and inline scripts) is encrypted. Separate files are copied as they are:
images, video, fonts, and the 3D walkthrough's code and models. They are only linked from encrypted pages and search engines are told not to index the site, but someone
who knows an exact file address could open it. For a complete lock, make the repository private.

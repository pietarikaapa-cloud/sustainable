# The Displacement Machine

The site for The Displacement Machine project: an entry page (`index.html`), a home page (`home.html`) on how AI's footprint is displaced into data
centres, grids, water and mines, two teaching resources (Going Green, Virtual sets) and two films
(The Sustainable Set, The Displaced Shoot).

## What is in this folder

| Path | What it is |
|---|---|
| `site/` | The published site. Since 15 December 2026 it is open: pages are published as plain HTML, with no password. |
| `source.tar.gz.enc` | An encrypted backup of the site source (without videos and the copied 3D walkthrough). |
| `tools/lock.mjs` | Builds `site/` from `src/`: `--open` publishes plain pages, without it every page is encrypted behind the password; `--backup` refreshes `source.tar.gz.enc`. |
| `tools/unlock-src.mjs` | Restores `src/` from the encrypted backup. |
| `src/` | The plain source. Not committed (it would make the lock pointless in a public repository). |

## Added directly to `site/` (copy into `src/` before rebuilding)

`lock.mjs` deletes `site/` and rebuilds it from `src/`. These were added straight to `site/` on 22 December 2026
and are not in the encrypted source yet, so copy them into `src/` first or a rebuild will remove them:

- `site/eco-noir.html`: page about the Eco Noir game.
- `site/eco-noir/`: the game (`play.html`), its fonts and its 16 clips in `eco-noir/videos/` (about 188 MB; the folder is named `videos` so `--backup` leaves it out, as it does the other videos).
- `site/assets/eco-noir/poster.jpg`.
- In `site/films.html`: the Eco Noir reel card, the sentence about it in the opening and the `#eco-noir` section before the sources.

## Putting it online (GitHub Pages)

1. On GitHub open the repository → **Settings → Pages**.
2. Under **Build and deployment** choose **Deploy from a branch**, pick the branch that holds this folder and `/ (root)`.
3. The site is then at `https://<user>.github.io/sustainable/displaced-ai/site/`.

## Changing the site later

```bash
DAI_PASSWORD='…' node tools/unlock-src.mjs          # restores src/
# copy the videos back into src/videos/ and the walkthrough into src/resources/sustainable-set/
#   (from going-green/vp-walkthrough: everything except film/ and tools/)
# edit src/…
DAI_PASSWORD='…' node tools/lock.mjs --open --backup   # rebuild the open site/ and the encrypted backup
```

To change the password, run `lock.mjs --backup` with the new one; the old password stops working.

## Adding The Displaced Shoot video

Put the file at `src/videos/the-displaced-shoot.mp4` and rebuild. The page plays the storyboard animatic until the
file exists, then switches to the film on its own.

## What the lock did and did not cover (before the site was opened)

Every HTML page (its text, layout and inline scripts) is encrypted. Separate files are copied as they are:
images, video, fonts, and the 3D walkthrough's code and models. They are only linked from encrypted pages and search engines are told not to index the site, but someone
who knows an exact file address could open it. For a complete lock, make the repository private.

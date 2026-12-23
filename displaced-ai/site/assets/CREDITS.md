
## sustainable-set.html (film-1)
- `assets/sustainable-set/*.jpg` — stills extracted with ffmpeg from `videos/the-sustainable-set.mp4` (project's own film).
- `videos/the-sustainable-set.vtt` — converted with ffmpeg from the project's `.srt`.
- Stage 3 (rainy street), from December 2026: seven CC0 1.0 models from Poly Haven (https://polyhaven.com): Modular Urban Apartments Facade and Utility Box 01 (James Ray Cock), Rollershutter Door and Covered Car (MP), Exterior Aircon Unit (Monsta3D), Metal Trash Can (GurJas Studios), Water Manhole Cover (Raunox). Shop interiors are drawn in code; nothing is AI-generated.
- `assets/sustainable-set/options/` — stills and two-second clips from the render comparison ("Other ways to make this film"): three.js renders of the film, and Blender 5.3 (Cycles, EEVEE, Workbench) renders of the same stage-3 scene, all made for this project.
- Fonts (self-hosted woff2 from @fontsource, SIL Open Font License 1.1):
  Big Shoulders Display (Patric King / Tyler Finck) — `assets/fonts/big-shoulders-display/`;
  Martian Mono (Evil Martians) — `assets/fonts/martian-mono/`;
  Instrument Sans (Instrument) — `assets/fonts/instrument-sans/`.
- Sources cited on the page for the figures quoted in the film (round 3): IEA (2025) *Energy and AI*; Epoch AI (You 2025) "How much energy does ChatGPT use?"; Luccioni, Jernite & Strubell (2024) "Power Hungry Processing", ACM FAccT; O'Donnell & Crownhart (2025) MIT Technology Review; Li, Yang, Islam & Ren (2023) "Making AI Less Thirsty", arXiv:2304.03271; CSO Ireland (2024) *Data Centres Metered Electricity Consumption 2023*; EPRI (2024) *Powering Intelligence*; Baldé et al. (2024) *Global E-waste Monitor 2024* (ITU/UNITAR).

## walkthroughs.html (teach-2)
- `assets/walkthroughs/stage-*.jpg` — screenshots of the project's own Sustainable Set walkthrough (`vp-walkthrough`, re-taken in round 3 with the UI hidden; stage 6 from its render mode). No external asset. The painted canvas stand-in for stage 6 was removed in round 3.
- Fonts on this page: Archivo (variable width) only, from `assets/fonts/archivo/` (SIL Open Font License, via @fontsource). The Azeret Mono labels were removed in round 3.
- Facts shown in the 3D walkthrough (stage panels, captions, footprint ledger) carry their sources in each stage's "Sources" list inside the walkthrough (`resources/sustainable-set/stations/*.js`, `meta.sources`).
- `assets/walkthroughs/loc-*.jpg` — thumbnails cropped from the project's own Desert Island tour panoramas (`resources/desert-island/p_*.jpg`); the 360° hero loads those panoramas directly.
- No JS libraries; the panorama viewer is a small hand-written WebGL shader.

## going-green.html (teach-1), resources/going-green/, resources/desert-island/
Round 3:
- `assets/going-green/*.webp` were recaptured with Playwright from the updated tool `resources/going-green/index.html` (3D island game, the 360° power stop, station hub, station meter, results on a phone). No external imagery. The unused `station-power.webp` and `tool-cover.webp` were deleted.
- `resources/going-green/g_*.jpg` (10 gateway pictures) and `led-wall.jpg` are reprojected crops of the project's own 360° panoramas `resources/desert-island/p_*.jpg`. They replace 10 embedded AI-generated portrait images with text baked in, and a CSS-drawn LED wall. The duplicate `p_*.jpg` copies inside `resources/going-green/` were deleted; the tool now loads `../desert-island/p_*.jpg`.
- `resources/desert-island/index.html` now loads `p_*.jpg` from its folder; the embedded base64 copies and the procedural stand-in panorama generator were removed.
- three.js r128 (MIT) is the vendored `assets/vendor/three-r128.min.js`; the CDN fallbacks were removed. `assets/vendor/three-r128-GLTFLoader.js` and `three-r128-SkeletonUtils.js` are the r128 `examples/js` builds (MIT), loaded only by the island game.
- `resources/going-green/people/people.glb`: the player's role figure and the island crew are rigged MakeHuman bodies (CC0 1.0, via the ara3d-data npm package) with walk and idle clips retargeted from the three.js examples' Mixamo animations, built with the walkthrough's people pipeline (going-green repo, `vp-walkthrough/assets/models/people/_build/build.py`, `roster-game.json`). They replace the earlier block figures, which remain as a fallback while the file loads. `face-*.webp` (role cards) and `host.webp` (the floor manager) are renders of the same figures. Casting: every figure wears a comparable business suit and no role follows ethnicity (the director is of mixed heritage, the runner white, the floor manager Asian).
- Fonts (self-hosted woff2 from @fontsource, SIL Open Font License 1.1), used by the page and both tools:
  Sofia Sans Extra Condensed (Lettersoup / Botio Nikoltchev & Ani Petrova), display — `assets/fonts/sofia-sans-extra-condensed/`;
  Libre Franklin (Impallari Type), text — `assets/fonts/libre-franklin/` (@fontsource/libre-franklin 5.3.1).
- Removed from these files: Saira Stencil One, Courier Prime, Permanent Marker, and the Google Fonts links (Space Grotesk, Space Mono, Bodoni Moda) in the tools.
- Data cited on the page and in the tools: BFI/Arup/BAFTA albert (2020) *A Screen New Deal*; Sustainable Production Alliance (2021) *Close Up*; US DOE *Guide to Energy-Efficient Lighting*; IEA (2025) *Energy and AI*; Li, Yang, Islam & Ren (2023) arXiv:2304.03271, accepted by *Communications of the ACM*.
- No other JS libraries; the meter gauge on the page is hand-drawn SVG.

## displaced-shoot.html (film-2)
- `assets/displaced-shoot/poster.jpg` (at 4.5 s) is a frame extracted with ffmpeg from the project's own `videos/the-displaced-shoot.mp4`: the one-minute version (60.4 s, 1280x720), made by Pietari Kääpä with Claude, ChatGPT, Seedance and Gemini. `assets/home/thumbs/ds-1–4.jpg` come from the same film.
- Fonts (self-hosted woff2 from @fontsource, SIL Open Font License 1.1):
  Antonio (Vernon Adams) — `assets/fonts/antonio/`;
  Atkinson Hyperlegible (Braille Institute) — `assets/fonts/atkinson-hyperlegible/`;
  Spline Sans Mono (Eben Sorkin / SorkinType), player timecode only — `assets/fonts/spline-sans-mono/`.
- Data: International Energy Agency (2025) *Energy and AI* (415 TWh in 2024, about 945 TWh by 2030). The 12 tCO2 / 0.5 kg CO2 comparison shown in the film is the film-maker's own estimate and is labelled as such.
- No JS libraries.

## index.html (home)
Round 3 (The Displacement Machine):
- Removed: the five Poly Haven stand-in chapter backgrounds (`compute/power/water/ground/scrap.jpg`) – they did not show the places named and were placeholders; the fake text-prompt bar and "Generate" button; the "Rec"/timecode HUD; DM Mono.
- `assets/home/set-aurora.jpg` is a still from an earlier render of stage one (northern Lapland) of the project's own film *The Sustainable Set*, made in the project's 3D virtual studio (`resources/sustainable-set/`). It is not a frame of the current `videos/the-sustainable-set.mp4`, whose render adds captions and labels.
- `assets/home/thumbs/*.jpg` are timeline thumbnails made from project material: `gg-*` and `vs-1..4` are taken from the `resources/desert-island/p_*.jpg` panoramas, `vp-1/2` are frames from `videos/from-virtual-production-to-ai.mp4` (0:50, 1:18), `ss-3/4` are cropped from `assets/stills/`, `ss-1/2` are film frames. `ds-1..4` were re-made in round 3 with ffmpeg from the finished `videos/the-displaced-shoot.mp4` (0:01, 0:03, 0:08, 0:10.5), replacing crops of storyboard stand-in frames.
- `assets/home/land.js` holds land dots sampled on a Fibonacci sphere from Natural Earth 1:50m land (public domain), using the `world-atlas` package (ISC) with d3-geo/topojson-client at build time only. No runtime library is used.
- Fonts (self-hosted woff2 from @fontsource, SIL Open Font License 1.1): Anybody variable, width + weight axes (Tyler Finck / Etcetera Type Co), `assets/fonts/anybody/`; Instrument Sans 400/600 (The Instrument Sans Project Authors), `assets/fonts/instrument-sans/`.
- Figures and places: every one is cited on the page (footer "Sources", 1–12): IEA *Energy and AI* (2025); Loudoun County *Data Centers: The Loudoun Story*; EirGrid *Data Centre Constrained Area Overview* (May 2026); CSO Ireland *Data Centres Metered Electricity Consumption 2025* (2026); OPB (15 Jan 2026) on The Dalles; Context/Thomson Reuters Foundation (2024) on Colón, Querétaro; Albemarle *Salar de Atacama*; NASA Earth Observatory *Copper Mining at Chuquicamata*; Amnesty International (2023) *DRC: Powering Change or Business as Usual?*; TSMC *TSMC Fabs*; Huo et al. (2007) *Environmental Health Perspectives* on Guiyu; Baldé et al. (2024) *Global E-waste Monitor 2024*.

## Round 3, later edits
- `how-made.html` (new): pictures are the existing `assets/sustainable-set/poster.jpg`, `assets/walkthroughs/stage-lapland.jpg` and `assets/displaced-shoot/poster.jpg`. Footprint rows are measured: the Film 1 render log and Playwright transfer sizes. No energy figure is given for the render or the agent build.
- `videos/the-displaced-shoot.mp4`: Pietari Kääpä's one-minute film. In December 2026 its three text cards (0:15, 0:39, 0:52) were corrected with ffmpeg: garbled wording fixed, and the data-centre card updated to the IEA's 2026 figures (485 TWh in 2025, 950 TWh by 2030; IEA, *Key Questions on Energy and AI*, 16 April 2026). Replacement text set in Inter Display Bold (SIL OFL).
- `videos/the-displaced-shoot.vtt`: a caption track with the corrected on-screen text.
- `videos/the-sustainable-set.mp4`, `.srt`, `.vtt` and the new `the-sustainable-set-480p.mp4`: re-rendered in round 3 from the walkthrough with `tools/render-film.mjs` (software WebGL), encoded with ffmpeg. The stills in `assets/sustainable-set/` were re-extracted from the new film.
- Further reading (index and going-green): Bozak (2011, Rutgers UP), Vaughan (2019, Columbia UP), Parikka (2015, University of Minnesota Press), Cubitt (2017, Duke UP), Crawford (2021, Yale UP), each checked against publisher or library records.
- Going Green tool and page: the Task 2 options carry a kind (physical, AI, non-fix) and are scored so an AI answer never beats a non-AI fix at the same station (Station 8 exempt). The score appears only after a one-line reason.

## index.html (landing page)
- Design: supplied by the project owner (Pietari Kääpä), "Displaced Machine landing page" export, version A (full-bleed hero).
- `assets/landing/ai-film-set.jpg`: AI-generated image supplied by the project owner, as stated in the page's disclaimer.
- Fonts, self-hosted from @fontsource (SIL Open Font License 1.1): Space Grotesk, Inter, IBM Plex Mono (`assets/fonts/space-grotesk/`, `inter/`, `ibm-plex-mono/`, licence files alongside).

## Sustainable AI Podcast (podcast.html)

- Episodes, scripts, story summaries and transcripts: the Sustainable AI Podcast, a daily briefing designed by Pietari Kääpä and produced with Claude from published reporting. The site keeps only the five most recent episodes: every five days a scheduled task copies the newest five from the briefing (`tools/podcast-sync.mjs`) and deletes the rest.
- Voices "Max" and "Nova" are synthetic (text-to-speech). Audio re-encoded to 40 kbit/s mono AAC for the site.
- Each story links to the report it summarises; those reports belong to their publishers.
- Home page thumbnails `assets/home/thumbs/pc-1..4.jpg`: waveforms drawn from episode audio with ffmpeg.

## Project Design (project-design.html) and Ethics and footprint pages (ethics/*.html)

- Drafted by Claude agents for the author: ethics research, emissions estimates, visual design, a critical-friend review and a check of that review; the page discloses this at the top. Every source carries a label saying how it was checked.
- Charts are hand-written inline SVG built from the estimates file; no chart library.

## The Displacement Ledger (ledger.html, assets/ledger/)

- A briefing tool for screen funders, made in a Claude chat on 11 December 2026 and handed over on the `displacement-ledger` branch. Brought into the site with the site's tab bar and the Project Design sub-tabs, and linked from a new section on `project-design.html`.
- The Google Fonts link was replaced with the site's self-hosted Archivo and Atkinson Hyperlegible (SIL OFL); the page makes no network requests beyond its own files.
- `assets/ledger/clips/` (eight 640 px clips with stills) are cut from the project's own films, The Displaced Shoot and The Sustainable Set. On 12 December 2026 the five Sustainable Set clips were recut from the current render (same timecodes) and the data-centre clip was moved to stage six, which its caption names (it had shown the LED lighting stage). The hero clip is now 3 to 15 s of The Displaced Shoot, footage without on-screen titles, so no text sits behind the page heading.
- `assets/ledger/displacement-ledger.zip` is the page, clips and fonts (with their licences) as one folder that works offline.
- Energy and grid factors were checked against `resources/sustainable-set/stations/ai-impacts.js` and match (video ≈0.19 kWh/s, images ≈2.9 kWh per 1,000 with PUE 1.54, prompts ≈0.3 Wh; grids 30 / 125 / 224 / 662 g/kWh). The albert category split and the 0.4 t residual are assumptions and are labelled as such on both pages.

## Layout pass, 12 December 2026

- Home: the film still stays at the top of the page and scrolls away, instead of shrinking into a corner that followed the scroll over the globe. The globe's "Diagram, not measured flows" label was removed; the notes now explain that the lines show connections, not amounts. On phones the place labels stack above the globe instead of over it. The "Five ways in" titles and lines sit under the picture strips, and the Sustainable Set strip uses frames from the current render.
- The tab bar slides away while scrolling down and returns on scrolling up, at the top and at the end of a page. Players on the film and podcast pages and the walkthroughs location picker were resized or spaced so the tab bar does not cover them on the first screen.
- Going Green: the collage captions sit under the screenshots, the tool's "Part 1 / Part 2" tags no longer overlap the card headings, and `island-world.webp` was recaptured with the current figures.
- An audit agent checked every page at 1440 and 390 px for covered content; the fixes above follow its report.

## Review fixes, 13 December 2026

Two critical reviews of the site (an environmental media scholar's and a production sustainability manager's) were commissioned as AI agents. First round of changes:
- The Displaced Shoot: the closing card that set "at least 12 tCO₂" against "~0.5 kg" was re-cut. It now reads "The shoot it replaced was never costed. Made with AI: an estimated 1–11 kg CO₂e." (Inter Display Bold, over the original black card, same timing). The range was updated in December 2026 once the number of generations was known. The two chapter stills that showed earlier card text (`ch7.jpg`, `ch9.jpg`) were regrabbed from the current film.
- The Displacement Ledger no longer uses a 12 t baseline or a 0.5 kg default. Defaults follow the Project Design estimate for The Displaced Shoot; the conventional shoot is entered by the user, and an avoided-emissions figure appears only when that estimate comes from a planned shoot. `ds-ledger` clip recut from the current film; the download zip rebuilt.
- Unfinished drafting (placeholders, notes to the author and "awaiting the author's answer" blocks) removed from Project Design and the ethics pages, along with duplicated open-question lists and the comparison of the agent build with 300 hours of human work.
- Desert Island tour: options are shuffled each visit, and locations are weighted by their rough share of a location shoot's footprint (weights in the page source). Going Green: answer order is shuffled once per browser.

Second round, 13 December 2026:
- The Sustainable Set, stage five, rebuilt and re-rendered (film and walkthrough). The comparison is now a location shoot (tungsten and an HMI on a diesel generator outside) against LED panels, and against the LED stage with its wall, render computers and cooling counted (30 kW + 4 kW, cooling at 1 kW per 3 kW of heat; assumptions shared with stage six). The lamp saving (about 85%) is kept apart from the fuel saving, and the stage day is compared on the 2024 GB grid (NESO) and the 2024 world average (Ember). The generator no longer stands inside the sound stage: it was replaced by a stage power cabinet. Stills `led-1`–`led-3` regrabbed. The earlier "over 90%" caption is withdrawn.
- Stage one's caption "Nobody flew to the Arctic…" now notes that a real stage would still send a small team to film or scan the location; frames 636–827 re-rendered.
- Stage six's footprint ledger has a line for LED-stage preparation days (pre-light, calibration, content build), and the walkthrough's power meter now counts stage cooling. The ethics page for the virtual sets cites the Sony Pictures/ICF (2022), Filmakademie Baden-Württemberg (2022) and UCLA/SPA (2023) studies of LED-stage production.
- Game options corrected after the production review: HVO shuttle boats instead of electric ones on an island with no grid; a battery-hybrid generator on certified HVO as the best power choice; no AI deletion of camera originals before verified backups; ordering to the call sheet instead of AI meal forecasting; cabins instead of tents; local consultation scored above a desktop recce; catering's main impact is the menu (Poore and Nemecek 2018); trade-offs added to the 3D game's stage answers.
- Home page: the Fosen case (Supreme Court of Norway, HR-2021-1975-S) added to the globe's grid chapter.

Re-cut, 14 December 2026:
- The Sustainable Set shortened from 4:44 to 3:50 and re-rendered in full (5,532 frames). Stages one to five run 26 seconds instead of 32, stage six 49 instead of 62, the corridor moves 4 seconds instead of 5 and the closing move 19 instead of 24. Overlapping captions were merged or dropped; no figure was changed. The film page's chapter times, source timestamps and stills follow the new cut.
- Second rework the same day, now 3:57 (5,688 frames). Stage three is no longer a ruined city: it is a narrow shopping street at night in light rain, with shop signs, wet-road reflections, a noodle stall, parked cars and passers-by, some under umbrellas. The man waiting in the flood's bus shelter was removed. Stage labels now appear once per stage instead of popping in and out as the camera pans. The cooling-plant plumes in stage six are softer. The captions were rewritten as flowing narration, and the intro, now 15 seconds, states the film's purpose and that its 3D engine was built with Claude. No figure was changed.
- Realism pass, 15 December 2026: wet-road reflections on the shopping street and the flood quay, screen-space ambient occlusion, procedural weathering of floors and buildings, and a light film grade (halation, grain). No new texture files. Re-rendered in full (5,688 frames, about 25 minutes).

## Eco Noir, 22 December 2026

- `eco-noir/videos/*.mp4` (16 clips): generated with Google's AI video tools by Pietari Kääpä; the content credentials are kept in the files. Game page written by Claude to Kääpä's brief. Fonts: Antonio, Atkinson Hyperlegible, Spline Sans Mono (SIL Open Font License).
- `assets/eco-noir/poster.jpg` and `assets/home/thumbs/en-1.jpg` to `en-6.jpg`: frames from those clips.

## Podcast withdrawn, 23 December 2026

- The Sustainable AI Podcast page, its episodes and its home-page thumbnails were removed from the site. The footprint of making it is still recorded on Project Design.


## sustainable-set.html (film-1)
- `assets/sustainable-set/*.jpg` — stills extracted with ffmpeg from `videos/the-sustainable-set.mp4` (project's own film).
- `videos/the-sustainable-set.vtt` — converted with ffmpeg from the project's `.srt`.
- Fonts (self-hosted woff2 from @fontsource, SIL Open Font License 1.1):
  Big Shoulders Display (Patric King / Tyler Finck) — `assets/fonts/big-shoulders-display/`;
  Martian Mono (Evil Martians) — `assets/fonts/martian-mono/`;
  Instrument Sans (Instrument) — `assets/fonts/instrument-sans/`.

## walkthroughs.html (teach-2)
- `assets/walkthroughs/stage-*.jpg` — frames rendered headlessly from the project's own Sustainable Set walkthrough (`vp-walkthrough`, film/render mode, overlays hidden). Stage 6 ("The cost of AI") data hall is painted at runtime in canvas, no external asset.
- `assets/walkthroughs/loc-*.jpg` — thumbnails cropped from the project's own Desert Island tour panoramas (`resources/desert-island/p_*.jpg`); the 360° hero loads those panoramas directly.
- Fonts (self-hosted woff2 from @fontsource, SIL Open Font License 1.1):
  Archivo variable, width + weight axes (Omnibus-Type) — `assets/fonts/archivo/`;
  Azeret Mono (Displaay) — `assets/fonts/azeret-mono/`.
- No JS libraries; the panorama viewer is a small hand-written WebGL shader.

## going-green.html (teach-1)
- `assets/going-green/*.webp` — screenshots captured with Playwright from the project's own teaching tool `resources/going-green/index.html` (3D island, 360° location card using the project's `p_power.jpg`, station hub, meter, field report). No external imagery.
- Fonts (self-hosted woff2 from @fontsource):
  Saira Stencil One (Omnibus-Type, SIL OFL 1.1) — `assets/fonts/saira-stencil-one/`;
  Sofia Sans Extra Condensed (Lettersoup / Botio Nikoltchev & Ani Petrova, SIL OFL 1.1) — `assets/fonts/sofia-sans-extra-condensed/`;
  Courier Prime (Quote-Unquote Apps / Alan Dague-Greene, SIL OFL 1.1) — `assets/fonts/courier-prime/`;
  Permanent Marker (Font Diner, Apache License 2.0) — `assets/fonts/permanent-marker/`.
- No JS libraries; the meter gauge is hand-drawn SVG.

## displaced-shoot.html (film-2)
- `assets/displaced-shoot/frame-*.jpg` — storyboard frame backgrounds made from Poly Haven tonemapped HDRI panoramas (CC0, https://polyhaven.com/license), reprojected from equirectangular to a 2.39:1 rectilinear view and colour-graded by us:
  frame-01, frame-02 `cambridge` · frame-03 `ferndale_studio_12` · frame-04 `autumn_road` · frame-05 `misty_pines` ·
  frame-06 `boiler_room` · frame-07 `pine_attic` · frame-09 `autumn_meadow` · frame-10a `evening_field` ·
  frame-10b `lakeside_dawn` · frame-10c `belfast_open_field` (all https://polyhaven.com/a/<name>).
- `assets/displaced-shoot/frame-08.jpg` — Poly Haven texture `wood_table_001` (CC0), diffuse map, rotated/cropped.
- All overlays (LED volume, smoke, holographic panels, server lights, storyboard sketches, AR carbon layer, saplings, titles) are drawn live in canvas; no people are depicted.
- Fonts (self-hosted woff2 from @fontsource, SIL Open Font License 1.1):
  Antonio (Vernon Adams) — `assets/fonts/antonio/`;
  Spline Sans Mono (Eben Sorkin / SorkinType) — `assets/fonts/spline-sans-mono/`;
  Atkinson Hyperlegible (Braille Institute) — `assets/fonts/atkinson-hyperlegible/`.
- No JS libraries. The film slot plays `videos/the-displaced-shoot.mp4` once that file exists.

## index.html (home)
- `assets/home/compute.jpg, power.jpg, water.jpg, ground.jpg, scrap.jpg` are chapter backgrounds reprojected from Poly Haven tonemapped HDRI panoramas (CC0, https://polyhaven.com/license) to a 16:9 rectilinear view and darkened in CSS. They are atmospheric stand-ins, labelled as such on the page, and do not show the places named on the globe:
  compute `boiler_room` (Oliksiy Yakovlyev) · power `spruit_dawn` (Greg Zaal) · water `dam_wall` (Dimitrios Savva & Jarod Guest) ·
  ground `minedump_flats` (Dimitrios Savva & Jarod Guest) · scrap `distribution_board` (Sergej Majboroda). All are at https://polyhaven.com/a/<name>.
- `assets/home/set-aurora.jpg` is a frame (0:52) extracted with ffmpeg from the project's own `videos/the-sustainable-set.mp4`.
- `assets/home/thumbs/*.jpg` are timeline thumbnails made from project material: `gg-*` and `vs-3/4` are reprojected from `resources/desert-island/p_*.jpg`, `vs-1/2` and `ss-3/4` are cropped from `assets/stills/`, `ss-1/2` are film frames (0:52, 1:32), and `ds-*` are cropped from `assets/displaced-shoot/frame-03/06/09/10b.jpg`.
- `assets/home/land.js` holds land dots sampled on a Fibonacci sphere from Natural Earth 1:50m land (public domain), using the `world-atlas` package (ISC) with d3-geo/topojson-client at build time only. No runtime library is used.
- Fonts (self-hosted woff2 from @fontsource, SIL Open Font License 1.1):
  Anybody variable, width + weight axes (Tyler Finck / Etcetera Type Co) is in `assets/fonts/anybody/`;
  DM Mono (Colophon Foundry) is in `assets/fonts/dm-mono/`.
- Figures and their sources: IEA (2025) *Energy and AI* gives data centres about 415 TWh in 2024, about 1.5% of global electricity. CSO Ireland (2024) *Data Centres Metered Electricity Consumption 2023* gives 21% of metered electricity.

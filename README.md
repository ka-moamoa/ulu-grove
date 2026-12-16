# ʻUlu Grove

[Open the 3D field planner](https://ka-moamoa.github.io/ulu-grove/)

How much room will a grower have for kalo and ʻuala as an ʻulu orchard matures? Try two layouts on the same fictional 40 × 30 m plot near Hilo. This independent development preview is a discussion aid. It has no real farm records, boundaries, sensor feeds or site-specific yield estimates.

## A two-minute field exercise

1. Choose **Compare**, drag the divider and advance from year one to year ten. The plots have the same beds. A has an extra row of four trees.
2. Select **Crowns**, then the overhead map icon. In year eight, the middle tree row starts reaching beds. Select a bed to inspect its open area and try a different planting month.
3. Copy A to B in **Edit layout**. Move trees or beds, try a later planting year, and compare again. Two layouts with the same tree ages can have the same benchmark harvest and different open bed area.
4. In **Assumptions**, try a narrower canopy or later fruiting. Both layouts run under the same settings. Choose **10-year report** to export annual results.

Drag to orbit, shift-drag to pan and scroll or pinch to zoom. To edit with the keyboard, select an editing tool, focus the field and use the arrow keys and Enter. Undo with Ctrl/Command + Z. The file menu saves or restores a JSON plan. Use it to move between browsers. The app also tries to save your latest plan locally.

## How to read the numbers

| Starter layout | Trees | Total ʻulu in years 1–10 | Bed area outside crowns in year 10 |
|---|---:|---:|---:|
| A | 12 | 7,440 lb | 154.9 of 192 m² |
| B | 8 | 4,960 lb | 192 of 192 m² |

**Harvest.** At age one a newly planted tree enters the [Hawaiʻi ʻUlu Cooperative reference table](https://ulu.coop/cultivars), which assumes suitable habitat, optimal management and active harvest. Its first ten annual values sum to 620 lb per tree. Each tree contributes independently. A delay shifts the reference curve to the right. A setback reduces one calendar year's harvest by a user-selected percentage. These scenarios cannot resolve the effect of density, disease, cultivar, weather or a polyculture on yield. In particular, adding trees increases the reference total even if crowns overlap. Check the number of overlapping pairs beside any production estimate.

**Space.** Each editable square is 5 × 5 m. A co-crop bed reserves a central 4 × 4 m footprint from its start year. A crown is a disk with diameter equal to the selected mature width times the smaller of 1 and (0.095 + 0.0905 × age). This illustrative curve reaches the selected width at age ten. A 25 cm sampling grid measures coverage by the union of the disks, clipping to plot boundaries. Open bed area counts samples within a bed outside every disk. It describes overhead geometry only. Sun angles, light transmission, roots, competition, crop survival, yield and work access require separate evidence.

**Time.** The [Co-op calendar](https://ulu.coop/co-crop-management-calendar) supplies the harvest windows for one planting of kalo or ʻuala and the January–July delivery target. Confirm timing and purchase with the Co-op. Beds are space reservations, with no assumed succession or repeated harvest. In particular, check [ʻuala rotation guidance](https://ulu.coop/uala-production-guide) before planning another planting.

**Site.** Each square can have one field-check mark for exposure, wetness or dryness. These and variety labels are planning notes. They do not change production. The opening marks are fictional. The [O.K. Farms example](https://ulu.coop/ok-farms-1-year-anniversary-blog) inspired the alley exercise. The scene does not reproduce that property.

**Privacy.** All geometry and calculations run in the browser without an API. The app does not send layouts to a server. Opening reference links leaves the page. Avoid sharing sensitive farm details in online forms or exported files.

## Build and check

Use Node.js 22 and npm. Run `npm ci`, `npm test`, then `npm run build`. The output is one portable HTML file at `docs/index.html`. Open it in a WebGL 2 browser or serve the docs directory as static files. GitHub Pages publishes the docs folder from main. Rebuild and commit the HTML with any source changes.

For browser checks, use `npx playwright install chromium` then `npm run test:browser`. The optional CHROME variable points to an existing Chromium executable. Set DEMO_URL to exercise an already deployed copy. Browser checks run in temporary profiles and write captures to checks/.

- `src/model.js` has the field layout, production, calendar, geometry and import checks.
- `src/scene.js`, `src/land.js`, `src/farm.js` and `src/crops.js` generate the landscape and crops in Three.js.
- `src/main.js` handles editing, reporting, comparison and local files.
- `licenses/` contains notices for Three.js, Lucide, Manrope and IBM Plex Mono. These are embedded in the HTML.


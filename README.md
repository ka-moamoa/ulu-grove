# ʻUlu Grove

[Open the 3D field planner](https://ka-moamoa.github.io/ulu-grove/)

How much room will a grower have for kalo, ʻuala and a grazing visit as an ʻulu orchard matures? Which windbreaks could shelter the pasture and reach the tree crowns? Try two layouts on the same fictional 40 × 30 m plot near Hilo. This independent development preview is a discussion aid. It has no real farm records, boundaries, sensor feeds or site-specific yield estimates.

## A two-minute field exercise

1. Choose **Compare**, drag the divider and advance from year one to year ten. The plots have the same beds. A has an extra row of four trees.
2. Select **Crowns**, then the overhead map icon. In year eight, the middle tree row starts reaching beds. Select a bed to inspect its open area and try a different planting month.
3. Copy A to B in **Edit layout**. Move trees or beds, try a later planting year, and compare again. Two layouts with the same tree ages can have the same benchmark harvest and different open bed area.
4. In **Assumptions**, try a narrower canopy or later fruiting. Both layouts run under the same settings. Choose **10-year report** to export annual results.

Drag to orbit, shift-drag to pan and scroll or pinch to zoom. To edit with the keyboard, select an editing tool, focus the field and use the arrow keys and Enter. Undo with Ctrl/Command + Z. The file menu saves or restores a JSON plan. Use it to move between browsers. The app also tries to save your latest plan locally.

## Try a grazing visit

Open [Pasture](https://ka-moamoa.github.io/ulu-grove/#pasture) and choose **South** in layout A. Tap squares to change the fence. Advance through the years to see how much of the available pasture lies beneath crowns. The paddock, tree guards and windbreaks belong to each layout. Both layouts share the livestock and weather settings.

In the starter plan, the south paddock has a 100 m perimeter and covers 400 m². Four guards leave 384 m². Five nonlactating 50 kg sheep visiting for two days need 8.5 kg of dry matter (DM). That works out to about 222 kg of usable DM per hectare, rounded up. Enter a local estimate **after** allowing for residual forage and losses to check for a shortfall. Leaving the field blank keeps supply unknown. This exercise covers one visit. It cannot establish annual carrying capacity, forage regrowth or how much sunlight reaches the grass.

- **Intake.** Demand equals head count × live weight × days × daily intake fraction. [UH CTAHR PRM-4, table 1](https://www.ctahr.hawaii.edu/oc/freepubs/pdf/PRM-4.pdf#page=2) gives 1.7% for sheep and 2% for cattle, rising to 4% and 2.6% during lactation.
- **Fence.** A co-crop excludes its entire 25 m² square from the planting year onward. The perimeter counts all exposed 5 m edges, including around excluded beds. A guarded tree reserves 4 m² and an unguarded trunk reserves 1 m². The model defers a whole connected paddock if it contains an unguarded tree aged one through four. Squares connect along shared edges. Try switching guards off in year one and then advancing to year five.
- **Field evidence.** The [Co-op guide, pp. 12–14](https://ulu.coop/files/Ulu_Agroforestry_Guide.pdf#page=13) describes hair sheep and trunk protection at Island Harvest in Kapaʻau. The [Hāna Ranch example on Maui](https://ulu.coop/silvopasture-at-hana-ranch) discusses cattle exclusion and cages. The four-year cutoff and guard footprints are illustrative choices. Check browsing, bark protection, water, access, rest periods and harvest hygiene at each site. The 3D scene shows at most twelve animals.

## Test a windbreak on Hawaiʻi Island

[Open the east vs south trial](https://ka-moamoa.github.io/ulu-grove/?trial=edges#storms) for matching orchards, beds and pasture. The browser saves this example separately. Layout A has an 8 m east row and layout B has an 8 m south row. In year eight, choose Hilo and open **Test settings** to compare how many tree tops are in the lee at the sampled peak during Iselle. Switch to Kona and repeat. The counts change from 9 and 0 to 2 and 10. The rows span their respective edges, so their lengths differ too. The **10-year report** also gives the peak comparison. Use **Restore starting layouts** in the file menu to repeat the trial.

Open [Storms](https://ka-moamoa.github.io/ulu-grove/#storms) in year eight. In layout A, keep only the east row. Select **Iselle · 2014** and **Peak**. Compare the following cases on the starter plot. The lee is the area downwind within the model’s possible shelter range.

| Station wind from | East row height | Pasture in lee | Beds in lee | Tree tops in lee |
|---|---:|---:|---:|---:|
| Hilo, 080° at 28 kt | 3 m | 288 of 384 m² | 144 of 192 m² | 0 of 12 |
| Hilo, 080° at 28 kt | 8 m | 384 of 384 m² | 192 of 192 m² | 9 of 12 |
| Kona, 150° at 24 kt | 8 m | 25 of 384 m² | 32 of 192 m² | 2 of 12 |

Try adding a south row at Kona. Replay the reports to see how the footprint changes as winds turn. Changing the station changes the reference wind while keeping the same plot. Local ridges, drainage winds and buildings can give a farm a different exposure. **Custom wind** accepts a direction and speed from a site measurement or a hypothetical scenario.

**Weather sources.** The [station archive](data/README.md) covers 327 irregular observations from Hilo, Kona and upland Bradshaw for one UTC day each during Iselle and Hone. The display uses Hawaiʻi time. Peak selects the highest reported wind speed. Gusts appear separately. The [WeatherNext 2 Mini replay](https://ka-moamoa.github.io/ulu-grove/#hone) offers four retrospective runs for Hone at four regional grid points. Each run samples 10 m wind and six-hour rainfall six times over 36 hours. The [experiment notes](weather/README.md) document the ERA5 initialization, model credits and reproduction steps. A 1° grid cannot resolve a farm. Four runs cannot establish probabilities. Use official alerts for actual storms.

**Shelter.** Select field edges to place continuous rows of a fixed height H. At each square center, the model traces the wind back to the first boundary it crosses. [USDA windbreak guidance](https://www.fs.usda.gov/nac/assets/documents/agroforestrynotes/an25w01.pdf#page=4) and [Pacific windbreak guidance](https://training.oahurcd.org/wp-content/uploads/2024/02/Multi-Purpose_Windbreaks_for_Hawaii__Wilkinson_Elevitch.pdf#page=7) inform the geometry. The illustrative shelter weight rises from half strength at the row to full strength at 2H, stays there to 5H and falls to zero at 10H. It scales with wind alignment to the row normal, row length divided by 11H (capped at one), and the fraction of H above the target. A tree top at or above H receives zero shelter. The footprint counts any positive weight. Actual protection depends on windbreak density, gaps, durability and local terrain.

The single-edge comparison uses the highest sampled wind speed in the chosen sequence. It counts 25 m² per square with any modeled reach, with each edge tested alone at the selected height. Tied edges share the label. It describes potential ground coverage at that moment. It does not rank whole-storm performance, crown protection or crop value.

**Loss test.** The map shows one moment. **Test settings** compares the whole sequence with and without barriers. For each tree, the model reduces each wind speed by the shelter weight times an assumed maximum reduction (initially 30%). It takes the highest remaining speed in knots, then applies a single harvest loss fraction of `min(1, assumed loss at 30 kt × (peak / 30)²)`. The default loss at 30 kt is 25%. Both percentages and the response curve are unvalidated scenarios. Gusts and rain do not drive loss. The model omits flooding, tree death, regrowth and effects on forage and co-crop production.

Loss stays a preview until you apply it to one year in both layouts. It acts on harvest remaining after any manual setback. Editing a windbreak or weather setting recalculates the applied loss. The CSV includes preview losses, the year of application, updated totals, peak wind geometry and grazing results for all twenty layout-years. Earlier orchard-only plan files open with the starter grazing and storm settings.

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
- `src/fieldwork.js` calculates grazing, shelter, weather scenarios and extended CSV output. `src/fieldUI.js` contains the controls and research notes.
- `src/landuse.js` and `src/stock.js` draw fences, livestock, windbreaks and wind exposure.
- `src/scene.js`, `src/land.js`, `src/farm.js` and `src/crops.js` generate the landscape and crops in Three.js.
- `src/main.js` handles editing, reporting, comparison and local files.
- `licenses/` contains notices for Three.js, Lucide, Manrope and IBM Plex Mono. These are embedded in the HTML.

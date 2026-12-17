# ʻUlu Grove

[Project site](https://ka-moamoa.github.io/ulu-grove/) · [Open the 3D planner](https://ka-moamoa.github.io/ulu-grove/play.html) · [Teaser](https://ka-moamoa.github.io/ulu-grove/#film-teaser) · [Gameplay tour](https://ka-moamoa.github.io/ulu-grove/#film-tour) · [Lessons](https://ka-moamoa.github.io/ulu-grove/#watch)

Compare two planting layouts over ten years. See how much space remains for flooded loʻi kalo, ʻuala and livestock as ʻulu crowns expand. Start with a fictional 40 × 30 m block near Hilo or place the block on Hawaiʻi Island. This independent research preview uses public map layers and illustrative crop scenarios.

## Start Here for new farmers

[Start Here](https://ka-moamoa.github.io/ulu-grove/play.html?learn=1) · [Free Play](https://ka-moamoa.github.io/ulu-grove/play.html) · [Field workbook](https://ka-moamoa.github.io/ulu-grove/course.html) · [Print six pages](https://ka-moamoa.github.io/ulu-grove/files/course.pdf)

Plant an ʻulu beside an ʻuala bed and advance to first harvest. Compare two sites, leave access for a cart, manage shade and figure out whether you can pay for labor while the trees grow. Each lesson unlocks a tool or records a decision. **Show me** plays a two-second example. **Field task** pairs the decision with a farm observation and further reading. You can take a separate copy into Free Play at any point.

The [course and playtest notes](TRAINING.md) map ten lessons and two optional projects to [GoFarm Hawaiʻi’s published AgOrchard topics](https://gofarmhawaii.org/agorchard-courses/). This independent sequence uses the game’s small practice block and a separate one-acre workbook. Check local assumptions with a grower.

## Learn by playing

Choose one windbreak in the [classroom challenge](https://ka-moamoa.github.io/ulu-grove/play.html?lesson=storm). Make a prediction about twelve ʻulu in a 110-knot northeast wind, then play the ten-year timeline. Follow individual trees after the storm and compare the year-six and year-ten harvests. Change only the edge, repeat with new draws and save the evidence as a text file. Teams can answer orally, on a tablet or with the [printed activity and facilitator rubric](docs/files/classroom.pdf). A well-supported revision can earn full credit even when the prediction fails. Notes stay in the tab and the activity does not read or change saved plans.

The [interactive storm story](https://ka-moamoa.github.io/ulu-grove/#experiment) uses a different case, a custom easterly wind near Nāʻālehu. Run 1 shows one striking possible outcome at G6. The expected harvest difference is much smaller than this draw suggests. Keep the event, draw, plantings and all other management decisions fixed when comparing windbreaks.

[Spot four Hawaiian honeycreepers](https://ka-moamoa.github.io/ulu-grove/play.html?birds=1). Grove includes ʻapapane and Hawaiʻi ʻamakihi. Turn on Forest study in the bird journal for ʻiʻiwi and ʻakiapōlāʻau. Tap a moving or perched bird, or use Identify visitor. The journal saves discovered species IDs in this browser. The speaker turns on ambient calls for this session. See [bird research and photograph credits](BIRDS.md) and [recording credits, edits and licenses](BIRDSONGS.md). These are illustrative encounters. They have no effect on production, the storm model or species distribution estimates.

## Plan a five-layer food forest

[Open the food forest in 3D](https://ka-moamoa.github.io/ulu-grove/?example=forest) or [start the shared storm comparison](https://ka-moamoa.github.io/ulu-grove/?example=forest#compare) and press Play. These fictional layouts at the Laupāhoehoe shortcut save separately from a grower’s main plan. Layout A has eight ʻulu and early ʻuala. Layout B mixes seven managed ʻulu with emergent trees, understory crops, loʻi and a north–south access lane. Their windbreaks also differ. Use the example to compare entire systems. For a controlled trial, copy one layout and change only one input.

1. Open [Farm plan](https://ka-moamoa.github.io/ulu-grove/?example=forest#farm). Select B and switch years 3 and 4 to watch early beds give way to understory crops. Select a cell to set its planting month, retire a crop, schedule a successor or manage pruning. Click any empty square for plants that meet the example light and site checks. The 3D editor also includes a plant library.
2. Check the layout against your equipment width. A lane reserves 25 m² per square. Adjoining lanes must reach a plot edge. Check gates, actual vertical clearance, grade and turns in person. Plant a repeating pattern to set row spacing and counts or replace just the selected layout with a starting design. Undo is available.
3. Select **Sun** and a month. Compare ground hours under a crown with a neighboring bed. This layer uses the pin latitude and the current planting geometry. The annual mean drives the sample co-crop light adjustment. The Methods tab lists the assumptions for each crop.
4. Check **Calendar** for pruning, retirement, damage and recovery. A managed crown can trigger on height or diameter. The 3D animation shows the growth and cut. A cut changes shade and wind shelter, reduces harvest by the selected percentage, charges labor and optional equipment cost, and can be repeated. Only ʻulu receives direct wind damage.
5. Compare eight goals, strata and species counts in **Ecology**. The [ecology notes](ECOLOGY.md) explain the Pacific Islands NRCS and regenerative screens, including how the 5 m grid limits density checks. The results are for design review. Verify standards with local specialists.
6. Enter local prices, labor rates and crop assumptions under **Budget**. Check annual cash flow, break-even, storm-related losses, monthly labor and nursery stock. **Co-op** can combine consented supply files locally without transmitting plans or prices. See the [budget notes](BUDGET.md) for assumptions, privacy and omissions.
7. In **Print**, save a PDF of the selected layout and year, with an establishment schedule, projected annual cash and positions in metres from the northwest corner. Export a positions CSV for the entire decade. The regular JSON plan preserves planting schedules, crown rules, rates and ecological goals. Existing plans open with their previous planting geometry.

The design workflow draws on [AgroforestryX](https://www.agroforestryx.com/) and the [Co-op interplanting primer](https://ulu.coop/ulu-primer-cocrops). Growth, screening and production parameters are example inputs. The planner does not use a private variety dataset. See the [deferred research item](TODO.md).

## Growth, sunlight and pruning

[Species settings](src/species.js) assign design layers, growth parameters, light targets and rough environmental checks. The ʻulu screen follows the [Co-op site guide](https://ulu.coop/site-selection). For other species the ranges are illustrative. The pin offers a preliminary check against elevation, average rainfall and mapped drainage. These checks do not adjust the ʻulu harvest table. Loʻi require independently verified water access.

Non-ʻulu dimensions scale with the planted age divided by maturity age, capped at one and raised to the species exponent. Each scheduled cut caps dimensions only when a trigger is reached. The shortfall from the reference curve shrinks linearly over three years. The harvest penalty halves in year two and then expires unless another cut intervenes. This is an adjustable scenario. Consult the [Co-op pruning guidance](https://ulu.coop/pruning) on actual management.

The [sun model](src/sunlight.js) uses approximate solar declination and [solar hour-angle geometry](https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF). It samples the middle of each half-hour of solar time on the 15th of each month at the pin latitude or 19.7° N. It tests rays from the ground and plant top against opaque ellipsoids with the model crown radii. The ellipsoids occupy the top 70% of plant height, or 32% for palms. Results are direct hours on flat ground, averaged equally across months. Cloud, terrain horizons, edge rows, off-plot shade and diffuse light are excluded. Storm-year light uses pre-impact geometry. Missing and replanted trees change light the next year. Surviving storm injury affects harvest and keeps crown geometry unchanged.

## Watch the grove grow

[Start in year one](https://ka-moamoa.github.io/ulu-grove/#timelapse) and press **Play**. Switch to **Compare** to watch both layouts together. At 1× each year takes three seconds. Choose 0.25×, 0.5×, 1×, 2× or 4× before or during playback. Pause and resume anywhere, drag through the years or press the arrow keys on the timeline to step to a whole year. At year ten, Play restarts the time-lapse.

The 3D trees and crown outlines grow continuously between the two nearest annual results. New plants and fruit emerge gradually. Months show elapsed time in the animation. Fruit counts and the timing of growth are illustrative. Space, grazing and harvest figures use annual results. During a scheduled storm the live harvest falls as each tree encounters stronger wind. In **Storms** you can also step through wind observations within a single year.

The [field guide](https://ka-moamoa.github.io/ulu-grove/#guide) shows the arithmetic for your active layout and year. Use **Find a topic** to inspect the pin, grazing, wind, data sources and implementation. Variety names are notes. Place-based variety guidance is [on hold](TODO.md).

## Play one storm across two layouts

[Explore the Laupāhoehoe example](https://ka-moamoa.github.io/ulu-grove/?example=place#compare). Press **Play** or **Replay storm**. This fictional planting uses an archived Iselle wind sequence and a public town shortcut. Run 19 shows the full assumed strength of both local effects. Layout B has 8 m windbreaks along its east and south edges. The example saves separately.

Choose **Site** to tap **Gust** or **Wet ground** and show its pattern across the 3D grid. Tap a square to inspect it. **Use this site** updates the patterns on both layouts in probability mode. Compare two layouts before moving the pin. In the storm panel, **From pin** recalculates exposure as you change the event. A pin leaves an already scheduled wind source selected. Check the Event menu if you want the local Iselle or Hone replay.

[Watch neighboring trees face the same gust and saturated soil](https://ka-moamoa.github.io/ulu-grove/?example=patches#compare). Press **Play** for the ordinary ten-year comparison or **Replay storm** to jump to year five. Run 656 was selected to illustrate overlapping damage mechanisms. It uses a deliberately high 55% share of severe injuries counted as losses.

In **Add storm → Probability by exposure**, check **Local gust & saturated soil**. For manual circles choose **Place by hand** if pinned. Select **Gust** or **Wet soil**, then tap any square to place its center. The two layouts share both centers, the radius and the run number. Amber marks the gust and blue marks weaker root anchorage. A striped area receives both effects. Set either maximum to zero to turn off that effect. Uncheck the option to return to the original probability model. Saved plans keep their prior settings.

Tap a marker in the impact year to inspect local wind and the assumed reduction in anchorage. **Next run** changes the strengths and the tree draws in both layouts while preserving the regional weather and patch positions. The **10-year report** identifies lost trees for the same run under four different conditions. Then it shows the averages across strength combinations, odds of losing three or more trees and the pair within 10 m most likely to be lost together. See [evidence, arithmetic and an example](STORM-EVIDENCE.md#why-can-nearby-trees-fail-together).

[Try probability by exposure](https://ka-moamoa.github.io/ulu-grove/?example=risk#compare). Press **Play**. Two identical plantings face a hypothetical 110 kt east wind in year five. Only B has a windbreak. Tap a tree marker to see the local wind, four outcome probabilities and the draw for that square. **Replay storm** repeats it. **Next run** changes tree responses on both sides while keeping weather and design fixed. Open the **10-year report** for averages across possible runs, loss-count percentiles and the chance of losing at least one tree. These are conditional scenarios for one selected event.

[Revisit the fixed 75 kt example](https://ka-moamoa.github.io/ulu-grove/?example=wind#compare). Press **Play** to run ten years or **Replay storm** to jump to the event. In this custom scenario, open A loses 12 of 12 trees. With an 8 m east row and a different planting pattern, B loses two of eight. Both the layout and shelter change. Try turning off just B’s east row to isolate its effect. This example and the archived replay below each save separately from your own plans.

[Open the Nāʻālehu example](https://ka-moamoa.github.io/ulu-grove/?example=naalehu#compare) and press **Play**. A fictional field at the town shortcut uses the archived Iselle sequence. Layout A has 12 trees without rows. Layout B has eight trees behind north and east windbreaks and adds one more tree in year six. The example saves separately from your own work.

1. [Drop a pin](https://ka-moamoa.github.io/ulu-grove/#map) and choose **Use this site**. Choose **Edit layout A** to plant, move or remove trees and beds. Switch to **Layout B** to design its alternative. Choose **Done**.
2. Choose [Add storm](https://ka-moamoa.github.io/ulu-grove/#planstorm). Both layouts use the same wind sequence and timing. With a new pin the default replay uses archived hourly WRF forecasts near your location. Pick a year and recovery period, then choose each layout’s row heights and edges. Leave all edges clear on one side to test an open field.
3. Choose **Play A and B**. The regular timeline runs from year one through ten. Both cameras move together. At 1× the storm takes six seconds at the gold marker. The default hits in year five. You can pause, change speed, switch views, or choose **Replay storm**. Scrubbing to the marked year shows the result after the event.
4. Compare each layout’s harvest with its own no-storm harvest. The percentage lost helps compare different numbers of trees. In the three-year example each affected tree carries two thirds of its original penalty in year six, one third in year seven and none in year eight. Its age-based yield can rise during recovery. The **10-year report** shows the production lost across all affected years and the amount retained.

**Save storm** keeps the setup paused in year one. After changing either planting, return to [Compare](https://ka-moamoa.github.io/ulu-grove/#compare) and replay. The storm and both layouts save together on the device. **Remove storm** preserves the planting designs and rows. The plan file includes the pin, so share it only if you want the recipient to have that location.

## Let wind exposure determine tree loss

New storms use **Tree damage → Probability by exposure**. Older storms preserve **Manual only** or **Fixed threshold** until you change the mode in the storm dialog. Both sides get the same samples. At each sample, the model traces the path upwind from each planted tree to the field boundary. It applies the first edge’s shelter, then the strongest neighboring crown’s shelter to the remaining wind. Moving a tree can change the fate of trees behind it. The pin sets the wind sequence for an archived WRF event. The field’s hand-drawn site notes and slope do not adjust these winds.

The maximum nearby-tree reduction starts at 15%. For an upwind tree of height H and radius R, downwind distance d and sideways offset x, multiply this maximum by `(1 − x / (R + 0.1d)) × (1 − d / (6H)) × min(1, H / target height) × min(1, R / 4 m)`. Skip trees outside this reach or width. Crowns stay at their pre-storm positions and sizes during the wind sequence. Set the maximum to zero in **Loss and shelter assumptions** to isolate the row. If you set a positive **Windbreak failure** speed, reaching that incoming speed removes the layout’s row shelter immediately and the rows stay down. Zero keeps the rows standing.

The model checks each square’s draw against the rising local peak wind. The four outcomes are no damage, a crop hit, severe injury with survival and loss from production. The same run number reproduces the same draws. A tree that loses its whole crop may still recover. Set **50% severe damage (kt)** and **Lost if severe (%)** to explore uncertainty, including catastrophic outcomes. The default midpoint of 120 kt and loss share of 20% are illustrative. The [research brief](STORM-EVIDENCE.md) compares them with field observations and gives the equations, sensitivity tables and limitations.

Open **10-year report → Inspect every tree at impact** to see wind direction, incoming and local speeds at each tree’s peak, and the individual outcomes. The CSV separates automatic losses from the results after overrides and adds the run, assumptions, expected losses, loss-count range and expected ten-year harvest in probability mode. The JSON stores inputs and individual choices. Replay and scrubbing reproduce the same calculation.

## Follow individual trees and test catastrophic loss

In a scheduled storm, tap an amber percentage to see a tree's annual harvest, test a different recovery time or mark it lost. A red × stays at the site until a replacement is planted. A teal Y1, Y2 and so on indicates the replacement’s age. Recovery percentages track yield penalties and clear when the penalty reaches zero. They do not diagnose permanent growth suppression.

The **Tree outcome** control can keep a gap empty or replant one to five years after the storm. Replacements start at age one. The model recalculates canopy, bed space and pasture from the following year. In the regular timeline, individual choices save with each layout in JSON and the results CSV reports them. Weather and windbreak edits keep the choices for comparison. Moving, deleting or rescheduling a planting clears its individual choice. Removing the scheduled storm clears all such choices. The original planting remains available.

[Run the severe storm test](https://ka-moamoa.github.io/ulu-grove/?example=naalehu#severe) or choose **Severe storm test** from the storm dialog. The same planting appears with an example row and with no row. Choose layout A or B, storm year, direction, row height and edges. Both plots lose the full crop at impact. Set the share of trees beyond recovery in the open, the number an intact row might spare, and the time to replant. Switch to **Fails during storm** to test zero protection. You can also select markers to change recovery on an individual survivor or the replant timing at a lost tree. These trial choices apply to matching damage at that square on both sides. They reset on a new setup, and stay separate from the planner.

The severe test rounds losses to whole trees. It takes the selected count from a fixed spread of cells ordered by `(29 × cell index + 7) mod 48`. A standing row can spare at most the number of lost trees whose tops are in its geometric lee, taking the highest shelter weights first. Even weak shelter qualifies. Which trees are lost matters for mixed-age plantings. No weather speed or pin implies a death rate, and a fallen tree may survive in reality. The [evidence brief](STORM-EVIDENCE.md) reviews what was observed, what the equations assume and what to measure next.

## Isolate the effect of a windbreak on one planting

[Open the paired storm trial](https://ka-moamoa.github.io/ulu-grove/#recovery) and press **Play**. You can also choose **Try one planting with and without a windbreak** in the storm setup. Two cameras follow the same planting and terrain. One field has the selected windbreaks and the other has none. Drag or zoom to inspect both together. Use **Watch storm** to skip to the wind, or rewind to year one to play all ten years.

The starter example brings a hypothetical 45 kt east wind through layout A in year five. An 8 m row stands on the east edge. Playback starts one year before the storm. Each year takes three seconds at 1×, plus a six-second storm while tree age stays fixed. Pause anywhere. Seeking to the storm year shows the result after the wind has passed. **Results** compares annual ʻulu production to a no-storm baseline and exports the three series in one CSV.

| Year | No storm (lb) | With row (lb) | Without row (lb) |
|---|---:|---:|---:|
| 5 | 60 | 29.5 | 26.3 |
| 6 | 480 | 317.4 | 300 |
| 7 | 900 | 747.5 | 731.3 |
| 8 | 1,500 | 1,500 | 1,500 |
| All ten years | 7,440 | 7,094.4 | 7,057.5 |

**Settings** lets you choose layout A or B, the year of impact, one to five years to full production, windbreak edges and height, wind data, loss at 30 kt and maximum possible shelter. Opening the trial from **Storms** uses your selected wind source and rows. A pinned WRF event or an applied wind test also carries over. If there are no rows, the trial supplies the example east row. Settings inside the trial last until you return to the planner. A manual setback is included on both sides. The trial substitutes its event for the scheduled storm and leaves the saved plans unchanged.

**Exposure and recovery.** The display shows average wind speed across tree tops. Each tree's own highest shelter-adjusted speed determines its initial loss under the windbreak calculation below. Airport and model samples run in order with equal screen time, with a gradual entrance and exit for display. For a storm in year S with recovery duration R, the penalty in year Y from S onwards is `initial loss × max(0, 1 − (Y − S) / R)`. Apply that percentage to each year's age-based harvest after any manual setback. Even a tree too young to bear can carry a penalty forward. Trees planted later escape the storm. The bars show the share of each year's no-storm harvest retained. Empty years have no baseline crop. Cumulative pounds lost in earlier years stay lost.

**Limits.** A [Fiji orchard report after Cyclone Winston](https://pafpnet.spc.int/attachments/article/855/Pacific%20Island%20Breadfruit%20Market%20and%20Marketing%20Final%20Report%20%28March%202018%29_final.pdf#page=27) described fruiting again in roughly three months. A [Samoa risk assessment](https://documents.worldbank.org/curated/en/916131468300844687/pdf/701690ESW0P1160C00agriculture0samoa.pdf#page=31) estimated at least six months of lost production. Neither establishes when a Hawaiʻi orchard regains its full crop. The linear recovery and the three-year example are adjustable assumptions. The animation uses the penalty to illustrate foliage and fruit loss. Rain, branch motion and fallen debris are visual cues. The one-planting wind replay assumes surviving trees and intact barriers. It omits flooding, replacement, co-crop damage and changes to forage.

## Drop a pin on Hawaiʻi Island

1. [Open the island map](https://ka-moamoa.github.io/ulu-grove/#map). Tap land, choose a town or enter decimal coordinates such as `19.69, -155.13`. Try Hilo and Kailua-Kona in **Go to town**. Compare rainfall in the driest month and the directions of the strongest winds.
2. Switch between **Terrain**, **Rainfall**, **Soil** and **Wind**. **Sources** explains the resolution and uncertainty at the pin. Choose **Use this site** to tilt the 3D block, see planting guidance and enable local wind replays. Both layouts share the site. The pin uses USGS local relief, USDA drainage, UH rainfall normals, and regional wind. The two pinned storms also use the [modeled 24-hour rain amount before peak wind](atlas/wind/RAIN.md).
3. Choose **Preview rows for B** to inspect an alternative with ʻulu rows near the contour, ʻuala beds and windbreaks facing the leading strong-wind sector. Confirm **Replace layout B** only if you want to keep the trial. A stays intact. You can also test the suggested windbreak edges on the current layout.
4. Choose **Compare A and B in a storm** to play the shared event. For a closer look, choose **Replay storms** and compare the hourly wind model at the pin during Iselle or Hone with airport observations. Check whether the proposed row still offers shelter as the wind turns.

The terrain display approximates a slope. Verify contour, soil depth, drainage and exposure on foot. The layers guide field checks and leave the harvest benchmark unchanged. See the [atlas guide](atlas/README.md) for methods, limitations and credits. **UH Rainfall Atlas of Hawaiʻi data are provided for noncommercial use with attribution** under the [Atlas terms](https://rainfall.geography.hawaii.edu/how-to-cite).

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

**Loss test.** The map shows one moment. **Test settings** compares the whole sequence with and without barriers. For each tree, the model reduces each wind speed by the shelter weight times an assumed maximum reduction (initially 30%). In probability mode it uses the current run and the outcome probabilities described above. In manual and fixed modes it takes the highest remaining speed in knots, then applies a single harvest loss fraction of `min(1, assumed loss at 30 kt × (peak / 30)²)`. The default loss at 30 kt is 25%. Both percentages and the response curve are unvalidated scenarios. Gusts and rain do not drive loss. The wind calculation cannot predict flooding, tree death, structural branch regrowth or effects on forage and co-crop production.

Scheduling a storm or applying a wind test affects both layouts, after any manual setback. Editing a planting, windbreak or weather setting recalculates impact and recovery. The CSV includes a hypothetical impact if the storm hit in each year, plus the scheduled scenario’s annual and cumulative losses, no-storm benchmarks and retained percentages. It covers all twenty layout-years. Older plans with a one-year wind loss retain that behavior until you change the recovery duration.

## How to read the numbers

| Starter layout | Trees | Total ʻulu in years 1–10 | Bed area outside crowns in year 10 |
|---|---:|---:|---:|
| A | 12 | 7,440 lb | 154.9 of 192 m² |
| B | 8 | 4,960 lb | 192 of 192 m² |

**Harvest.** At age one a newly planted tree enters the [Hawaiʻi ʻUlu Cooperative reference table](https://ulu.coop/cultivars), which assumes suitable habitat, optimal management and active harvest. Its first ten annual values sum to 620 lb per tree. Each tree contributes independently. A delay shifts the reference curve to the right. A setback reduces one calendar year's harvest by a user-selected percentage. These scenarios cannot resolve the effect of density, disease, cultivar, weather or a polyculture on yield. In particular, adding trees increases the reference total even if crowns overlap. Check the number of overlapping pairs beside any production estimate.

**Space.** Each editable square is 5 × 5 m. A co-crop bed reserves a central 4 × 4 m footprint from its start year. An unpruned ʻulu crown is a disk with diameter equal to the selected mature width times the smaller of 1 and (0.095 + 0.0905 × age). This illustrative curve reaches the selected width at age ten. A 25 cm sampling grid measures coverage by the union of the disks, clipping to plot boundaries. Open bed area counts samples within a bed outside every disk. It describes overhead geometry only. Sun angles, light transmission, roots, competition, crop survival, yield and work access require separate evidence.

**Time.** Each kalo square reserves one 4 × 4 m flooded loʻi from its planting year onward. The first harvest window is 10–12 months after the chosen month, following an example from [Waipiʻo farmer Robert Kahele](https://kaiwakiloumoku.ksbe.edu/article/kanaka-insights-kahele-robert-part-4). An April planting gives a February–April window the following year. Timing and water management vary by patch and variety. The scene assumes [cool, flowing water](https://dar.hawaii.gov/learn-explore/habitat/streams/cultural-importance/) arriving through an ʻauwai, entering a level terrace between kuāuna (banks) and leaving through an outlet. Channels follow the steeper downhill grid direction with an assumed fall on flat land. Check water access, sustained flow, grading and the return route on site. Storm saturation cannot establish irrigation feasibility. The [Co-op calendar](https://ulu.coop/co-crop-management-calendar) supplies the ʻuala harvest window and January–July delivery target. Confirm timing and purchase with the Co-op. Both crops reserve space until the last scheduled season. Use Farm plan for a transition and check [ʻuala rotation guidance](https://ulu.coop/uala-production-guide).

**Field notes.** Mark individual squares for exposure, wetness or dryness. These marks and variety labels are planning notes, independent of the island layers. The opening marks are fictional. The [O.K. Farms example](https://ulu.coop/ok-farms-1-year-anniversary-blog) inspired the alley exercise. The scene does not reproduce that property.

**Privacy.** The online version requests a common island atlas, then one to four [terrain tiles](atlas/terrain/FINE.md) about 10 km across when you apply a pin. Tile names can reveal the approximate area to the host. The standalone file embeds every tile and works without network requests. Opening the development `docs/play.html` directly from disk uses the 30 m overview. Use HTTP or build the standalone HTML for the finer relief. Pin and layout calculations run locally. Your saved JSON plan includes the pin coordinates. For pinned fields the CSV includes elevation, slope, soil unit, water storage, rainfall, uncertainty and wind summaries without exact coordinates. Review files and screenshots before sharing, since soil units and regional weather references can still suggest a location.

## Build and check

Use Node.js 22 and npm. Run `npm ci`, `npm test`, then `npm run build`. Serve `docs/` as static files in a browser with WebGL 2 and gzip DecompressionStream support. The web build loads `docs/atlas.js` on demand. GitHub Pages publishes `docs/` from main. The hand-written home page is `docs/index.html`, with `launch.css` and `launch.js`. Existing scenario links go directly to the planner. Rebuild and commit the generated `docs/play.html`, `docs/captions.js` and `docs/atlas.js` after source, caption or data changes.

The five [films](docs/media) use captured 3D scenes and gameplay, original music and local synthetic English narration (Kokoro, af_heart). Each MP4 has an English WebVTT track. The build embeds these caption files as text for local playback and transcripts. The page fetches a film only when opened. The text and keyboard-accessible chapters are in `docs/launch.js`. Link to an individual film using `#film-teaser`, `#film-tour`, `#film-plant`, `#film-storm` or `#film-harvest`.

For a single file to open in the field without a network connection, run `npm run build -- --offline path.html`. This embeds both game modes, two-second hints, island layers, bird photographs and audio together. The interactive workbook and website films are separate files. External source links still require internet access.

For browser checks, use `npx playwright install chromium` then `npm run test:browser`. The optional CHROME variable points to an existing Chromium executable. Set DEMO_URL to the deployed play.html and HOME_URL to the project root to exercise an already deployed copy. Browser checks run in temporary profiles and write captures to checks/.

- `src/atlasMap.js`, `src/siteData.js` and `src/placeUI.js` draw the island map, interpret the pin and preview rows. [Atlas sources](atlas/README.md) document the data.
- `src/model.js` has the field layout, production, calendar, geometry and import checks.
- `src/fieldwork.js` calculates grazing, shelter, weather scenarios and extended CSV output. `src/fieldUI.js` contains the controls and research notes.
- `src/landuse.js` and `src/stock.js` draw fences, livestock, windbreaks and wind exposure.
- `src/scene.js`, `src/land.js`, `src/farm.js` and `src/crops.js` generate the landscape and crops in Three.js.
- `src/planner.js` provides farm planning, field maps, monthly sunlight controls and print output. `src/orchard.js` holds the starting designs, access checks and calendar.
- `src/growth.js` computes pruning and succession. `src/forest.js` draws mixed plants and lanes and interpolates pruning and crop changes.
- `src/budgetEngine.js` and `src/budgetCoop.js` calculate field budgets and combine supply files. `src/ecologyModel.js` calculates diversity and ecological measures.
- `src/app.js` opens Start Here or Free Play. `src/course.js` guides each step. `src/practice.js` rebuilds the two layouts from decisions. `src/training.js` manages lesson records and exports. `src/courseReadings.js` pairs field tasks with sources. `src/handoff.js` introduces Free Play.
- `src/main.js` handles editing, reporting, comparison and local files.
- `src/time.js` controls elapsed time and keyboard stepping. `src/scene.js` interpolates the two layouts and `src/crops.js` attaches growing fruit to branches. `src/loi.js` builds level pools, open gates and a channel network for active loʻi kalo. Water flow is animated and its source is assumed.
- `src/planStorm.js` handles the shared storm settings, live comparison and report. `src/windControls.js` supplies controls to both storm views. `src/fieldwork.js` applies per-tree penalties to both plans and exports all twenty annual results.
- `src/windScenario.js` explains per-tree exposure, provides the adjustable assumptions and creates the fixed and probabilistic examples.
- `src/stormRisk.js` supplies probabilities, draws and loss timing. `src/riskSummary.js` calculates the loss-count distribution and expected harvest. `src/riskUI.js` shows the assumptions and explains each outcome.
- `src/patchUI.js` handles shared patch placement and the four-way comparison. `src/patchView.js` draws the storm footprints in Three.js. `src/siteEffects.js` derives relative terrain exposure and drainage from the pin. See the [model equations and limits](STORM-EVIDENCE.md#how-does-a-pin-change-the-storm).
- `src/recovery.js` calculates the two wind traces, running peak damage and one-planting trial CSV. `src/stormTrial.js` controls playback and the report, `src/stormMethods.js` explains assumptions, and `src/squall.js` animates the passing storm and canopy changes.
- `src/severe.js` tests assumed structural losses and replants. `src/severeUI.js` handles its controls, results and research notes. `src/treeMarkers.js` projects the tree controls and `src/treeCare.js` handles tree-specific choices.
- `src/guide.js` builds the explanations and live calculations in the field guide.
- `licenses/` contains notices for Three.js, Lucide, Manrope and IBM Plex Mono. These are embedded in the HTML.

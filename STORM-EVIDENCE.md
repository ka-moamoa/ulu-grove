# What can a windbreak save in an ʻulu grove?

Start with one planting and compare it with and without a row. Keep the trees, ages, incoming wind and storm year the same. Ask how much fruit the row might save this season, then how many trees would have to survive for the row to matter over a decade. Those questions call for different field evidence.

## How does a pin change the storm?

[Try the Laupāhoehoe example](https://ka-moamoa.github.io/ulu-grove/?example=place#compare). This fictional block uses the town shortcut and the archived Iselle replay. **Site** shows the two patterns before layout-specific shelter. Select a map to color the field and tap a square for the run’s local values. **Place by hand** switches to the two circles described below. **From pin** restores the mapped calculation.

The [site calculation](src/siteEffects.js) is a relative screening exercise. The source layers are real. The conversion to gust percentages and root support is an illustrative design choice. Neither the ranking of individual trees nor the resulting probabilities have been calibrated on Hawaiʻi Island orchards.

### Which ground could stay wet?

[Riihimäki et al. (2021)](https://doi.org/10.1029/2021WR029871) show that grid resolution and flow routing affect how closely terrain indices track soil moisture. Even their best index explained less than a quarter of measured variation. Local volcanic geology adds uncertainty. [USGS describes perched water and permeable lava](https://pubs.usgs.gov/fs/fs04503/htdocs/fs045-03.html) in Hawaiʻi. Drainage paths, soil depth, compaction and recent management need local checks.

1. Sample a 240 × 240 m neighborhood centered on the pin. The [USGS 3DEP grid](atlas/terrain/FINE.md) supplies elevations about every 10 m. If the central neighborhood lacks coverage, use the 30 m overview for the whole calculation. The displayed orchard remains a plane with its own 22% display limit.
2. Start each grid point with one unit. Route accumulated units downslope, dividing flow between lower neighbors in proportion to the drop per metre. Retain units at sinks and flats. This local proxy ignores incoming water from beyond the window, infiltration and engineered drainage. Interpolate to planting squares. The 5 m editing grid adds no measurements.
3. Combine three terms bounded between zero and one. The terrain score is 45% flow (`log(units)/log(32)`), 35% low position (`0.5 − height above field mean in m / 3`) and 20% gentle slope (`1 / (1 + grade in percent / 5)`). Compute slopes from elevations one grid interval either side of a planting square.
4. Average two context terms with equal weight. One is annual rainfall divided by 5,000 mm, capped at one, from the [UH Rainfall Atlas of Hawaiʻi](atlas/README.md#sources-and-scale), 1978–2007. The other is [SSURGO dominant drainage](atlas/soil/README.md) under each square. From excessively drained to very poorly drained, the seven weights are 0, .15, .30, .50, .70, .85 and 1. Available water capacity is excluded.
5. The local anchorage reduction in percent starts at `50 × context × (0.2 + terrain)`. For Iselle or Hone at the pin, use the [WRF estimate for the preceding 24 hours](atlas/wind/RAIN.md) ending before the strongest regional wind. Multiply the field maximum by `0.65 + 0.70 × min(1, mm / 100)`, capped at 60% loss. The estimate may be low where archived hours contain widespread zeros. This single regional total adjusts severity across the field. Other wind sources leave the initial maximum unchanged. The simulation uses this one assumed soil state throughout the storm, including the hours leading up to peak wind. It does not reconstruct the timing of infiltration or ponding.

### Where could gust exposure be higher?

[Ibanez et al. (2024), page 5](https://pvnh.net/wp-content/uploads/2024/07/Ibanez-al.-2024-Cyclones-and-damage-to-tropical-forests.pdf#page=5) used directional terrain exposure in studying cyclone damage. We borrow the 6° angle convention and evaluate only the direction of the strongest sample because that is where the simulator adds its burst. This simplified score cannot model air moving around a ridge, buildings or gaps.

- Let `e` and `s` be eastward and southward elevation gradients in m/m, `a` the wind origin clockwise from north and `h` height above the field mean in metres. The slope term is `F = (sin(6°) + cos(6°) × (s cos(a) − e sin(a))) / √(1+e²+s²) − sin(6°)`. It is positive for ground facing the incoming wind.
- Bound `h/1.5` between −1 and 1. Bound `0.4 + 2.4 F + 0.30 × bounded height` between zero and one to get exposure. The local increase in percent is `50 × exposure × (0.5 + 0.5 × min(1, P90 / 10))`. P90 is the [WRF 90th-percentile speed in m/s](atlas/wind/README.md) at the pin for 2023–25. A calm storm produces no burst.
- For both effects, store local scores to tenths of a percentage point, express each as a fraction of the field maximum, and round the maximum to whole percent for the scenario controls. The selected run uses the shared intensity draws described below. Brighter colors indicate stronger effects within that field. If all values are within 7% of the maximum, the map suppresses the single strongest marker. Compare numerical values across sites.

**Gaps and checks.** Flag incomplete neighborhoods. Substitute the field mean for missing heights, contributing units and drainage weights where available. The fallbacks are pin elevation, one unit and a drainage weight of .5. Unresolved terrain gradients use zero. Missing rainfall or wind context uses .5. The application never fills ocean cells with zero elevation. Any 30 m fallback and incomplete inputs appear in the site readout and CSV. A saved plan keeps the sampled terrain, so changing wind direction or the run number works offline. Applying a new pin replaces the derived sample. Managed loʻi water has no effect on this storm model.

## Why can nearby trees fail together?

[Play the paired storm](https://ka-moamoa.github.io/ulu-grove/?example=patches#compare). Twelve trees in each layout face an 85 kt east wind in year five. Only B has an 8 m east windbreak. Gusts concentrate around F3, weaker root anchorage around C3. Each patch extends 17 m. We selected run 656 to show an overlap effect. This deliberate stress test raises the share of severe cases counted as losses from 20% to 55%. Both patch strengths reach their selected maxima in this run. The regional storm and wet ground are hypothetical.

| Effects enabled in run 656 | Lost in A | Lost in B | Ten-year A | Ten-year B |
|---|---|---|---:|---:|
| Neither | G1 | G1 | 6,489 lb | 6,523 lb |
| Gust only | G1, G3 | G1, G3 | 5,891 lb | 5,902 lb |
| Wet soil only | G1, C3 | G1, C3 | 5,931 lb | 5,945 lb |
| Both | G1, C3, E3, G3 | G1, C3, G3 | 4,775 lb | 5,343 lb |

At E3, the maximum gust increase tapers to 45.9% and anchorage weakens by 17.1%. In A the simulated peak reaches 118.2 kt. Either local effect alone leaves that tree standing. Together they push its loss probability just over its draw. In B the windbreak reduces the local wind enough for E3 to survive with severe damage. In both layouts, G1 is lost even with both patches switched off. Inspecting the four versions separates these pathways.

### What the field evidence supports

- **Damage occurs in patches.** [Ogle et al., Fig. 6.7 and section 6.5.3.2](https://www.columbia.edu/~mu2126/publications_files/Ogle_et%20al%202006%20Hurricanes_Proofs.pdf#page=17) modeled residual spatial variation after Hurricane Hugo in Puerto Rico. Terrain, vegetation and land-use history can create common exposure. [Gao and Yu (2021), Fig. 5](https://www.mdpi.com/2072-4292/13/12/2262) also documented spatial dependence in canopy-height change on a 50 m grid in Guánica. Their spatial error coefficient of 0.79 describes grid-cell residuals. It cannot be used as a correlation between two ʻulu trees.
- **A burst can load several crowns.** [Kamimura et al. (2019)](https://ccl.northwestern.edu/2019/winddamage.pdf#page=5) simulated gusts separately from background wind. [Patton et al. (2016), Fig. 12](https://journals.ametsoc.org/view/journals/atsc/73/4/jas-d-15-0068.1.pdf#page=19) examined flow coherence over a canopy. These are modeling precedents. A circular 17 m patch is an adjustable design experiment, with no claim of a measured Hawaiian gust radius.
- **Rain and root support matter.** [Hall et al. (2020)](https://pmc.ncbi.nlm.nih.gov/articles/PMC7062726/) found hurricane rainfall especially informative for mapping Puerto Rico forest damage. [Hawaiʻi Sea Grant, Table 2-2](https://repository.library.noaa.gov/view/noaa/36090/noaa_36090_DS1.pdf#page=21) describes wet-ground vulnerability of breadfruit. [Fan et al. (2022), Fig. 4](https://www.mdpi.com/1999-4907/13/11/1875) estimated 40–45% less resisting moment for 18–23 cm diameter camphors in near-saturated conditions than under low moisture. [Défossez et al. (2021)](https://doi.org/10.1016/j.foreco.2020.118614) found important changes near saturation for maritime pines in sand. Species, soil and rooting conditions differ. Torque reduction cannot be read as a mortality percentage.

### What the planner adds

1. Use the pin weights above, or choose two centers by hand in field coordinates before applying any layout-specific shelter. The following distance rule applies only to hand-placed circles. For a square at distance `d` from a center, use `max(0, 1 − (d/R)²)²` as its weight. Both layouts use the same radius R. A run draws one of three levels for each patch, independently of the other patch and of individual tree draws. Each level uses one third, two thirds or all of the chosen maximum with equal weight. All trees share those levels. The whole patch can therefore have a strong or mild effect together.
2. Increase the highest regional wind sample by the local gust fraction, then apply the original row and crown shelter. Check every sample because a later, weaker regional wind from a different direction can dominate at one crown. A custom wind builds to a brief pulse. The pulse duration on screen is illustrative. Reported station gusts remain separate. Row failure still uses regional wind.
3. Assume saturated soil weakens anchorage for the event. If the local reduction is `D`, use `v / √(1 − D)` in the structural risk curve, based on wind loading proportional to speed squared. For example, a 20% reduction increases equivalent demand speed by 11.8%. The wind displayed on the tree and the crop-only penalty use the actual modeled crown speed `v`. This simplified structural pathway combines uprooting and snapping. It cannot distinguish which occurred. No damage occurs in calm conditions.
4. Calculate a distribution of losses conditional on each of the nine shared strength pairs, then average those distributions before reading percentiles. Each tree retains a separate susceptibility draw within a case. For a pair, average `pᵢ × pⱼ` over the same cases. The independent comparison multiplies the two average risks. This preserves each tree’s mean risk and removes shared variation. The report ranks pairs up to 10 m apart by joint loss probability, excluding grower-fixed outcomes. The three-or-more statistic counts losses anywhere in the plot.

| Across possible runs of the selected storm | Open A | East row B |
|---|---:|---:|
| Mean trees lost | 1.56 | 1.35 |
| Chance of losing at least three trees | 19.85% | 14.55% |
| Same individual risks, independent | 19.69% | 14.39% |
| Both E3 and G3 lost | 5.64% | 4.40% |
| Same pair, independent | 5.29% | 4.11% |
| Mean ten-year harvest | 6,078 lb | 6,223 lb |

The effects can be dramatic in one run and modest on average. The extra dependence alone adds about 0.16 percentage points to A’s chance of at least three losses. Turning the patches off entirely also changes individual exposure. It answers a different question. To test this on farms, map the coordinates of damaged and undamaged trees, log synchronized wind and root-zone wetness across the block and compare observed co-failure by distance after accounting for tree traits and shelter. Validate on storms and farms held out of the fit. The pilot does not infer saturation from annual rainfall or survey drainage, simulate water flow or let falling trees strike neighbors.

## What changes when loss is probabilistic?

[Play the paired probability example](https://ka-moamoa.github.io/ulu-grove/?example=risk#compare). The same 12 trees face a hypothetical 110 kt east wind in year five. Only B has an 8 m east row. In run 1, G6 is lost in A and severely injured in B. Its modeled local wind falls from 110 to 105.7 kt. Its loss probability falls from 7.93% to 7.08%. The same simulated susceptibility draw (7.23 out of 100) sits between these two values. A small change makes a large difference for this one tree in this one run.

| Result for this storm | Open A | East row B |
|---|---:|---:|
| Run 1 · trees lost | 1 | 0 |
| Run 1 · ten-year harvest | 6,311 lb | 6,889 lb |
| Mean trees lost | 0.86 | 0.74 |
| Chance of at least one loss | 59.1% | 53.6% |
| 10th–90th percentile of number lost | 0–2 | 0–2 |
| Mean ten-year harvest | 6,374 lb | 6,462 lb |

The first run favors the row by about 578 lb. Averaging over possible tree responses reduces that advantage to **about 89 lb**. These are conditional scenarios for the selected storm. No annual storm frequency or farm forecast is implied. Try **Next run** without changing anything else, then compare the averages in the report.

### Observations that shape the model

- [Ibanez et al. (2024), Table 1, Fig. 4 and Discussion](https://pvnh.net/wp-content/uploads/2024/07/Ibanez-al.-2024-Cyclones-and-damage-to-tropical-forests.pdf#page=4) analyzed 22,176 trees in 74 plots across 11 cyclones. For a forest with median traits their model put snapping or uprooting below 15% at 33–43 m/s (64–84 kt), rising to roughly 25–65% at 70 m/s (136 kt), depending on exposure. **70 kt is only about 36 m/s.** They reconstructed one-minute maximum sustained winds. Regional station reports, gridded winds and the planner’s estimated crown speeds are different measurements.
- The synthesis includes the same four Taʻū plots studied by [Webb et al. (2014), Fig. 1 and Table 3](https://bpb-us-w2.wpmucdn.com/blog.nus.edu.sg/dist/a/6358/files/2016/07/Factors_Affecting_Tropical_Tree_Damage_and_Surviva-1x9m5kr.pdf#page=4). Reconstructed winds there were roughly 141 kt. At least 70% of the breadfruit suffered severe damage and over 60% snapped. Three-year survival was 91.7% for snapped stems and 31% for uprooted individuals. These percentages use different counting units and include resprouting. Pooling them would obscure that distinction. The two papers share observations and provide no independent orchard validation.
- [Rau et al. (2022), Eq. 3](https://www.frontiersin.org/journals/forests-and-global-change/articles/10.3389/ffgc.2022.753100/full) used a logistic probability based on tree-top wind relative to tree resistance in a Taiwanese forest model. This supports sampling an outcome at each tree. The pilot uses its own curve and parameters.
- [Hawaiʻi Sea Grant, Table 2-2](https://repository.library.noaa.gov/view/noaa/36090/noaa_36090_DS1.pdf#page=21) flags wet ground as a concern for large breadfruit trees. A soil map cannot tell us whether roots are waterlogged on storm day. [USAID’s account of Cyclone Ofa in Samoa](https://pdf.usaid.gov/pdf_docs/PNABL085.pdf#page=43) reported 40–50% uprooting across many areas and at least 80% in the worst affected places. Uprooting alone cannot establish permanent loss. Try high-impact scenarios separately.

### How the scenario works

For local peak wind `v` in knots, let `F(v) = exp(v / 24) − 1`. Severe injury probability is `S = F(v) / (F(v) + F(M))`. This smooth curve starts at zero and reaches 50% at `M`. We chose the default `M = 120 kt` and scale 24 for a susceptible-tree scenario, using the published observations as checks on the scale of damage. The curve gives 10.6% severe injury at 70 kt and 70.7% at 141 kt. At 84 kt it gives 17.9%, above the mixed-forest benchmark. The single high-wind ʻulu observation cannot identify the slope, the midpoint or risk in weaker winds. No coefficients were fitted to Hawaiian orchards.

| Local peak | No damage | Crop hit | Severe, retained | Lost |
|---|---:|---:|---:|---:|
| 35 kt | 48.9% | 48.9% | 1.8% | 0.4% |
| 69 kt | 18.4% | 71.4% | 8.2% | 2.0% |
| 70 kt | 17.9% | 71.5% | 8.5% | 2.1% |
| 71 kt | 17.4% | 71.6% | 8.8% | 2.2% |
| 110 kt | 5.5% | 54.8% | 31.7% | 7.9% |
| 141 kt | 1.7% | 27.6% | 56.5% | 14.1% |

Probabilities are rounded. The default loss share `r = 0.20` among severe cases is a planning choice. A lost tree leaves production and can be replanted. Severe survivors miss their impact-year crop. The loss and severe-survivor probabilities are `S × r` and `S × (1 − r)` respectively. This bounds default loss probability at 20% even at extreme wind. Increase **Lost if severe** to test more widespread loss. The damage mechanism, future fruiting and removal decision need separate measurements.

Among the remaining trees, the chance of a crop hit is `v² / (v² + 35²)`. A hit removes the fraction `1 − (1 − L)^((v/30)²)` of impact-year harvest. The example uses `L = 0.15`, the editable fraction lost given a crop hit at 30 kt. Zero disables these lesser hits. Both survivor penalties decline linearly over the selected recovery period. The 35 kt scale, impact severity and recovery are scenario inputs or modeling assumptions. Affected trees can outgrow a penalty as their potential rises.

The same run and grid square always share a draw across layouts, years and wind samples. As local peak wind rises, probability accumulates from the low end of that draw range in order of severity. Repeated observations never add extra chances to fall. Tree shelter uses pre-event crowns through the full event. The windbreak itself can fail at an optional incoming wind speed. Multiple storms, cascading failures, wet roots and fine-scale gusts remain outside the model.

The report weights harvest under all four outcomes for each tree and adds those expectations. To obtain the loss-count distribution it combines the individual loss probabilities assuming independent responses at distinct squares given the wind. Shared root conditions and gusts may produce more clustered losses. The 10th and 90th percentiles describe variation under the selected assumptions. They omit uncertainty in the equations themselves. Fixing a tree as lost uses its chosen gap or replacement schedule. Keeping one turns a potential loss into a severe survivor.

### Test the assumptions before choosing a layout

Same 110 kt example, varying only the two structural assumptions in **Loss and shelter assumptions**.

| Severe midpoint | Lost if severe | Mean trees lost A / B | Mean harvest A / B (lb) |
|---|---:|---:|---:|
| 145 kt | 20% | 0.39 / 0.33 | 6,663 / 6,724 |
| 120 kt | 10% | 0.43 / 0.37 | 6,614 / 6,670 |
| 120 kt | 20% | 0.86 / 0.74 | 6,374 / 6,462 |
| 120 kt | 50% | 2.15 / 1.86 | 5,653 / 5,840 |
| 80 kt | 80% | 7.22 / 6.80 | 2,763 / 3,010 |

The last row deliberately stresses the design. With a short field and a single row, shelter alone cannot guarantee survival.

## Why the Nāʻālehu example shows a small difference

The [Nāʻālehu example](https://ka-moamoa.github.io/ulu-grove/?example=naalehu#compare) places a fictional 40 × 30 m field near town. Layout B has eight bearing trees when Iselle passes in year five. Another tree goes in the following year. Layout A has a different tree count, so comparing A with B mixes planting density and shelter. Here we compare **B with itself**.

| Simulated result | Open edges | North and east rows, 8 m tall |
| --- | --- | --- |
| Mean wind across eight tree tops at the strongest sampled hour | 41.69 kt | 40.26 kt |
| Storm-year share of harvest lost | 48.28% | 45.02% |
| Storm-year harvest from a 40 lb benchmark | 20.69 lb | 21.99 lb |
| Total harvest over ten years | 4,746.15 lb | 4,760.91 lb |

The rows save **1.30 lb that season and 14.76 lb over ten years** under these assumptions. The loss fraction declines to two thirds of its initial value the next year, one third the year after, then zero. The eight surviving trees would normally bear more fruit as they mature. Even a shrinking fraction can therefore cost more pounds in a later year. The new planting escapes this event.

The [wind sequence](atlas/wind/README.md) contains 24 hourly samples from an archived UH/PacIOOS forecast of 10 m winds on a roughly 6 km grid. The mean above averages across trees at one time. The local gust at canopy height is unknown. Short gusts, terrain channels and wet soil can change the outcome on a farm.

The [shelter calculation](src/fieldwork.js) traces the incoming wind to the field edge. The assumed maximum speed reduction of 30% is multiplied by several factors. One is row length divided by eleven times row height, capped at one. At 8 m tall, the 40 m north row gets a factor of 0.45 and the 30 m east row gets 0.34. The assumed 3.85 m tree tops further reduce both factors by nearly half. Oblique winds and distance also matter. This explains the modest 3.4% reduction in mean speed. [USDA guidance, p. 6](https://www.fs.usda.gov/nac/assets/documents/agroforestrynotes/an25w01.pdf#page=6) recommends at least an 11 to 1 ratio to limit end effects. Turning that design target into a linear penalty is our assumption. The [Pacific windbreak guide, p. 8](https://training.oahurcd.org/wp-content/uploads/2024/02/Multi-Purpose_Windbreaks_for_Hawaii__Wilkinson_Elevitch.pdf#page=9) also describes adding a second leg to protect the ends. The model could undervalue a corner planting because it only considers the first edge a wind path crosses.

For each tree, the example squares the ratio of its highest adjusted speed to 30 kt, multiplies by 25% and caps loss at 100%. It charges that loss once. The default reaches **100% crop loss at 60 kt** at the crown. At higher speeds both plots can hit the ceiling even if one has lower wind. This saturation is a property of the equation. There is no locally calibrated ʻulu damage curve or tree failure threshold here.

## What growers and researchers observed

| Evidence | What happened | What remains unknown |
| --- | --- | --- |
| [Taʻū, American Samoa, Olaf, 2005. Webb et al., Table 3](https://bpb-us-w2.wpmucdn.com/blog.nus.edu.sg/dist/a/6358/files/2016/07/Factors_Affecting_Tropical_Tree_Damage_and_Surviva-1x9m5kr.pdf#page=6) | Researchers tracked 611 breadfruit stems on 532 trees in forest plots including former agroforest. Three-year survival was 91.7% for snapped stems and 31% for uprooted individuals. | Each reported group had at least ten observations. Exact group counts were omitted. Basal sprouts counted as survival. Harvest was unmeasured. |
| [Upolu, Samoa, Evan, 2012. Assessment, p. 19 and note 25](https://www.gfdrr.org/sites/default/files/publication/pda-2012-samoa.pdf#page=39) | Inspectors estimated 40% of breadfruit trees destroyed in severely affected areas, with heavy damage to the remainder. | The rapid survey covered 121 farming households, emphasizing badly hit districts. No tree count or later survival check was given. |
| [Western Viti Levu, Fiji, Winston, 2016. Orchard report, note 4](https://pafpnet.spc.int/attachments/article/855/Pacific%20Island%20Breadfruit%20Market%20and%20Marketing%20Final%20Report%20%28March%202018%29_final.pdf#page=27) | An extension officer reported three broken trees among about 1,430 in ten orchards. Estimated fruit loss reached about 70% for Uto Dina. Trees fruited again about three months later. | The fruit estimate concerns one cultivar. Renewed fruiting gives no measure of full production. |
| [Samoa, World Bank risk assessment, p. 25](https://documents.worldbank.org/curated/en/916131468300844687/pdf/701690ESW0P1160C00agriculture0samoa.pdf#page=31) | Two crops per year informed an estimate of at least six months of lost production. Replacement trees might first bear in three to five years. | Planning estimates without a measured recovery series. |
| [St Lucia and St Vincent, Tomas, 2010. Daley et al., Fig. 2](https://juniperpublishers.com/ijesnr/IJESNR.MS.ID.556167.php) | Among 222 damaged breadfruit trees, 12.6% were partly uprooted and 17.6% fully uprooted. | The 48 accessible properties supplied a sample of damaged trees. It cannot estimate risk across all trees. |
| [Hawaiʻi ʻUlu Cooperative grower workshop, section 4](https://ulu.coop/managing-ulu-fruit-drop-and-storm-damage-workshop) | Growers described delayed drop three to five days after storms, sometimes through day seven. | Check field edges and wet areas separately. The pattern alone cannot establish cause. |
| [Kahanu Garden, Maui, March 2026](https://ntbg.org/news/storm-recovery-and-resilience-at-kahanu-garden-preserve/) | NTBG reported toppled breadfruit during a Kona low with heavy rain and strong gusts in East Maui. | This local account gives no orchard-wide loss rate or critical wind speed. |

## When a row fails

During Tropical Storm Fay, a [Florida field study, figures 10–13](https://projects.sare.org/project-reports/gs08-075/) measured at least 20% lower wind speed four row heights downwind of one cadaghi row. At twelve heights with oblique winds, speeds could be 10% higher than in the open. Sensors stood 2 m above ground and the open wind was 2.8–13 m/s. Transferring that percentage to fruiting crowns in hurricane winds would overstate the evidence. [Florida extension](https://ask.ifas.ufl.edu/publication/HS287) also records Australian pine rows falling into orchards and damaging fruit trees.

The severe stress test separates crop loss on surviving trees from trees lost and replaced. Compare intact and failed rows. Tree losses and the number saved by intact rows are **assumptions supplied by the grower**. The wind calculation cannot predict either count or when a row fails.

## How sensitive is the older fixed threshold?

[Play a hypothetical 75 kt wind from the east](https://ka-moamoa.github.io/ulu-grove/?example=wind#compare). This is a custom stress test near the Nāʻālehu shortcut. For this example the year-five crop loss assumption is 15% at 30 kt, survivor recovery takes three years and replacement starts the following year. The open layout has 12 trees. Layout B has eight trees behind an 8 m east row at impact and one later planting. A and B differ in both spacing and windbreaks. Totals include all ten years.

| Assumed loss threshold at the crown | A lost of 12 | B lost of 8 | A harvest (lb) | B harvest (lb) |
|---|---:|---:|---:|---:|
| 65 kt | 12 | 8 | 60 | 45 |
| 70 kt | 12 | 2 | 60 | 3,475 |
| 75 kt | 3 | 0 | 5,160 | 4,607 |
| 80 kt | 0 | 0 | 6,846 | 4,607 |

In B, the windbreak reduces the modeled 75 kt by 5.3% at E1. The nearest upwind ʻulu at G1 reduces the remaining wind by another 4.7%. E1 sees **67.7 kt**. Move G1 to G2 and E1 sees **71.0 kt**. At the 70 kt setting the model changes E1 from damaged to lost. With the original B planting and just the east row removed, all eight trees cross 70 kt.

The model checks every sample against a sharp cutoff. The field starts with fixed crowns, even if a neighboring tree falls during the storm. The optional row failure setting removes row shelter once incoming wind reaches that speed. These are simplifying assumptions. No study above establishes 70 kt as a local ʻulu failure speed, a nearby-tree reduction factor or a probability of death. A different threshold can even reverse which design has the larger ten-year harvest. Use the comparison to identify trees to monitor and assumptions to test.

## What one surviving tree is worth in the simulation

[Play the severe example](https://ka-moamoa.github.io/ulu-grove/?example=naalehu#severe). Suppose twelve trees lose their entire year-five crop. Any tree retained needs three years to regain its age-based yield. A tree lost is replaced in year six. The [Co-op table](https://ulu.coop/cultivars) gives the replacement its first 5 lb at age five, in year ten. All yields below assume a suitable site and management. The Co-op describes a wider range of first bearing ages, so the exact timing is uncertain.

| Assumption for the same twelve trees | Year 5 | Year 6 | Year 8 | Year 10 | Ten years |
| --- | ---: | ---: | ---: | ---: | ---: |
| No storm | 60 | 480 | 1,500 | 2,400 | 7,440 lb |
| All survive, all damaged | 0 | 160 | 1,500 | 2,400 | 6,760 lb |
| Six survive, six replacements | 0 | 80 | 750 | 1,230 | 3,410 lb |
| All lost, twelve replacements | 0 | 0 | 0 | 60 | 60 lb |
| All lost, no replacements | 0 | 0 | 0 | 0 | 0 lb |

Under these assumptions, retaining one more existing tree in place of a replacement adds **558.3 lb** over the decade. A row that saves no trees adds zero in this full-crop-loss test. The six-tree case illustrates the value of retaining those trees. There is no evidence here that a particular row would save six. A later storm, slower recovery, fruit already harvested or a different mix of tree ages would change this comparison.

## What to measure on a participating farm

1. **Before storm season**, tag exposed and sheltered trees of similar age and size. Record cultivar, pruning, crown height, fruit load and past harvest weights. Measure row height, length, gaps and distance to each tree.
2. **During the event**, use paired logging instruments at comparable heights in the open and behind the row. Keep timestamps, wind direction, averaging intervals, gusts, rainfall and soil wetness.
3. **After access is safe**, count dropped and retained fruit at the first visit, days three to five and day seven. Record branch breaks, snapped stems, uprooting and row failures separately. Include undamaged trees in the count.
4. **Follow each tree through later seasons.** Record resprouting, first fruit, marketable pounds, death and replanting dates. Compare harvest against similar unaffected trees and prior seasons. Check predictions on a different farm or storm before using them for investment decisions.

# What can a windbreak save in an ʻulu grove?

Start with one planting and compare it with and without a row. Keep the trees, ages, incoming wind and storm year the same. Ask how much fruit the row might save this season, then how many trees would have to survive for the row to matter over a decade. Those questions call for different field evidence.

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

## How sensitive is automatic tree loss?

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

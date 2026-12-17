# ʻUlu Grove for emerging farmers

[Start Here](https://ka-moamoa.github.io/ulu-grove/play.html?learn=1) · [Free Play](https://ka-moamoa.github.io/ulu-grove/play.html) · [Field workbook](https://ka-moamoa.github.io/ulu-grove/course.html) · [Print six pages](https://ka-moamoa.github.io/ulu-grove/files/course.pdf)

## How to use the course

Give one learner the controls and ask another to predict the result. Switch roles after a decision. Open **Field task** to write an observation and see the relevant reading. Use **Lessons** to revisit a decision, download notes or save a plan. A retry clears the later decisions after confirmation and keeps field notes.

[GoFarm Hawaiʻi’s AgOrchard overview](https://gofarmhawaii.org/agorchard-courses/) describes ten weeks of instruction, field visits, nine topic areas and an orchard design project. We wrote an introductory lesson followed by one for each topic. The order, scenarios and two additional projects are our own. This is an independent practice activity. Enrollment, credit and on-farm training belong with the [official program](https://gofarmhawaii.org/gofarm-training-program/).

| Session | Decision in the game | What a learner can bring back from the farm |
| --- | --- | --- |
| 1 · Goals | Plant C3 and wait for the first modeled fruit. Choose a goal. | One cost during the wait and an observed age at first harvest. |
| 2 · Site selection | Compare June rain at Laupāhoehoe and Nāʻālehu. Choose a site. | A dry-month water question and a place where runoff collects. |
| 3 · Establishment | Give D3 to a tree or extend the lane. Compare ten-year harvest. | A cart width, a turn and a route to the gate. |
| 4 · Soil and water | Trace the flowing water needed for loʻi kalo. Choose a bed. | A sketch of inflow, outflow and drainage. |
| 5 · Pruning | Cut C3 in year eight. Compare fruit and light at B3. | A harvest reach question and shade at two times of day. |
| 6 · Plant health | Inspect a flagged tree and separate a symptom from a diagnosis. | Dated observations on two trees and an Extension question. |
| 7 · Diversification | Place cacao or maiʻa under a changing canopy. | Crop timing and a plan for increasing shade. |
| 8 · Harvest | Estimate the share a buyer accepts. | A grade requirement and one reason for rejection. |
| 9 · Marketing | Choose a buyer and price per pound. | Delivery volume, grade, price and payment timing. |
| 10 · Finances | Price labor and find the largest year-end shortfall. | Actual task hours, cash due dates and a revised cost. |
| 11 · Optional storm | Test one windbreak on a copy of B in a shared year-five storm. Repeat with a different gust pattern. | A shelter gap and a recovery priority. |
| 12 · Optional review | Describe a change and the evidence needed to support it. | A one-acre sketch and a monthly cash plan with one justified revision. |

Each workbook section links directly to its sources, including [GoFarm’s business workbook](https://gofarmhawaii.org/wp-content/uploads/2020/06/GFH-Business-Training-Workbook.pdf), [canoe crop tools](https://gofarmhawaii.org/canoe-crop-collection/) and the [Hawaiʻi ʻUlu Cooperative pruning guide](https://ulu.coop/pruning).

## Assess a decision

Ask learners to make a prediction before comparing A and B. Then ask them to point to a number that changed, name a cost or tradeoff and identify an assumption to check on the farm. After a visit, ask what they would revise and why. A coach can mark each of those four skills as demonstrated, demonstrated with help, or still to practice. A high simulated yield alone gives little evidence of those skills.

**Example prompt.** A buyer wants regular deliveries. Can you spare one planting space for a cart lane? Show the harvest difference, explain the access benefit and name the measurement that would change your answer.

## What the numbers mean

The 40 × 30 m game block covers about 0.30 acre. Redraw access, water, shelter and usable crop area on the workbook’s one-acre grid before estimating quantities. A grid square there represents a zone. It does not prescribe tree spacing. The annual game budget can hide a cash shortage within a year. Enter actual dates and amounts by month in the workbook, including equipment, fixed costs and when a buyer pays.

Both teaching sites use examples from the [island atlas](https://github.com/ka-moamoa/ulu-grove/blob/main/atlas/README.md). June rain is a historical average. A site choice changes the displayed terrain, site evidence and storm exposure. Example crop production is a benchmark. Check water access, soil conditions, prices, labor and harvest timing locally. The storm uses a hypothetical east wind and [uncertain damage assumptions](https://github.com/ka-moamoa/ulu-grove/blob/main/STORM-EVIDENCE.md). Lesson 11 compares copies of the same layout. Its budget control describes the original plan before that test.

## Moving between modes

**Free Play** on the home page opens the regular planner immediately. From a lesson, choose **Use this orchard** for a separate practice save, or open your regular field. The practice copy starts with the same year and side. Move the timeline, try an edit and tap **Done**. **Show all tools** skips the introduction. **Start Here** in the upper left takes you back to the lesson.

Lesson progress, the practice copy and the regular field use separate browser storage. Someone else using the same browser profile could read the notes. Use a fresh profile on a shared device. Download notes and the plan before leaving. Workbook edits last only while that tab stays open. Print or save a PDF before closing it. There is no class roster or automatic grading.

## Playtest record

These were fresh Chromium profiles with simulated screen sizes, touch and reduced motion. No farmer or student outcomes were measured.

* A laptop path chose income, Nāʻālehu, a lane, ʻuala and cacao. A phone path chose food, Laupāhoehoe, a tree, loʻi kalo and maiʻa. Both went through all twelve sessions, including wrong answers, reviewing earlier lessons, returning after a reload, downloading work and retrying a lesson.
* Tablet runs carried an orchard into Free Play at different stages and compared the transferred trees, harvest, prices, wage and storm outcome. Additional checks at widths of 390, 820 and 1440 pixels covered entering, skipping or finishing the introduction and returning with a pre-existing Free Play save intact.
* The first scene already contained trees. We labeled the four existing trees in the instructions and highlighted the new planting at C3. The square and its button both work.
* The full editor presented too many choices at once. We introduced the timeline, then editing, then three crops and Undo. An occupied square now keeps the selected crop and explains how to proceed.
* Comparing layouts used to clear a typed price. Drafts now persist, and the return button brings the learner back to the current task. Short screens get a scroll cue beside the progress bar.
* We checked all twelve workbook readings against the game, drew and undid zones, entered a negative cash balance, and printed blank and completed six-page workbooks. A separate offline run played an embedded hint and carried a planting into Free Play and back.

For a repeatable check, run `node verify-course.mjs`, `node verify-entry.mjs` and `node verify-workbook.mjs` after building. The last script also writes blank and filled sample PDFs to the workbook subfolder of the screenshot directory. Use only the blank file for distribution.

For the first coached trial, observe where learners ask for help. Ask them to return from Free Play unaided and explain how a real field observation would change their decision. Use their language to revise the next exercise.

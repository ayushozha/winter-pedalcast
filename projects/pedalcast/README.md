# Pedalcast

Can a bike-share planner find the busiest two hours of a day from five earlier days? Pick a window, disclose the actual counts, then compare four forecasting methods over the full test. The application runs the models locally in JavaScript.

**Historical prototype for the Brahmam Global Innovation Grand Challenge 2026.** The data covers Seoul in 2017–18. Today's demand, individual stations, unfilled requests and operational impact are outside its scope.

[Open the replay](https://winterlabs.srv1165436.hstgr.cloud/pedalcast/) · [Watch the 76-second demonstration](https://winterlabs.srv1165436.hstgr.cloud/pedalcast/watch.html)

## Run locally

From the repository root with Python 3.10 or later, run one command.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory projects/pedalcast
```

Open [localhost](http://127.0.0.1:8080/) in a modern browser. Everything needed for the replay is included. There are no keys, accounts, remote model calls, rider records or external runtime dependencies.

## Walk through an example

1. Start on Friday, November 16. Similar days selects 17:00–19:00. Move the yellow block with the arrows or the chart, then return to the forecast peak.
2. Reveal the records. The city recorded 3,302 rentals during those two hours. The forecast was 3,631. The window was correct, and the count was 329 too high.
3. Open Method and inspect 18:00. The five earlier counts are 2,034, 2,200, 2,314, 2,159 and 2,022. Their median is 2,159.
4. Return to Day replay and select November 9. A service closure left recorded volume at zero. The 17:00–19:00 forecast was 3,268. Now choose November 8 to see a different failure on a day marked fully open. There were 70 rentals at 17:00–19:00 against 3,978 predicted.
5. Open Test results. Compare all dates, both months, and service gaps. Select a date to replay it. Export CSV follows the current view. Before revealing a day it exports forecasts alone. On Method it exports the five earlier profiles. On Test results it includes every method and actual count for the selected dates.

The chart uses a common vertical scale of 0–3,200 for this evaluation. Enter the chart with Tab, adjust with arrow keys, and use Hourly data for a table. The date, method, panel and selected hours live in the current browser tab. Reloading starts over.

## Historical experiment

Seoul's [November 2025 public bike release](https://english.seoul.go.kr/seouls-public-bike-ttareungi-hits-250-million-users-in-10-years-and-introduces-new-3-hour-pass/) described about 43.85 million trips in 2024 and a pronounced commuter pattern. That motivates the question. The city release supplies no model inputs.

```mermaid
flowchart LR
  A[UCI hourly records] --> B[Validate and group by local day]
  B --> C[Earlier complete days and calendar]
  C --> D[September settings comparison]
  D --> E[Freeze five neighbors and 12 day penalty]
  E --> F[Forecast each next day]
  B --> G[Observed counts and service status]
  F --> H[Compare four methods]
  G --> H
  H --> I[Inspect windows and export]
```

[prepare.py](prepare.py) verifies 365 consecutive dates and 8,760 distinct local hours from December 1, 2017 through November 30, 2018. The raw file uses day/month/year. Blank fields, invalid flags, gaps, duplicate keys and negative counts fail validation. All 295 zeros coincide with hours marked out of service. There are 6,172,314 recorded rentals in the full year.

[model.mjs](model.mjs) performs a rolling, one-day-ahead backtest. The initial history ends August 31. For September, all 12 combinations of 3, 5, 7 or 9 neighbors and 4, 12 or 24 penalty days are compared by summed absolute error over 720 hours. The winner is 5 and 12, with loss 272,551. Settings stay fixed over October and November. Each day's completed observations can enter later forecasts. The assumption is that all earlier counts and flags, plus the day's holiday status, are available at midnight. Real data delays would require another test.

The nonparametric regression first separates weekdays from weekends, treating holidays as Sundays. For each prior complete service day in the same group, distance equals age in days plus 12 when the adjusted weekdays differ. Ties favor the newer date. Each hourly prediction is the median of the five nearest profiles, an observed value suitable for absolute-error scoring. The model cannot see weather, service flags or outcomes from the target day. The alternative forecasts copy yesterday, the same weekday last week, or the most recent fully functioning day one or more whole weeks earlier. Yesterday and Last week retain every zero.

### Held-out results

All 61 days and 1,464 hours of October–November 2018 count for mean absolute error, including 151 closed hours. The mean divides summed absolute hourly differences by 1,464. Compared with Last week, Similar days lowered hourly error by 123.2 rentals, or 32.5%, and improved the daily mean on 40 of 61 days.

| Method | Sum of absolute errors | Mean error in rentals per hour | Peak hits, 54 full days | Mean peak gap in rentals |
| --- | ---: | ---: | ---: | ---: |
| Similar days | 374,002 | 255.5 | 27 | 103.2 |
| Last week | 554,404 | 378.7 | 22 | 472.4 |
| Yesterday | 526,075 | 359.3 | 12 | 578.1 |
| Weekly match | 472,238 | 322.6 | 24 | 258.0 |

A block consists of two adjacent hourly bins, starting from 00:00 through 22:00. Take the earliest maximum forecast. A hit means the recorded total in that block tied or equaled the highest recorded two-hour total. The gap subtracts the chosen block's recorded total from the busiest recorded block. Peak measures omit six fully closed dates and one partly closed date. A copy baseline with a flat zero forecast still chooses the earliest block by the same rule. The interactive replay instead labels a flat zero forecast and starts the manual selector at 17:00.

**Service gaps reverse the ranking.** On the 54 fully operating days, Similar days had a mean absolute error of 166.2 rentals per hour against 325.3 for Last week. On the other seven dates it averaged 944.1 against 790.8. The method misses closures, weather shocks and unexpected changes. These are descriptive comparisons in one historical two-month sample. The observations are time-dependent. There is no significance, reliability, availability, financial or user outcome claim.

### Reproduce and verify

Run the commands separately from the repository root. Only the first requires internet. Node.js 22 and Python 3.10 or later suffice for the model checks.

```sh
python projects/pedalcast/prepare.py --check
python projects/pedalcast/check.py
node --test projects/pedalcast/model.test.mjs
```

The first command fetches the UCI source and compares every transformed record with [the bundled JSON](data/seoul.json). For a local copy, supply the ZIP path before `--check`. The second command uses an independent Python implementation to verify selection, four error totals, hit counts and gaps, plus date slices. The eight Node tests include changing current and future values to check for leakage, verifying the neighbor median and checking ties and date boundaries.

With Python Playwright and Chromium installed, run the browser flow. It verifies the desktop and phone layouts, keyboard and touch selection, record visibility, filters and CSV arithmetic.

```sh
npm run build
python test/flows.py pedalcast
```

## Source, adaptation and credits

S. Easwaramoorthy (2020). [Seoul Bike Sharing Demand](https://doi.org/10.24432/C5F62R). UCI Machine Learning Repository. [Dataset and license](https://archive.ics.uci.edu/dataset/560/seoul%2Bbike%2Bsharing%2Bdemand) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We converted dates to ISO format, grouped counts and service status by date, retained the holiday flag and omitted other fields. The same credit and terms apply to adapted data in this app, its CSV output and the film. No endorsement is implied.

The dataset's introductory studies are [Sathishkumar, Park and Cho (2020)](https://doi.org/10.1016/j.comcom.2020.02.007) and [Sathishkumar and Cho (2020)](https://doi.org/10.1080/22797254.2020.1725789). Neither supplies this prototype's scores. [Outfit](https://fontsource.org/fonts/outfit) is bundled under its [SIL Open Font License](assets/OFL-outfit.txt).

OpenAI Codex proposed the concept and wrote the implementation, tests, analysis, documentation, application text and film composition for Ayush Ojha. OpenAI ImageGen created the interface design study and cyclist illustration. OpenAI Sound supplied the narration. Motion Studio rendered the demonstration from the app captures and original motion graphics with procedural sound effects. The running forecast uses a local nearest-neighbor model. No generative model produces the counts.

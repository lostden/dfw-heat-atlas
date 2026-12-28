# Dallas–Fort Worth Heat Atlas

[Explore the 3D map](https://lostden.github.io/dfw-heat-atlas/) · [Read the story](https://lostden.github.io/dfw-heat-atlas/#story) · [Research report (PDF)](https://lostden.github.io/dfw-heat-atlas/data/DFW_decade.pdf) · [Methods and data](https://lostden.github.io/dfw-heat-atlas/methods.html)

Newly developed land in Dallas–Fort Worth went from **1.37 °C warmer than rural land in 2017–2019 to 3.48 °C warmer in 2024–2026**. The gap in established urban areas changed much less. I compared surface temperatures on the same 45 Landsat dates across the region, then averaged each summer separately.

[![Dallas–Fort Worth seen from the south, with columns showing the share of hard surfaces and color showing summer heat relative to rural land.](docs/assets/heat-atlas.jpg)](https://lostden.github.io/dfw-heat-atlas/)

Select **Watch growth** to follow development near US 380, southwest of Prosper. Drag to turn the map, scroll to zoom and select any 300 m square to see its history. You can switch between the guided chapters and the map without losing your view.

**Color** shows the selected layer. On the surface heat map it shows how warm a surface was relative to rural land. **Column height** shows the percentage covered by roofs, roads and other impervious surfaces. The annual height measurements run from 2017 through 2025. The 2026 heat view uses the 2025 heights.

## Results

The satellite measures the temperature of roofs, fields, roads and other surfaces around noon. A gap of +3 °C means the group's surfaces averaged 3 °C warmer than rural surfaces observed on the same dates. Air temperatures and overnight conditions can differ.

| Group | 2017–2019 gap | 2024–2026 gap | Change |
| --- | ---: | ---: | ---: |
| Established urban | +2.74 °C | +2.51 °C | −0.23 °C |
| Newly developed | +1.37 °C | +3.48 °C | +2.11 °C |

Across all ten summers, established urban surfaces averaged **2.59 °C warmer** than rural land. In 2023, both groups averaged about 50 °C and the gap was only 0.07 °C. A small gap can occur on very hot days.

Mapped built area rose from 5,682 to 6,531 km² between 2017 and 2025, a gain of 848 km² or 14.9% using unrounded areas. A separate USGS product put the average share of impervious surfaces in the growth group at 3.9% in 2017 and 38.9% in 2025. Impervious surfaces include roofs and pavement. A developed area may also contain lawns and other permeable ground.

## How we compared places

The study covers a 135 × 90 km rectangle in North Texas. We divided it into 135,000 squares, each 300 m wide. The same three groups were used in every summer. Each had less than 5% water in every annual land map from 2017 through 2025.

| Group | Squares | How each square qualified |
| --- | ---: | --- |
| Established urban | 48,361 | At least 80% built every year |
| Rural reference | 23,100 | At most 5% built every year, at least 80% trees, crops or rangeland on average and at least 30 km from both city centers |
| Newly developed | 3,076 | At most 20% built in 2017–2018 and at least 70% in 2024–2025, using two-year averages |

Other squares appear on the maps but do not define the group comparisons. The temperature record extends to 2026. The land maps end in 2025, so the study makes no estimate of built area for 2026.

1. We screened 81 June–August Landsat scenes. Of 61 with at most 40% scene cloud cover, two lacked usable quality files. We processed 59 dates and kept **45** with valid readings in at least 15% of every group. Each summer contributed two to six dates.
2. Within each date, every usable square in a group received equal weight. We subtracted that day's rural mean from each group mean, averaged dates within summers and gave summers equal weight within each period.
3. Each map square uses its available observations. The overview requires five summers. The change map requires at least two summers in each three-year period. The two maps and group averages can cover slightly different samples.

The [seven comparisons](docs/data/sensitivity.csv) put the change for newly developed areas between +2.11 and +2.33 °C. The established urban estimate ranged from −0.23 to +0.56 °C. Comparing growth cells with nearby low-built neighbors instead gave a +1.91 °C change. Rainfall, soil moisture, vegetation, irrigation, uneven cloud cover and classification error can affect these results. Development and warming occurred together, but this study cannot isolate how much warming construction caused.

## Source and data

[Annual means](docs/data/annual.csv) · [Observations](docs/data/scenes.csv) · [Land cover](docs/data/land.csv) · [City comparisons](docs/data/places.csv) · [Nearby comparisons](docs/data/local_check.csv) · [Trend estimates](docs/data/summary.json)

GitHub Pages serves `docs/` on the main branch. The site uses JavaScript and WebGL 2. Open `docs/index.html` or run `python -m http.server 8000 --bind 127.0.0.1 --directory docs` and visit [localhost](http://127.0.0.1:8000/). No API keys or package installation are needed.

Run `python tests/combined_check.py` to verify the pages, controls and downloads. Run `node tests/relief-smoke.cjs` to check annual heights, graphics buffers and column selection. The map stores heat values in 0.2 °C increments. Use the linked CSV files for calculations.

## Sources and credits

- [USGS Landsat 8–9 Collection 2 Level-2](https://doi.org/10.5066/P9OGBGM6) via [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com/dataset/landsat-c2-l2). The [scene table](docs/data/scenes.csv) includes all 59 dates processed and indicates which 45 qualified.
- © Impact Observatory, Microsoft and Esri. [10 m Annual Land Use Land Cover](https://docs.planet.com/data/public-data/other-datasets/impact-observatory-lulc-map/), 2017–2025, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Contains modified Copernicus Sentinel data. We aggregated [tile 14S](https://docs.impactobservatory.com/tutorials/aws-open-data-exchange/aws-open-data-exchange.html) to 300 m squares by area and recolored the maps.
- [USGS Annual National Land Cover Database, Collection 1.2](https://doi.org/10.5066/P94UXNTS) provided developed land and [fractional impervious surface](https://data.usgs.gov/datacatalog/data/USGS%3A697b907eb66b0197c3043c9f) estimates.
- [U.S. Census Bureau 2024 TIGER/Line Texas roads](https://catalog.data.gov/dataset/tiger-line-shapefile-2024-state-texas-primary-and-secondary-roads) provide map context. The atlas uses [Schibsted Grotesk](docs/assets/OFL-Schibsted.txt) and [Newsreader](docs/assets/OFL-Newsreader.txt) under the SIL Open Font License.

# Spring Clock

[Compare Canadian signs of spring](https://coolcode.ca/springclock/) from NatureWatch Canada's archived observations. This independent, non-profit educational project shows reported dates of first bloom, mid bloom, leaves opening, audible frog calls and ice disappearance. All filters work in the browser.

<!-- coolcode:guide -->
Try bunchberry in Nova Scotia and Newfoundland and Labrador. In 1998, the median first bloom was May 24 in Nova Scotia and June 7 in Newfoundland and Labrador. Press Play to replay the 12 shared years. Switch to Calendar to find events recorded in the same region and year, or Guess first to test yourself before seeing the dates. Each region needs at least five qualifying reports per event and year. Participation varies by site and year.

For a matched plant, follow the Plant Atlas link for either region to check its botanical name and recorded status. Return from the atlas to the most recent year with enough reports for that event.
<!-- /coolcode:guide -->

- [Bunchberry in 1998](https://coolcode.ca/springclock/#kind=bloom&name=Bunchberry&a=NS&b=NL&year=1998) compares 11 and seven distinct site-days. In 12 shared years between 1998 and 2016, Nova Scotia's median was earlier every time. The median lead was 11.5 days over those years, with 246 reports in the comparison.
- [Spring peeper calls](https://coolcode.ca/springclock/#kind=frog&name=Spring+Peeper&a=NS&b=ON&year=2012) compare all reported calls. Visitors can return to a single region when participating years differ.
- [Ice off in BC and Ontario](https://coolcode.ca/springclock/#kind=ice&name=Ice+off&a=BC&b=ON&year=2004) concerns changing groups of water bodies. It does not measure the duration of ice cover or assess the condition of the ice.
- [Ontario in 2004](https://coolcode.ca/springclock/#view=calendar&place=ON&year=2004) orders the year's events by their median dates. Select an event to see it across years.
- [Data Drawer](https://coolcode.ca/datadrawer/new-charts/#spring) compares different events.

## Sources and methods

NatureWatch Canada owns these records. We use them under the [non-profit research and educational data policy](https://www.naturewatch.ca/data-policy/). The [final archive](https://www.naturewatch.ca/download/) closed on August 31, 2026. Dates below describe the subset summarized on the site. Each original XML file is linked.

- NatureWatch Canada, https://www.naturewatch.ca/, [PlantWatch data](https://www.naturewatch.ca/download_data/xml_export/AllPlantWatchAll20260831_english.xml) from 3 June 1979 to 31 May 2026, University of Ottawa, Canada. Downloaded on 13 December 2026.
- NatureWatch Canada, https://www.naturewatch.ca/, [FrogWatch data](https://www.naturewatch.ca/download_data/xml_export/AllFrogWatchAll20260831.xml) from 15 March 1999 to 19 May 2026, University of Ottawa, Canada. Downloaded on 13 December 2026.
- NatureWatch Canada, https://www.naturewatch.ca/, [IceWatch data](https://www.naturewatch.ca/download_data/xml_export/AllIceWatchAll20260831.xml) from 23 April 1900 to 27 April 2026, University of Ottawa, Canada. Downloaded on 13 December 2026.

The published file contains 32,276 qualifying reports in 85 event and species combinations. All source credits stay with the data. Read the original policy before any further use.

1. Read the XML observation nodes. Normalize province names and abbreviations, require Canadian region labels and coordinates within the broad Canadian envelope. Keep calendar dates from January 2 to August 31. Exclude invalid dates and potential January 1 placeholders, including a cluster of 24 first-bloom reports for red maple in Nova Scotia in 2021. This screen cannot detect all reporting or location errors.
2. Group by province or territory, calendar year, common name and event. PlantWatch uses the three separate observed categories. FrogWatch uses only the three audible-call categories in its nested observation field, excluding visual-only and negative reports. Exclude Oregon spotted frog reports outside BC following the [Canadian recovery strategy](https://www.canada.ca/en/environment-climate-change/services/species-risk-public-registry/recovery-strategies/oregon-spotted-frog-2015/part-2.html). IceWatch groups all water bodies with observed “Ice Off”.
3. Collapse identical coordinates and dates within each group. Require five such site-days. A single observer or frequently visited site can contribute multiple days. The original locations, notes and identifiers are never published here.
4. Convert month and day to a shared leap calendar, with January 1 at 1 and March 1 at 61. This convention can shift an interval crossing February 29 by a day relative to elapsed time in a non-leap year. Report count, median and inclusive interpolated 25th and 75th percentiles. The display rounds a half day up, while calculations and downloads retain fractional values.
5. Compare only shared qualifying years. Subtract the first region’s median date from the second, then compute the median of those signed gaps. Each year has equal weight. Guess first selects randomly from observed pairs with at least four days separating their medians. No score or answer history is retained.
6. A time series describes the records available. Sampling effort, locations, water bodies and observer identification can all change. These comparisons cannot establish climate trends or first appearances across an entire province.

## Explore the same species

The reviewed mapping in `web/data/plant-names.json` pairs individual [PlantWatch descriptions](https://www.naturewatch.ca/plantwatch/how-to-guide/plant-descriptions/) with unique accepted Plant Atlas VASCAN IDs and scientific names. Keep multi-species groups and unresolved names out. Each build validates names and qualifying years and publishes `data/plant-links.json`. Plant Atlas reads the small public index and sends an exact region, event and year. A missing observation shows a recovery option. Links back carry only the accepted species and region.

## Expand or customize

The default example and starting selections for each event live in `web/model.mjs` under `presets`. Set kind, source common name, region codes and year there. The lists, eligible matches and questions come from all qualifying records. In Across Canada, compare all qualifying regions with the first region in the selected year. A second region is optional. Shared links use a URL fragment. Selection processing and CSV generation occur locally. Apart from CoolCode's common page assets and aggregate counter, no service receives the selected filters.

The committed `web/data/seasons.json` is a fixed historical edition. There is no API key, schedule or live dependency. To reproduce it with the reviewed files, download the XML links above to a private directory outside the repo, then run the following with your actual download date.

```sh
python3 scripts/seasons.py /path/to/xml --downloaded YYYY-MM-DD
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server --directory dist
```

`scripts/seasons.py` pins the reviewed SHA-256 files and writes an aggregate only after all inputs pass validation. For a corrected edition, retain the earlier snapshot in Git, review dates, rights and fields, update EXPORTS and EDITION, regenerate, check the default comparison against the raw source and update citations, tests, Data Drawer and the hub. Keep MINIMUM at five or higher. Publish a reviewed commit to main to run the test, build and Pages workflow. Leave generated output and raw XML out of commits.

# Data sources

Everything in `data/` was prepared ahead of time from the sources below. The scripts in `tools/` show how (see [tools/README.md](tools/README.md)). Every figure shows its year on the map.

## Files

| File | What it holds | Built by |
|---|---|---|
| `india.json` | The 1/12° grid: heights and sea depth, flow directions for rivers and rain, distance to the sea, state ids, state names | `tools/build_data.py` |
| `borders.topo.json` | India's outline, state borders, de facto lines (TopoJSON) | `tools/build_states.py`, then `tools/build_vectors.sh` |
| `districts.topo.json` | District borders, an older set of 640 (TopoJSON) | `tools/build_states.py`, then `tools/build_vectors.sh` |
| `states.png`, `districts.png` | Lookup rasters: which state or district each point is in, and the distance to the nearest border | `tools/build_states.py` |
| `extra.json` | Towns, districts (name, state, centre, area), de facto lines | `tools/build_states.py` |
| `people.json` | By district and state, 2019-21: women who can read, women with ten or more years of school, women per 1,000 men, and homes with electricity, an improved toilet, clean cooking fuel, improved drinking water and health cover. By state only: people in 2026, men who can read, women who have used the internet | `tools/people_build.py` |
| `facts2.json` | Neighbour borders, land claimed but held by others, island distances, an approximate sea zone (EEZ) | `tools/build_facts2.py`, then `tools/facts2_pack.mjs` |
| `world.topo.json` | Every country's outline except India's (India is drawn from its official outline), simplified, for True size | `tools/world_build.mjs` |
| `uttarakhand.json` | Glaciers and rivers for the paper model (Natural Earth 1:10m). The Bhagirathi, Mandakini and upper Alaknanda are drawn through the towns on their banks | `tools/mkmodel.py` |
| `telangana.json` | The Godavari, the Krishna and the Nagarjuna Sagar reservoir for the paper model (Natural Earth 1:10m). The Manjira and the Musi are drawn through the towns on their banks. Kerala's rivers and backwaters are simplified lines in `js/core/models.js` | `tools/mktelangana.py` |
| `ladakh.json`, `jammukashmir.json`, `uttarpradesh.json`, `westbengal.json`, `sevensisters.json` | Rivers (and lakes and ice for Ladakh) for the paper models, from Natural Earth 1:10m. Rivers that file does not have are drawn through the places on their banks | `tools/mkmodels2.py` |
| `farm/index.json` | My farm: 713 districts, the usual harvest and land of 30 crops, neighbours, land by kind of crop in each state | `tools/farm_build.py` |
| `farm/crop-*.json` | One file for each crop: land (hundred acres) and harvest (quintals an acre) of every district, 1997-98 to 2022-23 | `tools/farm_build.py` |
| `farm/rain-*.json` | One file for each state: rain by month, 2009 to 2023, in mm | `tools/farm_build.py` |
| `farm/water.json` | Depth to water in government wells for 584 districts: summer and November, the change over four years, and each season from 2013 to 2020 | `tools/farm_water.py` |
| `farm/map.topo.json` | District shapes, simplified | `tools/farm_shapes.py`, then mapshaper, then `tools/farm_build.py` |
| `infra.json` | Main roads, railways, built-up areas, lakes, airports and sea ports | `tools/ne_build.py`, then `tools/ports_build.py` and `tools/airports.py` |

## Sources

- **India's outline and state borders:** Survey of India outline, via [DataMeet](https://github.com/datameet/maps).
- **Districts:** the 640 district boundaries shared by [DataMeet](https://github.com/datameet/maps), drawn in 2011. Many districts have been split since.
- **Homes, reading, school and health cover:** National Family Health Survey, NFHS-5, 2019-21 (Ministry of Health and Family Welfare; International Institute for Population Sciences). District tables from [SaiSiddhardhaKalla/NFHS](https://github.com/SaiSiddhardhaKalla/NFHS), state tables from [pratapvardhan/NFHS-5](https://github.com/pratapvardhan/NFHS-5). Checks: 2,728 district figures appear in both copies and all of them agree. The survey asks women and men aged 15 to 49, and it is a sample, so small gaps between districts mean little.
- **Districts that have been split:** the survey covers 707 districts and this map draws 640. A split district takes the figure of the part that kept its name; Warangal is the average of its two parts. Two shapes have no figure: Saraikela-Kharsawan, and one in Ladakh.
- **People:** projected for 1 July 2026 by the Technical Group on Population Projections, National Commission on Population (2020). India: 142.94 crore. Projections start from the last full count and are official estimates, not a new count.
- **Heights:** Mapzen terrain tiles, through the 1/12° altitude grid packaged with [pvlib](https://github.com/pvlib/pvlib-python). Heights come in 28 m steps.
- **Sea depth:** ETOPO (NOAA), public domain.
- **Neighbours:** border lengths from the Ministry of Home Affairs ([Lok Sabha answer](https://eparlib.sansad.in/bitstream/123456789/604061/1/106598.pdf)); people from the World Bank (2025); areas are published totals; sea distances are approximate.
- **Airports in India:** [OurAirports](https://ourairports.com/data/), public domain: the 116 with scheduled flights and an airport code, downloaded 23 December 2026. It is kept by volunteers, so a few may no longer have flights.
- **Rivers, lakes, roads, railways, built-up areas, sea ports, de facto lines, other countries:** [Natural Earth](https://www.naturalearthdata.com/), public domain. It uses 1:10m data, plus 1:50m country outlines via world-atlas for the facts. Six large ports Natural Earth lacks are placed by hand at approximate locations: Paradip, Haldia, Kamarajar (Ennore), Mormugao, Mundra and Hazira.
- **Official border and coast lengths** (quoted in the facts): Ministry of Home Affairs (land borders) and the 2025 coastline re-measurement.

- **Crops (My farm):** Directorate of Economics and Statistics, Ministry of Agriculture, [Crop Wise Area Production Yield](https://ckandev.indiadataportal.com/dataset/area-production-yield-apy) on India Data Portal, 1997-98 to 2022-23, downloaded 23 December 2026. Open Data Commons Attribution Licence.
  - "Total" rows are often part sums, so seasons are added up from their own rows.
  - Rice is turned into paddy at 67%. Cotton is lint in bales of 170 kg and jute is in bales of 180 kg, although the file says tonnes; cotton is turned into seed cotton at 34%.
  - Districts made in 2021 and 2022 have a year or two of figures, so they are counted with the district they came from. Their names are still in the list.
  - A district split since 2011 keeps its long record together with the others from the same old district.
  - Figures far outside a district's own series are left out, and so are whole-state slips, listed as `SLIPS` and `MIXED` in `tools/farm_build.py`. Sugarcane in Madhya Pradesh and Chhattisgarh changes unit from year to year and is left out. Coconut is counted in nuts and is left out.
  - In the chart of land by kind of crop, a jump or a hole that lasts one year takes the average of the years beside it.
  - A bad year is one where the harvest fell more than a fifth below the middle value of the three years before and the three after.
  - The usual harvest is the middle value of 2018-19 to 2022-23.
- **Rain (My farm):** India-WRIS, [Daily Rainfall Data](https://ckandev.indiadataportal.com/dataset/climate-data) on India Data Portal, whole years 2009 to 2023. Same licence. A newer district uses the rain of the district it came from. There are no figures for the Kashmir valley and the Andaman and Nicobar Islands. The dry year is the third driest.
- **Wells (My farm):** Central Ground Water Board, Changes in Depth to Water Level on India Data Portal, 2013 to 2020. Open wells and test borewells, so a deep farm borewell can differ. A district needs at least four wells. The change is the summers of 2017-19 set against 2013-15. November is not shown where it is much deeper than summer, because other wells were read then.
- **What to grow (My farm):** a rule of thumb in `js/core/cropfit.js`, not a survey of any field.
  - Water a crop needs, and how it stands drought: FAO, Irrigation Water Management, training manual 3. Rain that reaches the roots uses the same manual's formula (0.8 x rain - 25 mm for a month over 75 mm, 0.6 x rain - 10 mm below it). Paddy adds 200 mm to soak the field and 4 to 8 mm a day that sinks away.
  - Water the soil holds: training manual 1. Soil type, depth and standing water a crop can take: FAO EcoCrop.
  - One watering is counted as 60 mm. Dry year means the third lowest of the 15 years 2009 to 2023.
  - Good fit: the usual year covers the need, the dry year covers the least it can live on, the soil suits it, and farmers in or next to the district grow it. Possible: one of these is weaker, but at least six tenths of the need is met. A crop that many farmers there already grow is kept as possible even when the sum falls a little short.
  - Not counted: seeds, pests, soil health, salt, prices on the day.
  - Checked: each of the four biggest crops of every district (2,644) comes out as possible or better on some ordinary field there.
- **Left after costs (My farm):** the usual harvest of the district (or of the state, where the district has no record) at the government price, less the government's cost of growing. That cost is one figure per quintal for all India (it counts family work, not land rent), so it is turned into a cost per acre with India's usual harvest; where a district gets more than India does, half of the extra is charged for too. A bad year uses the lowest harvest of the last five. Rounded to ₹500. It is an average for all farms of a district.
- **Crop calendar (My farm):** `js/core/cropcal.js`. Days in each stage: FAO Irrigation and Drainage Paper 56, table 11, the row nearest to India; crops it leaves out use a near crop or the FAO EcoCrop cycle. The weeks a crop must not go dry: FAO, Irrigation Water Management, manual 4, table 2. Sowing months are the usual ones for India and move with place, seed and rain.
- **How much land your water can cover (My farm):** waterings a crop needs beyond rain in a usual and a dry year (60 mm each), against the waterings the farmer has for all of the land.
- **Bigha (My farm):** a usual size for each state is filled in, but it changes from place to place, so the page asks the farmer to change it.
- **Support prices and official cost:** Press Information Bureau: 13 May 2026 (kharif crops), 30 September 2026 (rabi crops, for 2027-28), 24 February 2026 (jute), 5 May 2026 (sugarcane). They are typed into `js/ui/farm.js` and need updating through the year. The cost of jute is worked out from the 61.8% margin in the release.
- **District shapes (My farm):** [datta07/INDIAN-SHAPEFILES](https://github.com/datta07/INDIAN-SHAPEFILES), MIT licence.

## Worked out in the browser

These aren't stored; the app computes them from the data above when needed:

- **Six scores** in the Compare studio (`js/ui/citylens.js`): each is a rank from 0 to 100 among places of the same kind.
- **Crowding:** a state's people in 2026 per km² of its land, as measured on this map's grid. There is no figure by district, because no recent count goes that deep.

## Licences

- Natural Earth and ETOPO: public domain.
- National Family Health Survey and the population projections: Government of India publications. Credit the Ministry of Health and Family Welfare, the International Institute for Population Sciences, and the National Commission on Population. The state and checking tables from pratapvardhan/NFHS-5 are shared under CC BY 4.0.
- DataMeet maps: check the licence in the [DataMeet repository](https://github.com/datameet/maps) before reusing the borders.
- Mapzen terrain: open data from several public sources. See Mapzen's terrain tiles attribution.
- Libraries loaded from CDNs: D3 (ISC), flubber (MIT), rough.js (MIT) and three.js (MIT), plus three-mesh-bvh and three-gpu-pathtracer (MIT). Fonts: EB Garamond, Inter, Noto Sans Telugu and Noto Sans Devanagari (SIL Open Font License). The bundled jsPDF and svg2pdf.js are MIT (see `js/vendor/README.txt`).


## State economy (`data/economy.json`)

Reserve Bank of India, *Handbook of Statistics on the Indian Economy 2025-26*, Tables 5–10 (compiled from the National Statistics Office): Net State Domestic Product at current and 2011-12 prices, income per person, and Net State Value Added by activity. Base 2011-12 series only, 2011-12 to 2025-26. Pulled from the PDF with `tools/rbi_econ.py`; every row's activities add up to its printed total. No separate figures for Ladakh, Lakshadweep, or Dadra and Nagar Haveli and Daman and Diu; Jammu & Kashmir from 2019-20 is the Union Territory only.

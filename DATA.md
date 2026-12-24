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

## Worked out in the browser

These aren't stored; the app computes them from the data above when needed:

- **Six scores** in the Compare studio (`js/ui/citylens.js`): each is a rank from 0 to 100 among places of the same kind.
- **Crowding:** a state's people in 2026 per km² of its land, as measured on this map's grid. There is no figure by district, because no recent count goes that deep.

## Licences

- Natural Earth and ETOPO: public domain.
- National Family Health Survey and the population projections: Government of India publications. Credit the Ministry of Health and Family Welfare, the International Institute for Population Sciences, and the National Commission on Population. The state and checking tables from pratapvardhan/NFHS-5 are shared under CC BY 4.0.
- DataMeet maps: check the licence in the [DataMeet repository](https://github.com/datameet/maps) before reusing the borders.
- Mapzen terrain: open data from several public sources. See Mapzen's terrain tiles attribution.
- Libraries loaded from CDNs: D3 (ISC), flubber (MIT), rough.js (MIT) and three.js (MIT), plus three-mesh-bvh and three-gpu-pathtracer (MIT). Fonts: EB Garamond and Inter (SIL Open Font License). The bundled jsPDF and svg2pdf.js are MIT (see `js/vendor/README.txt`).


## State economy (`data/economy.json`)

Reserve Bank of India, *Handbook of Statistics on the Indian Economy 2025-26*, Tables 5–10 (compiled from the National Statistics Office): Net State Domestic Product at current and 2011-12 prices, income per person, and Net State Value Added by activity. Base 2011-12 series only, 2011-12 to 2025-26. Pulled from the PDF with `tools/rbi_econ.py`; every row's activities add up to its printed total. No separate figures for Ladakh, Lakshadweep, or Dadra and Nagar Haveli and Daman and Diu; Jammu & Kashmir from 2019-20 is the Union Territory only.

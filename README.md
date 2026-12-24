# Classic India

**See India clearly.** Tap any state for its people, money, land and borders. Compare any two places. Meet the nine neighbours. Turn the land in 3D.

Open it: https://srujanchand.github.io/classic-india/

There is no build step and no server code: it's a static site of plain HTML, CSS, JavaScript modules and JSON data.

![India and its neighbours](docs/screenshot-map.jpg)

## Features

- **Start page:** asks where you're from and suggests three things to see that day. It shows once, never when someone opens a shared link, and stays in the menu.
- **State pages:** one page for every state and union territory: what it's known for, where it ranks on 15 measures, where it does best and where it's furthest behind, its money, neighbours and land. Pick your own state and it's marked in every list. Save or share its card as a picture.
- **Map style**: four looks (Classic, Terrain, Paper, Simple) and five switches for what is drawn on top. Choices are remembered.
- **The map:** soft relief, contours, sea-depth lines, rivers, lakes, main roads, railways, built-up areas, airports, sea ports, state and district borders. Districts appear by themselves as you zoom in.
- **India in 12 charts:** one page to scroll, about people, money, homes and land. Each chart opens with its finding, then the measure, the chart, the source and the numbers in a table. Share or save any one of them.
- **Data maps:** 16 maps on money, people, homes and travel. Each opens with one plain sentence worked out from the figures (`js/core/headline.js`), marks the average for India, points out why the highest and lowest places stand out, and has one joined colour bar: point at a colour to pick out its places. The sea turns white and the rivers step back, so the only colour is the data. Save any of them as a picture. Beside each map, every state is ranked, highest or lowest first.
- **What's here:** move the pointer, or tap on a phone, to see the district, state, height, nearest town and distance to the sea.
- **Place cards:** tap any state for six figures with its rank, or any district for its people, homes and land.
- **Search:** finds states, districts, cities, regions, facts, data maps, 3D models and charts.
- **Compare studio:** any two states, zones, districts, cities or drawn areas, side by side:
  - six scores on a spider chart
  - who's ahead where
  - places most like each one
  - live maps, or one laid over the other at true size
  - a small-multiples matrix
  - a scorecard
  - every district on one strip
  - spotlight: the rest of the map fades, in the studio or back on the main map
- **India in small maps:** India by district, one small map per measure.
- **True size:** drag any Indian state, district or area, all of India, or any country across a world map. Shapes keep their real size, and you can switch between Mercator (the usual web map, which swells land near the poles) and an equal-area view. A readout gives the size, a country of similar size, and what the shape is over. It works state to state inside India too (Kerala in Rajasthan, Goa on Delhi), with state borders and an India zoom button.
- **Neighbours:** the seven countries that share a land border with India and the two across the sea, each in its own colour, with border length, people, time difference, the states it touches, and its true size laid over India.
- **Learn:** facts in five topics (land, water, people, money, borders), each led by its finding and drawn on the map; a story; the places that shape India's frontiers, and what happens if the sea rises.
- **Explore:** a wall of 21 posters, one for every topic and special view, each drawn in code in its own style (80s neon, cartoon, painted houses, Art Deco, watercolour, folk line painting, linocut, airmail stamps, blueprint, pop art and more) in `js/ui/posters.js`. Every one keeps a calm top for the title and has something coral in it.
- **Menu:** share, save as a picture, make a poster, measure a distance.
- **My farm:** a page for farmers, for every district of India and 30 crops, in English, Telugu and Hindi, made for a phone. Pick a place or let the phone find it, tap your soil and your water, and one crop comes first: is the water enough, what is left after costs, when to sow. Below it, every crop with its reasons, by safety or by money, and a grid of six soils by four levels of water. A picture of the answer can be sent to others. *My crop*: the crop's year (sow, must not go dry, harvest), what your land gives, how often the harvest fails. *Water*: how much land your water can cover, how deep the wells near you are, and the rain. *Money*: support prices, your own sums, and two crops side by side. *India*: a D3 map of all districts that plays 26 years of harvests. Land in acres, bigha or hectares, harvest in quintals, bags or kg, depth in feet or metres, and a small tool to measure a field by walking it. What a farmer taps, types or shares of their location stays on the phone.
- **Economy:** every state's income per person, growth, size and what its economy is made of (RBI Handbook of Statistics 2025-26), on the state card, as map shading, in Compare and in India in small maps.
- **Islands and Union Territories:** every UT and the larger islands drawn side by side on one page, islands grouped by where they are.
- **Paper models:** Uttarakhand, Kerala, Telangana, Ladakh, Jammu & Kashmir, Uttar Pradesh, West Bengal and the Seven Sisters (seven states in one model), cut from sheets of paper. Each builds itself, then you can change the season, move the sun and visit its places. To add a state, give it an entry in `js/core/models.js` or `models2.js`; its landmarks, trees, animals and boats are drawn in `js/ui/landmarks.js` and `landmarks2.js`.
- **See in 3D:** any state or district as a lifted terrain block, with the real sun for any time and month, snow by season (an estimate), and a slice with its height profile.
- **Save and share:**
  - the current view as a picture with a title, key, scale bar and sources, or as SVG
  - posters as PDF, SVG or PNG
  - links that remember the place, shading and view

![Three states compared, district by district](docs/screenshot-compare.jpg)

![India in 12 charts](docs/screenshot-charts.jpg)

## Run it locally

The pages load JavaScript modules and JSON, so open them through a local web server, not as `file://`:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

D3, flubber, rough.js, three.js and the fonts load from cdnjs and jsDelivr at pinned versions, so you need an internet connection.

## Host it on GitHub Pages

1. Push this folder to a GitHub repository, with `index.html` at the top level.
2. In the repository, go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**. Then pick your main branch and the `/ (root)` folder.
4. After a minute the site is live at `https://<your-user>.github.io/<repo>/`.

All paths are relative, so the site works from a project page sub-folder. The `.nojekyll` file tells GitHub Pages to serve every file as it is.

## Links

The address bar remembers what you're looking at, so any view can be shared:

| Link | Opens |
|---|---|
| `#state=16` | a state (by id) |
| `#place=16` | a state's own page (by id) |
| `#farm=siddipet-692&tab=grow&crop=cotton&lang=te&field=red.medium.some.r` | My farm: a district (name and government code), a state (`punjab`) or `india`, with tab (`grow`, `crop`, `water`, `money`, `india`), crop, language (`en`, `te`, `hi`) and field (soil, depth, water, season) |
| `#dist=123` | a district (by id) |
| `#shade=toilet` | the map shaded by a measure |
| `#at=78.5,17.4,6` | a view: longitude, latitude, zoom relative to all of India |
| `#studio=c:0,c:1&t=overview` | the Compare studio (tabs: `overview`, `maps`, `matrix`, `score`, `districts`) |
| `#matrix=homes` | India in small maps (`homes` or `people`) |
| `#spot=c:0,16` | two places lit up on the main map, everything else faded |
| `#truesize=in@15,51\|10@10.4,51.1&v=merc` | True size: each shape as key@longitude,latitude (`in` is India, `w:japan` a country); view `merc` or `equal` |
| `#country=Nepal` | a neighbour (`all` for the list) |
| `#fact=…` | a fact from Learn |
| `#charts=5` | India in 12 charts, at a chart (1 to 12) |

## Project structure

```
index.html              the page
css/app.css             all styles
js/
  main.js               loads the data, starts the map, handles links
  config.js             labels, sea names, town and peak heights
  core/                 grid and geography helpers, height surface, lookup rasters, TopoJSON, number formats, one line about each state (states.js)
  ui/
    inspect.js          the map: layers, labels, selection, measuring, SVG export
    mapplus.js          shading, the on-map title card, "what's here", saving the view, view links
    layout.js           top bar, menus, panels and phone sheets
    search.js           search for places and facts
    vecfacts.js         facts, the sea and distance tools, About, place cards
    compare.js          the Compare panel (states, zones, districts, cities, drawn areas)
    studio.js           the Compare studio page
    citylens.js         the six scores (connections, big cities nearby, easy land, learning, homes, built up)
    matrix.js           small-multiple maps and round legend breaks
    styles.js           the Map style panel: looks and what to show
    place.js            the page for one state, and its share card
    farm.js             My farm: the page (pictures in farmviz.js, more pictures in farmplan.js, rules for what grows in core/cropfit.js, the sowing calendar in core/cropcal.js, words in farmwords.js, farmwords2.js and farmwords3.js, place names in farmnames.js, crop drawings in farmart.js)
    ranks.js            where each state ranks, and your own state
    welcome.js          the start page
    truesize.js         True size: places dragged across a world map at their real size
    explore.js          the Explore menu and its pictures
    charts.js           India in 12 charts
    around.js           Neighbours: the countries around India
  vendor/pdf.js         jsPDF and svg2pdf.js bundle for PDF posters (see vendor/README.txt)
data/                   the map data (see DATA.md)
tools/                  scripts that rebuilt the data from the sources (see tools/README.md)
docs/                   screenshots for this page
```

## Data

The data comes from the Survey of India outline (via DataMeet), the National Family Health Survey, the official population projections, the Reserve Bank of India, Natural Earth, OurAirports, World Bank, Mapzen terrain and ETOPO. [DATA.md](DATA.md) lists every source, what each data file holds, and the licences.

## Browser support

Recent Chrome, Edge, Firefox and Safari, on desktop and phone. The 3D relief view needs WebGL. Motion stops if the device asks for reduced motion.

## Licence

No licence has been chosen yet. Add a `LICENSE` file before others reuse the code; MIT is a common choice for a project like this. The data keeps its own licences, listed in [DATA.md](DATA.md).

## Design system

- `js/core/palette.js` holds every map and data colour by meaning; the first block of `css/app.css` holds the same names for the interface, plus type, spacing, corner and shadow steps.
- Type comes in eight sizes, 12 to 44 px. Headlines are EB Garamond, everything else is Inter.
- Blue is only ever water. The interface is black, white and neutral grey. Coral (`#f0483e`) is only ever the place you chose.
- Each data topic has one colour: green for money, plum for people, amber for homes, blue for travel, clay for land. In Compare the colours belong to the places instead, and each place's districts are drawn in tints of its own colour.
- The five-step ramps have even lightness steps and were checked for red-green colour blindness.

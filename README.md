# Classic India

An interactive vector map of India, drawn with D3 on a canvas. Relief, rivers, roads, railways, state and district borders, Census 2011 figures by district, a Compare studio for any two places, and posters you can save.

There is no build step and no server code: it's a static site of plain HTML, CSS, JavaScript modules and JSON data.

![The map shaded by district](docs/screenshot-map.jpg)

## Features

- **The map:** soft relief and seven terrain styles, contours, sea-depth lines, rivers, lakes, main roads, railways, built-up areas, airports, sea ports, state borders and 2011 districts. Districts appear by themselves as you zoom in.
- **Shade districts:** colour every district by electricity, toilets, cooking gas, tap water, phones, reading, women per 1,000 men, crowding, people within 100 km, distance to an airport or a port, railway density, built-up land or flat land. Legend breaks are rounded.
- **What's here:** move the pointer, or tap on a phone, to see the district, state, height, nearest town and distance to the sea.
- **Place cards:** tap any state or district for its area, borders, neighbours, census figures and where its rain drains.
- **Compare studio:** any two states, zones, districts, cities or drawn areas, side by side:
  - six scores on a spider chart
  - who's ahead where
  - people within reach
  - places most like each one
  - live maps, or one laid over the other at true size
  - a small-multiples matrix
  - a scorecard
  - every district on one strip
- **India matrix:** India by district, one small map per measure.
- **Learn:** facts drawn on the map, a story, a quiz, and issues such as crowding, literacy and services.
- **Tools:** distance and climb, where rain goes, rising sea, size against countries, sunrise and sunset.
- **Views:** hex tiles, circles, sketch, ridgelines, 3D blocks and a 3D relief model.
- **Save and share:**
  - the current view as a picture with a title, key, scale bar and sources, or as SVG
  - posters as PDF, SVG or PNG
  - links that remember the place, shading and view

![The Compare studio](docs/screenshot-compare.jpg)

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

All paths are relative, so the site works from a project page sub-folder. The empty `.nojekyll` file tells GitHub Pages to serve every file as it is.

## Links

The address bar remembers what you're looking at, so any view can be shared:

| Link | Opens |
|---|---|
| `#state=16` | a state (by id) |
| `#dist=123` | a district (by id) |
| `#shade=toilet` | the map shaded by a measure |
| `#at=78.5,17.4,6` | a view: longitude, latitude, zoom relative to all of India |
| `#studio=c:0,c:1&t=overview` | the Compare studio (tabs: `overview`, `maps`, `matrix`, `score`, `districts`) |
| `#matrix=homes` | the India matrix (`homes` or `people`) |
| `#fact=…` | a fact from Learn |

## Project structure

```
index.html              the page
css/app.css             all styles
js/
  main.js               loads the data, starts the map, handles links
  config.js             labels, sea names, town and peak heights
  core/                 grid and geography helpers, height surface, lookup rasters, TopoJSON, number formats
  ui/
    inspect.js          the map: layers, labels, selection, measuring, SVG export
    mapplus.js          shading, the on-map title card, "what's here", saving the view, view links
    layout.js           top bar, menus, panels and phone sheets
    search.js           search for places and facts
    vecfacts.js         facts, tools, quiz, About, place cards
    compare.js          the Compare panel (states, zones, districts, cities, drawn areas)
    studio.js           the Compare studio page
    citylens.js         the six scores (connections, market reach, land, learning, homes, built up)
    matrix.js           small-multiple maps and round legend breaks
    regions.js, play.js, lens.js, terrain.js, altviews.js, prisms.js, relief3d.js, poster.js
  vendor/pdf.js         jsPDF and svg2pdf.js bundle for PDF posters (see vendor/README.txt)
data/                   the map data (see DATA.md)
tools/                  scripts that rebuilt the data from the sources (see tools/README.md)
docs/                   screenshots for this page
```

## Data

The data comes from the Survey of India outline (via DataMeet), Census 2011, Natural Earth, Mapzen terrain and ETOPO. [DATA.md](DATA.md) lists every source, what each data file holds, and the licences.

## Browser support

Recent Chrome, Edge, Firefox and Safari, on desktop and phone. The 3D relief view needs WebGL. Motion stops if the device asks for reduced motion.

## Licence

No licence has been chosen yet. Add a `LICENSE` file before others reuse the code; MIT is a common choice for a project like this. The data keeps its own licences, listed in [DATA.md](DATA.md).

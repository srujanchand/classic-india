# Rebuilding the data

You don't need these scripts to run or host the site: the finished data is already in `data/`. They're here to show how each file was made, and to rebuild it if a source changes.

Run every script from the repository root. Put downloaded inputs in `sources/`; scripts write scratch files to `build/`. Both folders are in `.gitignore`. Outputs go straight into `data/`.

Downloaded files are untrusted input: keep them in `sources/` and run Python with `-I` so nothing in that folder can be imported.

## Python and Node packages

```sh
pip install numpy h5py opencv-python pyshp pvlib
npm i mapshaper world-atlas topojson-client topojson-server topojson-simplify d3-contour   # for build_vectors.sh and facts2_pack.mjs
```

## Order

| Step | Command | Needs in `sources/` | Writes |
|---|---|---|---|
| 1 | `python3 -I tools/build_data.py` | `etopo10.nc` (ETOPO), `india-soi.geojson` (Survey of India outline), `Admin2/` (DataMeet states), `ne/` (Natural Earth 1:10m) | `data/india.json` |
| 2 | `python3 -I tools/build_states.py` | `india-soi.geojson`, `Admin2/`, `dm/2011_Dist` (DataMeet districts), `ne/` (populated places, de facto lines) | `data/states.png`, `data/districts.png`, `data/extra.json`, and `build/vec/*.json` |
| 3 | `sh tools/build_vectors.sh` | (`build/vec/` from step 2) | `data/borders.topo.json`, `data/districts.topo.json` |
| 4 | `python3 -I tools/census_match.py` | `census/districts2011.csv` (india-districts-census-2011) | `build/cmatch.json` |
| 5 | `python3 -I tools/census_build.py` | `census/hlpca2011.csv` (Houselisting table) | `data/census2011.json` |
| 6 | `python3 -I tools/build_facts2.py`, then `node tools/facts2_pack.mjs` | `build/countries.json` and `build/topo_parts.json`, made from world-atlas 1:50m country outlines | `data/facts2.json` |
| 7 | `python3 -I tools/ne_build.py sources/ne data/infra.json` | Natural Earth 1:10m roads, railroads, urban areas, lakes and airports (GeoJSON) | `data/infra.json` |
| 8 | `python3 -I tools/ports_build.py sources/ne/ne_10m_ports.geojson data/infra.json` | Natural Earth 1:10m ports | adds ports to `data/infra.json` |

| 9 | `node tools/world_build.mjs 0.3` | (none: uses the world-atlas npm package, Natural Earth 1:50m) | `data/world.topo.json` |

`build_data.py` can use a sharper height source: `DEM_TIF=path/to/srtm.tif RES=24 python3 -I tools/build_data.py`. If you change `RES`, check the rest of the app, which expects the 1/12° grid.

The scripts were written for one machine and haven't been run from this repository layout yet. Expect to adjust file names in `sources/` to match what you download.

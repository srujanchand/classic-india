#!/bin/sh
# One vector source for every border (needs: npm i mapshaper). Inputs prepared in build/vec by build_states.py:
# outline.json (Survey of India), states.json (DataMeet Admin2), districts.json (Census 2011), defacto.json (Natural Earth).
# Snapping and cleaning make neighbours share exact edges, so each border is stored once.
set -e; cd "$(dirname "$0")/../build/vec"; M="npx mapshaper"
$M -i outline.json states.json defacto.json combine-files snap snap-interval=0.002 -dissolve target=outline -filter-islands target=outline min-area=1km2 \
   -clean target=states -clip target=states outline -clean target=states -simplify target=* interval=300 keep-shapes \
   -o target=* format=topojson quantization=40000 ../../data/borders.topo.json
$M -i outline.json districts.json combine-files snap snap-interval=0.002 -dissolve target=outline -filter-islands target=outline min-area=3km2 \
   -clean target=districts -clip target=districts outline -clean target=districts -filter-islands target=districts min-area=3km2 \
   -simplify target=* interval=500 keep-shapes -drop target=outline -o target=districts format=topojson quantization=20000 ../../data/districts.topo.json

#!/usr/bin/env bash
# Rebuild ../data from the public sources. Needs about 6 GB of disk and 12 GB of RAM.
# Usage: ./refresh.sh /path/to/empty/work/folder
set -euo pipefail
T=$(cd "$(dirname "$0")" && pwd); export MANHATTAN_WORK=${1:?give a work folder}
mkdir -p "$MANHATTAN_WORK"/{facts,shops,soda,overture,osm,gml,img18,work/t,work} "$T/../data/roofs"; cd "$MANHATTAN_WORK"
[ -f gml/DA_WISE_GML.zip ] || curl -fL -o gml/DA_WISE_GML.zip https://maps.nyc.gov/download/3dmodel/DA_WISE_GML.zip
curl -fL -o osm/ny.osm.pbf https://download.bbbike.org/osm/bbbike/NewYork/NewYork.osm.pbf
python3 "$T/soda.py" soda; python3 "$T/places.py" get; python3 "$T/ov.py"; python3 "$T/osm.py"
for i in 12 13 19; do python3 "$T/gmlparse.py" $i; done
for s in img terrain chm bld ground places pack ortho finish ghosts times_square ads walls; do echo "== $s"; python3 "$T/$s.py"; done
python3 "$T/west.py" "$T/../data/west.json" "$T/../data/bridges.json" "$T/../data/b"
python3 "$T/facts.py" get; python3 "$T/facts.py"   # owners, sales, rents, violations. Fine to run alone, monthly
python3 "$T/towers.py" get; python3 "$T/towers.py"; python3 "$T/years.py"; python3 "$T/walltone.py"   # towers and years the footprint file missed, then wall repairs
python3 "$T/curbside.py" get; python3 "$T/curbside.py"; python3 "$T/layers.py"; python3 "$T/viewmap.py"
[ -d "$T/../data/around" ] || { python3 "$T/surround.py" get; python3 "$T/surround.py"; }
# To refresh only the shops, in a work folder that already holds a full build: places.py get, places.py, restock.py

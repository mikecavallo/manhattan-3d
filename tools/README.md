# Data pipeline

These scripts turn public records into the files in `../data`. The page itself needs none of this at run time.

```bash
pip install numpy scipy shapely pyproj requests duckdb osmium rasterio pillow
./refresh.sh /path/to/work/folder
```

| Step | Reads | Makes |
| --- | --- | --- |
| `soda.py` | NYC Open Data | footprints, tax lots, landmarks, trees, hydrants, sidewalks, restaurants |
| `osm.py`, `ov.py` | OpenStreetMap, Overture Maps | roads, building parts, places |
| `gmlparse.py` | NYC 3-D Building Model (2014 survey) | roof surfaces per building |
| `img.py` | NYC 2024 orthoimagery | roof photos |
| `terrain.py`, `chm.py` | NYC elevation points, Meta/WRI canopy height | ground and tree heights |
| `bld.py` | all of the above | one mesh per building |
| `ground.py`, `places.py` | | parks, streets, water, storefront positions |
| `pack.py`, `ortho.py`, `finish.py` | | the tiles the page loads |
| `times_square.py` | building walls | position and size of every Times Square screen (`tsq.json`) |
| `ads.py` | Lorem Picsum (Unsplash license) | photos behind the invented ads |

`bld.py` has a short list of hand fixes (`FIXH`, the Vessel) for wrong heights in the city file.

## Change the Times Square ads

Edit the `ADS` list at the top of `../times.js`: photo, headline, brand, tagline and colors, one line each. Put a 1024 x 576 JPEG in `../data/ads` and use its file name (without `.jpg`) as the first value. The news tickers are the `NEWS` list below it.

OpenStreetMap data is ODbL: keep the attribution in the page's "About the data" panel.

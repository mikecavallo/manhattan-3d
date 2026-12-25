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
| `ground.py` | | parks, streets, water |
| `places.py` | permits, licenses, inspections, the storefront registry, FDIC, OpenStreetMap, Overture | which shops are open, and where each one's front is. Run `places.py get` first |
| `restock.py` | `places.py` output | swaps the shops on a finished map without rebuilding the city |
| `pack.py`, `ortho.py`, `finish.py` | | the tiles the page loads |
| `times_square.py` | building walls | position and size of every Times Square screen (`tsq.json`) |
| `ads.py` | Lorem Picsum (Unsplash license) | photos behind the invented ads |
| `walls.py` | Poly Haven (CC0) | brick, stone and concrete textures in `data/walls` |
| `ghosts.py` | building footprints | stops drawing shops whose building no longer exists |
| `west.py` | OpenStreetMap | the High Line deck, paths, beds and columns, and the rail yard tracks (`west.json`) |
| `facts.py` | NYC Finance, ACRIS, HPD, DOB, 311, DHCR, StreetEasy | the building records (`f/`, `facts.json`): owner, sales, rent, upkeep. Needs `pdftotext`. Run `facts.py get` first |
| `towers.py` | DOB new-building filings, the property file | redraws towers whose height the city file never updated (105 buildings). Run `towers.py get` first |
| `years.py` | the same, plus landmark records | settles the year built where two city files disagree. Run it after `towers.py` |
| `walltone.py` | none | gives 206 prewar buildings drawn as glass their stone and brick back, turns 16 pink walls to brick, and sets the skin of 57 well-known buildings by hand. Run it after `years.py` |
| `curbside.py` | parking signs (`nfid-uabd`), shed permits (`rbx6-tga4`) | parking spots (`st/`) and sidewalk sheds (`sheds.json`). Run `curbside.py get` first |
| `layers.py` | the building records | the columns behind the map layers (`layers.json`) |
| `viewmap.py` | the packed tiles | `water.png`, which tells the window view what is a river and what is the park |
| `surround.py` | USGS National Map photos, Census water outlines | New Jersey, Brooklyn, Queens and the Bronx (`around/`). Run `surround.py get` first |

`bld.py` has a short list of hand fixes (`FIXH`, the Vessel) for wrong heights in the city file.

## How shops are chosen

`places.py` treats every list as evidence, not as truth. Each shop collects points: a health permit, a state food, liquor, salon or tobacco license, a city license, an FDIC branch, a city inspection that found it open. Recent OpenStreetMap edits count for more than old ones, and web listings count by how often each publisher turned out right against inspections. A closed inspection, a surrendered license, or a restaurant with no permit counts against it. Shops above the line go on the map.

The city's storefront registry then says how many shops each building has. If the map has fewer names than that, the rest are drawn with a blank sign. Storefronts reported empty are drawn empty.

`HOLDOUT=1` hides half of the city's inspections from the build, so the result can be graded against shops it never saw.

## Change the Times Square ads

Edit the `ADS` list at the top of `../times.js`: photo, headline, brand, tagline and colors, one line each. Put a 1024 x 576 JPEG in `../data/ads` and use its file name (without `.jpg`) as the first value. The news tickers are the `NEWS` list below it.

OpenStreetMap data is ODbL: keep the attribution in the page's "About the data" panel.

## Facades

`facade.js` draws every wall in the shader: window recesses, sills, air conditioners, rooms and reflections are traced per pixel, not modeled. Styles are numbered in `pack.py` (0 brick to 11 Vessel). `details.js` places stoops, fire escapes, doors and canopies by building age, class and height. Cornices are built in `worker.js`.

## Landmarks

Three files, all keyed by the city's building number (BIN):

- `landmarks.js`: window pattern, floor height, materials and night lighting per building. `f` lists facade types, `pick` chooses one per wall, `from` switches type above a height.
- `monuments.js`: geometry the survey does not have (crowns, domes, porticos, statues, signs). `drop` says which survey parts to leave out or cut down.
- `kit.js`: the modeling helpers those two use. Coordinates are metres in the building's own frame; a front faces -y.

`worker.js` adds this geometry to the same mesh as every other building, so picking, shadows and streaming need nothing extra.

## The High Line and the rail yard

`west.js` builds both from `data/west.json`. Deck, walkways, beds, columns, benches' spots and yard tracks follow the map. Plants, people and which trains are parked are made up. Trains are generic stainless multiple-unit cars sized like the Long Island Rail Road's.

## Shop logos

`logos/table.txt` has one line per brand: sign color, artwork, wording, and the hanging sign. `storeMaterial` and `bladeMaterial` in `materials.js` read the finished sheet.

```bash
cd logos
npm i playwright simple-icons
python3 fetch.py /path/to/work                                    # Wikimedia Commons artwork, licenses, CREDITS.md
node icons.mjs /path/to/work node_modules/simple-icons/icons
python3 build.py /path/to/work ../../data                         # logos.webp and logos.json
cp CREDITS.md ../../data/logos-credits.txt                          # the About panel links to this copy
```

A brand with no free artwork on Commons (Chipotle, Joe & The Juice, Luckin) keeps a plain lettered sign in its own color. Logos are trademarks of their owners; see `logos/CREDITS.md`.

## People and vehicles

`movers/` turns two open model libraries into the small files in `../data/people` and `../data/cars`. The source models are not in this repo.

```bash
# people: 26 Microsoft Rocketbox avatars (MIT). Needs a clone of github.com/microsoft/Microsoft-Rocketbox
cd movers
npm i three@0.186.1 meshoptimizer
export ROCKETBOX=/path/to/Microsoft-Rocketbox
node people.mjs ../../data/people
python3 people_tex.py ../../data/people

# vehicles: six Open Robotics models (CC0) from app.gazebosim.org, unpacked into one folder
python3 cars.py /path/to/models /path/to/work
python3 carpack.py /path/to/work
```

`people.mjs` cuts each skeleton from 80 bones to 22, relaxes the fingers, bakes walk, idle, texting and talking clips, and writes three detail levels per person. `people.json` is the cast list. `cars.py` works out which texels are paint, glass, headlight and tail light, repaints the ambulance as a box truck and blurs the wheel badges. `carpack.py` rounds off the bodies and splits out the wheels.

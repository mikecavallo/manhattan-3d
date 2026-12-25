# Manhattan in 3D

All of Manhattan in a browser tab. 45,600 buildings at their surveyed positions and heights, the real street grid, the parks, the bridges, and about 41,000 named shops and businesses. Fly over it, drop to the sidewalk and walk, or stand at any window and see what it looks out on.

![Lower Manhattan from over the Hudson at dusk, with the office lights coming on](docs/dusk.jpg)

**[Open it in your browser](https://mikecavallo.github.io/manhattan-3d/)**, **[take the 90-second tour](https://mikecavallo.github.io/manhattan-3d/?tour)**, or read **[what it is for](https://mikecavallo.github.io/manhattan-3d/product.html)**.

No accounts, no API keys, no build step. It is plain JavaScript, WebGL, and a folder of data.

## Run it

You need [Git](https://git-scm.com), [Python 3](https://www.python.org), and a recent desktop browser.

```bash
git clone https://github.com/mikecavallo/manhattan-3d.git
```

```bash
cd manhattan-3d
```

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>. Double-clicking `index.html` will not work, because browsers block module scripts and data files opened straight from disk.

The folder is static, so any web host will serve it as is.

## Controls

It plays like Minecraft. The mouse is your head, WASD is your feet. No button to hold.

| Input | What it does |
| --- | --- |
| Mouse | Look around |
| `W` `A` `S` `D` | Move |
| Arrow keys | Walk forward and back, turn left and right |
| `Shift`, or double-tap `W` | Run |
| `Space` | Jump |
| `Space` twice | Start or stop flying |
| `Space` / `Shift` while flying | Up / down |
| Click | See what you are aiming at: address, year, floors, height, shops |
| Double-click | Go down to that street |
| `M` | Switch to a map you can drag |
| `E` | Hold the view still and free the pointer |
| `/` | Search for an address, store, park or building |
| `H` | Show or hide the controls |
| `Esc` | Let go of the mouse, close a card, or go back up |

![Aiming at the Flatiron Building opens a card with its owner, valuation and tax](docs/controls.jpg)

### On a phone

![Walking up Fifth Avenue on a phone, with the stick at the lower left](docs/phone.jpg)

| Input | What it does |
| --- | --- |
| Stick, lower left | Walk. Push it all the way to run. With one thumb, pushing sideways also turns you |
| Drag anywhere else | Look around |
| Two fingers apart / together | Go forward / back |
| **Fly** | Lift off. Hold ▲ and ▼ to climb and drop, **Land** to come down |
| Tap a building | Open its record. Pull the card down to close it |
| **Map** | Back to the map: drag to move, pinch to zoom, twist to turn, two fingers up or down to tilt |
| Pinch right in, or double-tap | Drop onto that street |

Time of day, labels and traffic are under **More**.

The slider at the bottom sets the time of day. **Drive** takes you down the street by itself, **Traffic** and **Labels** turn those on and off, and the buttons along the top jump to well-known places.

## Look up a building

Click any building for its record. 45,100 buildings have one.

![A building's card with rent, owner and upkeep](docs/record.jpg)

- **Rent.** Asking rents in the neighborhood by apartment size, an estimate of what tenants in the building pay on average, whether it has rent-stabilized homes, open hazardous violations, a year of heat, noise and pest complaints, bedbug filings, and housing court cases.
- **Owner.** Who owns it, the last full sale, the latest and median apartment sale in condos and co-ops, the city's valuation, the property tax, and how much more the zoning would allow.
- **Building.** Height, floors, year, use, architect, active permits, sidewalk shed, facade inspection, energy grade and flood zone.

**How the rent estimate works.** Nobody publishes the real rent for every building. The city did publish the income of about 4,000 Manhattan rental buildings, so a small model learns the link between a building's income, valuation, size, age and place. It is then matched to the average rents the Rent Guidelines Board reports for 2024 ($2,989 in core Manhattan, $1,549 uptown). On buildings held back for testing, half the estimates were within 11% of the published figure, 80% within 22%, and 90% within 30%. The card shows the 80% range. It is an average over everyone living there, including tenants who moved in long ago. It is not the price of an empty apartment.

People who own a one to three family home are shown as "A private individual". Records lag real life and can be wrong. This is not an appraisal, legal advice, or a tenant screening tool.

## Look out a window

Open a building, press **See the view from inside**, and pick a floor. You stand at that window. What blocks the view there blocks it here, because the buildings outside have their surveyed heights.

![The view from a high floor on Central Park West with the sun report](docs/window.jpg)

It works out how many hours of direct sun the window gets in winter, spring and summer, and what you can see from it. **Make a one-page report** turns it into a sheet you can print or save as a PDF.

## Color the map

**Map layers** paints every building by one thing: average rent, open violations, age, years since the last sale, unused building rights, or empty storefronts. Drag the range and everything outside it goes gray. An owner with several buildings can be shown on the map as a whole.

![The East Village colored by estimated rent](docs/layer.jpg)

**Save** a building to put it on your shortlist, then compare them side by side.

## Share it, or put it on your page

**Share** copies a link to the exact view: spot, direction, hour, season, building and layer. You can add a headline and a contact line, which show on the view for whoever opens it and are stored only in the link. It also gives you a line of HTML for your own site:

```html
<iframe src="https://mikecavallo.github.io/manhattan-3d/?embed=1#at=m~-1500~-5550~2800~1.02~0.092" width="100%" height="480"></iframe>
```

### Links from an address

An address and a floor are enough. This opens at a window on the 14th floor:

```text
https://mikecavallo.github.io/manhattan-3d/#view=200%20East%2062nd%20Street&floor=14
```

It reads addresses the way people type them, so `200 E 62nd St Apt 14B, New York, NY 10065` lands in the same place, and `432 Park Ave PH` opens on the top floor. Add `&hour=9` for the morning, `&n=` for a headline and `&by=` for a contact line. For an iframe, put `?embed=1` before the `#`.

With a list of listings, use **[the link maker](https://mikecavallo.github.io/manhattan-3d/links.html)**: paste the addresses, one per line, and copy a link for each or download them all as a spreadsheet. It runs in your browser and sends nothing anywhere.

Two things to check before you send one. Apartment numbers do not always match the floor. And the link opens on the side of the building with the most open view, which may not be that apartment's side.

A link does not wait for the whole island. It loads the blocks around its own building first, far enough out that the sun hours are right, and opens. On a 10 megabit connection that took 9.7 seconds in testing, against 22.5 when it waited for everything.

## What you will see

### Street level

Walls are drawn per pixel, with recessed windows, sills, air conditioners and lit rooms behind the glass. Shop windows open into a room that fits the trade. Brownstones get stoops and tenements get fire escapes. Cars, cabs and buses follow the direction of each street, and brake for you. Cars park where the city's parking signs allow it. Sidewalk sheds stand where there is a permit for one. People walk, stand around, talk and text.

![A tree-lined street in the West Village with shops and people](docs/street.jpg)

### Weather, seasons and light

Pick the season, the weather and the hour, or press **Right now** for New York as it is this minute.

| | |
| --- | --- |
| ![Rain at night on a downtown street](docs/rain.jpg) | ![Snow on a side street](docs/snow.jpg) |

### Shops with their own signs

About 450 brands carry their real logo over the window, and 90 of them also on a sign that hangs over the sidewalk. Everyone else gets a lettered sign with their name. Signs light up at night.

![A Just Salad corner in the evening, with T-Mobile and McDonald's down the block](docs/shops.jpg)

### Times Square

The screens hang on the real surveyed walls. The ads scroll, the tickers run, and the light spills onto the street. The brands and ads on the screens are made up.

![Times Square at night](docs/times-square.jpg)

### From the air

Glass towers mirror the roofs and streets below them. Their tint follows the decade they were built where no color is on record: bronze and black in the 1960s, clear and neutral today. After dark, offices light up floor by floor and homes one window at a time, and the skyline streaks across the harbor.

Flat roofs have parapets, stair bulkheads, chimneys, cooling towers and air conditioners, and about 5,800 of them carry a wooden water tank. Which roofs get what follows each building's age, height and use. The exact spot is a guess, so none of it counts in the sunlight figures.

![Rooftops with parapets, chimneys, cooling units and a water tank](docs/roofs.jpg)

![Midtown from the south in the late afternoon](docs/midtown.jpg)

### The High Line

The whole park from Gansevoort Street to 34th Street, up on its columns: plank paths, planting beds, old rails, benches and railings. You can walk all of it. Press **High Line** at the top.

![Walking the High Line between brick buildings in the West 20s](docs/high-line.jpg)

It bends around the West Side Yard, where 169 commuter rail cars are parked on the mapped tracks.

![The High Line curving around the rail yard, with Hudson Yards behind](docs/rail-yard.jpg)

### The parks

Trees come from the city tree census and a one-meter canopy map, so Central Park has its real clearings, paths, roads and ponds.

![Central Park in fall color](docs/park.jpg)

### Landmarks

33 landmarks have hand-built parts: the Vessel, the Chrysler crown, the Statue of Liberty, Grand Central, the Flatiron, the Guggenheim, the Oculus and others. Another 26 keep the surveyed shape with their own windows, materials and night lighting, and 25 more well-known towers have their facades drawn by hand.

| | |
| --- | --- |
| ![The Vessel at Hudson Yards](docs/vessel.jpg) | ![The Flatiron Building](docs/flatiron.jpg) |
| ![The Statue of Liberty](docs/liberty.jpg) | ![The Brooklyn Bridge and Lower Manhattan](docs/brooklyn-bridge.jpg) |

![The skyline at night](docs/night.jpg)

## What is real and what is not

This is the part worth reading before you trust a detail.

**Measured.** Building footprints, heights and most roof shapes. Streets, sidewalks, parks, shoreline, terrain, bridges, subway entrances, hydrants, trees. Rooftops use 2024 aerial photos.

**Listed.** Shops. 31,200 named storefronts, 9,900 more businesses listed on a building's card (upper floors, or more names than the building has room for), 2,900 occupied storefronts with a blank sign because no list gives a name we trust, and 3,000 storefronts reported empty, drawn empty. A shop is on the map when the evidence says it is open: city health permits and inspections, state food, liquor, salon, tobacco and lottery licenses, bank branches, OpenStreetMap and Overture Maps, all downloaded in December 2026. The city's storefront registry says how many shops each building has.

How good is it? Checked against city records:

| Check | Result |
| --- | --- |
| Buildings with an occupied storefront (2025 registry) that show one | 99.8% |
| Occupied storefronts that have a name on the map | up to 75% |
| Inspected restaurants named in the right building | 93% |
| Shops a city inspector found open in 2026, named in the right building | 80% |
| The same check on inspections hidden from the build | 60% |
| Shops an inspector found closed that still show | 16% |

The hidden check is the fair one for shops no inspector has visited. It is also strict: many inspections carry a company name that is not on the sign, and those count as misses. Shops open and close every week, so no list like this is ever fully right.

**Built by hand.** The landmarks. Main dimensions follow the survey or published figures. Statues and small ornament are simplified.

**Generated.** Every other facade. Material, window size, floor height and style come from the building's recorded age, use, class and floor count. The result is typical of that kind of building. It is not a copy of that building's front.

**Redrawn from permits.** 105 towers. The city's height file still had the old low buildings on those sites, so they are plain shapes with the height, floors and floor area from their Department of Buildings filings.

**Made up.** People, traffic, which cars are parked, boats, plants on the High Line, the ads in Times Square, which trains are in the yard, and what you see through the windows.

New Jersey, Brooklyn, Queens and the Bronx are aerial photos with simple blocks on them, there to fill the horizon.

## How it works

```text
index.html       page, styles, controls, About panel
app.js           camera, movement, streaming, search, streets, traffic, day and night
worker.js        turns packed footprints into meshes, off the main thread
facade.js        the wall shader: windows, rooms, brick, stone, glass, metal
materials.js     storefronts, signs, water, ground, sky
details.js       stoops, fire escapes, lobby doors, canopies
rooftops.js      what stands on flat roofs: water tanks, bulkheads, chimneys, cooling towers
config.js        two switches: a contact email, and StreetEasy's asking rents on or off
landmarks.js     per-building overrides, keyed by the city's building number (BIN)
towers.js        the same for well-known office and apartment towers: facades only, drawn by hand
monuments.js     hand-built landmark geometry
kit.js           modeling helpers for monuments.js
times.js         Times Square screens, ads and tickers
west.js          the High Line and the rail yard
street.js        trees, parked cars, tree pits and sidewalk sheds near you
window.js        the view from a window and its hours of sun
report.js        the one-page window sheet
address.js       finds a building from an address as people type it
links.html       turns a list of listings into links to their views
layers.js        map layers, owner portfolios, shortlist, share links
tour.js          the guided tour
weather.js       rain, snow, fog and seasons
around.js        New Jersey and the other boroughs
boats.js         ferries, tugs and sails
post.js          ambient shade, reflections, bloom, color
product.html     what it is for, in one page
records.js       the building card: rent, owner, prices, upkeep
cars.js          vehicles
people.js        pedestrians and how they move
movers.js        shadows and loading shared by cars.js and people.js
lib/             three.js, earcut, fonts
data/            everything the page loads (about 98 MB, fetched as you move)
tools/           the scripts that make data/
```

A few choices that matter:

- **Streaming.** The island is cut into 512 m tiles. Far tiles are simplified blocks. Near tiles get full walls, storefronts and street furniture, built in web workers so the view does not freeze.
- **Windows are not geometry.** The wall shader traces each window as a small box with a room behind it. That is how 45,600 buildings can have depth without billions of triangles.
- **People and cars are instanced.** Walk cycles are stored in a texture and played on the GPU.
- **Logos share one sheet.** All of them sit in a single image, so a block full of shops costs one texture.

## Rebuild the data

You only need this to refresh the city. It wants about 6 GB of disk and 12 GB of memory.

```bash
cd tools
```

```bash
./refresh.sh /path/to/an/empty/work/folder
```

The building records age fastest, and refreshing them does not touch the 3D data. Run `python3 facts.py get`, then `python3 facts.py`, with `MANHATTAN_WORK` set to a work folder. It takes about 1.5 GB.

[`tools/README.md`](tools/README.md) covers each step, and how to change the ads, facades, landmarks, logos, people and vehicles.

## Limits

- It wants a real graphics card. It has not been measured across a range of machines yet, so expect to find the slow spots yourself.
- A dense view draws around four million triangles. If it stutters, turn **Traffic** off or fly higher.
- You cannot go inside buildings.
- Cars do not stop at traffic lights. Very New York, but not on purpose.
- Some big chains (Chipotle and CAVA among them) have no freely licensed logo artwork, so they keep a plain lettered sign.

## Sources and licenses

| What | Source | Terms |
| --- | --- | --- |
| Footprints, heights, tax lots, trees, sidewalks, restaurants, landmarks, terrain, aerial photos | [NYC Open Data](https://opendata.cityofnewyork.us) and City of New York agencies | NYC Open Data terms |
| Owners, zoning, valuations, sales, deeds, violations, complaints, permits, energy | [NYC Open Data](https://opendata.cityofnewyork.us): PLUTO, Finance, ACRIS, HPD, DOB, 311, Local Law 84 | NYC Open Data terms |
| Average rent collected, stabilized building list | [NYC Rent Guidelines Board](https://rentguidelinesboard.cityofnewyork.us) and state DHCR | Public reports |
| Asking rents by neighborhood | [StreetEasy](https://streeteasy.com/blog/data-dashboard/) | Credit required. Ask them before commercial use |
| Roof shapes | [NYC 3-D Building Model](https://data.cityofnewyork.us/d/tnru-abg2) | NYC Open Data terms |
| Streets, bridges, building parts, shops, High Line, rail tracks | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) | ODbL |
| Food store, liquor, salon, tobacco, lottery and cannabis licenses | [State of New York](https://data.ny.gov) | Open NY terms |
| Business licenses, inspections, storefront registry | [NYC Open Data](https://opendata.cityofnewyork.us): DCWP, Finance | NYC Open Data terms |
| Bank branches | [FDIC BankFind](https://banks.data.fdic.gov) | Public domain |
| Places | [Overture Maps Foundation](https://overturemaps.org) | CDLA Permissive 2.0 and source terms |
| Parking signs, sidewalk shed permits, new building filings | [NYC Open Data](https://opendata.cityofnewyork.us): DOT, DOB | NYC Open Data terms |
| Photos and shoreline across the rivers | [USGS National Map](https://www.usgs.gov/programs/national-geospatial-program/national-map), US Census TIGER | Public domain |
| Live weather | [National Weather Service](https://www.weather.gov) | Public domain |
| Subway entrances | MTA | MTA open data terms |
| Tree canopy heights | Meta and World Resources Institute | CC BY 4.0 |
| Brick, stone, concrete, asphalt and grass textures | [Poly Haven](https://polyhaven.com) | CC0 |
| People | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | [MIT](data/people/LICENSE.txt) |
| Vehicles | [Open Robotics](https://app.gazebosim.org/openrobotics/fuel/models) | CC0 |
| Photos in the Times Square ads | [Lorem Picsum](https://picsum.photos) and Unsplash photographers | Unsplash license |
| Shop logos | [Wikimedia Commons](https://commons.wikimedia.org) and [Simple Icons](https://simpleicons.org) | [Listed one by one](tools/logos/CREDITS.md) |
| 3D engine | [three.js](https://threejs.org) | [MIT](lib/LICENSE) |
| Fonts | Anton, Archivo Black, Playfair Display | [OFL](lib/fonts/OFL.txt) |

If you reuse the map data, keep the OpenStreetMap credit. The ODbL requires it.

Logos and store names are trademarks of their owners. They appear only on the real locations they belong to. None of these companies is involved in, or endorses, this project.

The code in this repository has no license yet, so normal copyright applies.

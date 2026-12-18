# Vanadzor '93

A 3D open-world game in the browser (three.js, no build step): Vanadzor, formerly Kirovakan, in the winter of 1993.
Open `index.html` through any static web server.

## What is in it

- **The city**: panel blocks, Hayk Square with its empty pedestal, the Palace of Culture, hotel Gugark, the market, the Holy Mother of God church,
  the Russian church beside the station, the hospital, the chemical factory, the military town, the park with its pond and Ferris wheel,
  the domiks (huts left from the 1988 earthquake) and an unfinished block with its crane.
- **Paravakar** (by bus): the border village in Tavush 1:1 from the map, with its 339 building outlines, 58 roads and tracks and real ground heights, plus a border post, the old woman's stone and a cross on the hill.
- **Noyemberyan** (by bus from the second stop): the town 1:1 from the map, with all its streets, 600 building outlines and real ground heights.
- **33 tasks** in five chapters, 8 cassettes to find, a day and night cycle, power on two hours twice a day, winter and autumn.

## Languages

Armenian (default) and English. Switch on the title or pause screen, or with **G**. Nothing is kept in the browser between visits: the game opens in Armenian, from the start, each time.
All Armenian text is in `js/i18n.js`, next to the English it translates.

## Where the place names come from

Street names, landmarks and what stands next to what were taken from OpenStreetMap (© OpenStreetMap contributors, ODbL):
Tigran Mets Avenue, Khorenatsi, Aghayan, Shirakatsi and Tumanyan streets, the Russian church and the bus stop by the railway station,
the Dimats and Bazum districts. The layout of the city itself is compressed and stylised: it is not a survey.

## Noyemberyan data

`js/noy-data.js` holds building outlines, roads and woods from OpenStreetMap (© OpenStreetMap contributors, ODbL) and ground heights from the Copernicus DEM (via Open-Meteo).
Positions and sizes are true to scale. It is today's map: some buildings may be newer than 1993. Wall colours, most storey counts, fences and garden trees are invented.

## Paravakar data

`js/par-data.js` is made by `python tools/build-paravakar.py` from two files in the project folder: `paravaqar.geojson` (OpenStreetMap: buildings, roads, woods; © OpenStreetMap contributors, ODbL)
and `output_hh.tif` (ground heights, 133 × 134 samples). Outlines, roads and heights are true to scale; the land beyond the mapped rectangle is invented.
The map names no buildings there, so the school, the village council, the shop and the farm are simply the largest outlines, and aunt Anahit's house, the border post, the stone, the flock and the cross are placed for the tasks.
Storey counts, wall colours and fences are invented.

`js/par-land.js` is made by `python tools/build-par-land.py <aerial.jpg> <osm.json>` (the two downloads are described at the top of the tool).
From an aerial picture of the same rectangle it keeps two numbers for every 6 m square: how bright the ground is and how much of it is under trees.
The game paints the ground from that (plots, dry grass, bare slopes) and plants trees where the picture has them.
The reservoir outline, the dam, the river, the cemeteries, the power line and the spring are from OpenStreetMap. Tree kinds, grass, rocks and the snow cover are invented.

## Phones and tablets

The game is always horizontal: on Android it goes full screen and locks to landscape, on iPhone the page turns itself while the phone is upright.
The left thumb walks (push past the edge of the stick to run), the right thumb looks, two fingers zoom. In the car there are a steering wheel (left thumb), Forward, Reverse, Horn and Radio buttons.
Cars to borrow stand in every town: look for the yellow car signs on the map. "Go by bus" on the map takes you to another town from anywhere, with the car if you sit in it.
Tap the round map or the task to open it. Graphics, season, sound, view and time are in the menu. "Add to Home Screen" (`manifest.json`) opens it without browser bars.

## Files

- `js/screen.js` landscape layout and touch coordinates

- `js/noyemberyan.js` builds Noyemberyan from that data
- `js/par-data.js`, `js/par-land.js`, `js/paravakar.js` Paravakar: the data and the code that builds the village from it

- `js/util.js` terrain, noise, procedural textures
- `js/world.js` the base world; `js/extras.js` landmarks and 1993 details added on top of it
- `js/game.js` player, car, tasks, HUD; `js/fx.js` rendering; `js/models.js`, `js/nature.js`, `js/buildings.js`, `js/playground.js` models

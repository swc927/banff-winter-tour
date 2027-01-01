# Project handover

Continue Banff Winter version 2.4.0 on `main` in [swc927/banff-winter-tour](https://github.com/swc927/banff-winter-tour).

[Version 2.4.0](https://github.com/swc927/banff-winter-tour/releases/tag/v2.4.0) distributes four standalone files through GitHub Releases. Attach `dist/Banff-Farmland.html`, `dist/Banff-Homestead.html` and `dist/Banff-Fields.html` as built and `dist/Banff.html` as `Banff-Winter.html`. All four play offline.

## Online player

[Play Banff Winter](https://siuwengchun.com/#play/banff) opens the existing Banff Winter card on siuwengchun.com. The embedded player and **Open separately** use the same [standalone HTML](https://siuwengchun.com/wp-content/mu-plugins/swc-directory/Banff-Farmland.html). On 1 January 2027 the served file matched the 2.4.0 Farmland release from `1a21866` byte for byte. Both valleys are included.

For a future authorised update, compare the public release asset with the served HTML before replacing anything. Update the existing `Banff-Farmland.html` only when the release differs. Keep the prior verified asset for rollback and record the new checksum in the homepage release manifest. Retain the same card and URL. Publishing a GitHub release alone does not change the hosted file.

From the matching project root after building, compare the decoded response before doing a browser check.

```sh
curl --fail --silent --show-error --compressed https://siuwengchun.com/wp-content/mu-plugins/swc-directory/Banff-Farmland.html | cmp - dist/Banff-Farmland.html
```

Open the homepage in a fresh browser, search for Banff, enter the game, and use **Map → Go to railway → Frost Orchard**. Close and reopen the player. Check the direct link and repeat the trip on a narrow screen.

## Winter trees

* `src/conifers.js` builds eight evergreen forms with tapered trunks, snapped stubs, drooping forks and irregular pillows of snow. `tools/sprays.js` samples the three [woodland maps](PHOTO_CREDITS.md) to make branch sprays, bark and uncovered tips. `tools/spruce.mjs` renders the eight distance views into the shared atlas. For a tree-only rebuild run `node tools/spruce.mjs`, `node tools/shade.mjs` and `npm run build` in that order.
* `src/forest.js` blends each mesh into its silhouette over 24–32 m at the lake and 26–34 m along the railway. They share the root, wind phase and camera centre even in a reflection. Keep the fade radius in a uniform for the shared material. A literal inside the shader callback let the first valley set both distances. `node tools/check-order.mjs` guards against that regression.
* `src/borders.js` and `src/crowns.js` add fine limbs, markings and moving leaves to field windbreaks using one generated sheet of 16 silhouettes. `src/hedges.js` builds the yard shrubs. `src/orchard-wood.js` routes four shapes of apple tree to the original fruit locations. The orchard, saved picks and crate still use the same slot numbers.

## Harvest by hand

* `src/range.js` asks the current section, greenhouse or orchard for the nearest available target. `src/reach.js` lines up the working hand or centres the body for a two-handed lift. `src/grips.js` sets height, method and timing and builds the articulated gloves and shears on demand. `src/handwork.js` blends the approach, grip, release and basket transfer. After approach the game commits once at 0.90 × tempo seconds and finishes at 2.31 × tempo seconds. A late frame still has to process contact. Moving away before that event restores the crop. The household uses the same controller through `src/smallholding.js`.
* `src/picking.js` maps stable field rows and slots to bits. Keep the coordinate hash and grid in sync with `src/harvest.js` and `src/tilth.js`. The original rows have 369,783 lake plants and 515,979 railway plants. Gaps are real across walk, inspection and distant views. `picks` records harvested locations and `infill` is a snapshot of the holes replanted together. Subtract just that snapshot at maturity. A newly picked hole stays empty. Opening a different crop requires clearing the section.
* Version 1 imports still work. New saves also carry `bedPicks` for home beds, kitchen gardens and the orchard, plus `gathered` for individual yields beyond the original whole-bed allowance. Import limit is 768 KiB. A previously cleared plot stays empty. Game saves do not record gestures, selected views or a preview of the last item.
* `src/garden.js` keeps vines and stakes anchored while three fruit per plant are harvested individually. On the final pick in a bed, it clears the bed for sowing. Deep plants use a reaching tool. Apples are picked individually from the low branches and packing crate, with 20 available each day. Field vegetables, wheat and flowers use one rooted plant or clump as the unit, including squash vines that show multiple pumpkins.
* `src/produce.js` creates hand models on demand. `src/pick-view.js` displays the latest in the main WebGL renderer. See [photo sources and packing](PHOTO_CREDITS.md). **Photo** and **Leaves** use the embedded WebPs without running the 3D preview under the photo. The outdoor rows further away use simpler meshes. The extra field mask texture is allocated at first use.

* `src/specimens.js` identifies the photographic patches, their axes and the crop-to-foliage pairs. `tools/build.mjs` packages 24 metadata-free WebPs after the terrain and spruce payloads. `src/photo-surfaces.js` uses four shared 1152 × 768 sheets, six 384 px slots each. The scanned orchard apple needs its comparison photo only in the viewer. At most six photos decode together. A close-up reads its own tile for surface relief, local light variation and roughness. Full-resolution script captures wait for the sheets. The interactive player starts with the existing crop pigments and uploads the sheets during idle time.

## Working the land

* Open `dist/Banff-Farmland.html` for the first working aisle or enter via Fields in the household. `src/main.js` reuses the tour's visitor. `src/range.js` converts the visitor's position to the current section and resolves the nearby action. T opens a map drawn from the real plot extents. Enter selects guided walking at buildings. Use X between two beds. Tour controls return in place on Escape. For normal play see [Work a field](README.md#work-a-field).
* `src/acreage.js` supplies the 43 lake and 60 railway plots. Each plot has four sections indexed as `4 * plot.index + side + 2 * half` in its own across-row and along-row axes. Keep insertion order and orientation stable for saves. `src/homestead.js` stores two sparse ledgers per valley. Missing entries retain the original ripe crop, null means harvested soil and an object holds crop index, growth and watering. The original v1 save is accepted without either ledger. Only persist a successful action. Next day increments watered sections and resets daily visits.
* `src/cultivation.js` updates a four-column data texture with one pixel per section. `src/tilth.js` reads this for distant rows and damp soil. `src/harvest.js` uses the same crop, maturity and spacing for instanced geometry and close-ups, invalidating the local grid when plants change. Two seedling silhouettes lead to scaled intermediate plants, then full detail. The two basic textures require 1,648 bytes of pixel data together. Partial harvests use another 2 KiB per section in each active valley.
* `src/yard-ids.js` defines stable targets. `src/chores.js` handles animal groups, fruit, short gestures and filled feed baskets. `src/garden.js` rebuilds the affected planting groups for eight beds per main yard. Initial tomatoes, peppers and basil and the daily apple harvest sell directly. Field and garden harvests otherwise go into the shared inventory.
* `src/handwork.js` articulates the player for planting, picking, watering, feeding and conversations. The can follows the hand and the water starts at its spout. Walking cancels the remaining gesture. `src/walker.js` adjusts boot support to sloping ground. `src/features.js` and `src/residents.js` add facial contours, hair, coat detail and individual movements to market neighbours and children.

## Playable farms

* Start with `dist/Banff-Homestead.html` or choose My farm from either tour. `src/homestead.js` defines the 12 seeds, animal prices, neighbours, daily actions and save validation. Check `status` before applying any action through `act`. Next day advances both farms together. Each home plot has four beds and three pens. The household shares money, harvested crops, dog, relationships, children and one daily job. See [the first harvest](README.md#start-a-household) for prices and milestones.
* `src/farm-desk.js` and `src/farm-desk.css` implement the controls and local autosave under `banff.farm.v1`. A browser may assign separate storage to each file URL. Export both farms together before moving between files. Validate JSON before asking for replacement. Failed writes and a changed save in another window trigger a warning. A deliberate import or new game can replace the saved household. No saved game is part of a build.
* `src/main.js` creates a smallholding on first entry per valley. `src/smallholding.js` positions instances, cameras, walking limits and 14 interaction points. `src/market.js` builds beds, pens and market fixtures. `src/residents.js` supplies neighbours and children. Crop growth progresses from emerging seedlings to mature field meshes. Young livestock use scaled rigs. The adults gesture at fixed locations. Dates and marriage advance through dialogue and choices. The farm calendar is independent of the animated snow, light and wind.
* `tools/shots.mjs` creates the filmed household by playing a sequence of valid actions. For scripted captures pass `'home'` for the walking destination and `{section,state}` for the eye argument. Changing the supplied state updates the shot without writing to browser storage.

## Field tour

* Build all four offline files with `npm ci` and `npm run build`. `dist/Banff-Fields.html` opens on the new 104-second field flight. `dist/Banff.html` opens over the lake. To see the second farm landscape, choose Train then Fields. The launch setting only changes the first view.
* `src/acreage.js` defines graded blocks, planting directions, lane widths, equipment locations and 12 walking routes in each valley. The one-metre planting grid in `src/tilth.js` passes plot identity and row coordinates to the terrain shader. `src/elevation.js` interpolates the actual mesh triangles so feet and plant roots follow the same slopes. `src/scatter.js` relocates displaced conifers into dry outer stands.
* `src/harvest.js` draws rows in the terrain shader at distance. Within about 61 m it uses instanced plants from `src/mid-plants.js`, switching to detailed leaves and flowers from `src/field-plants.js` within about 12 m on foot. A fixed seed preserves spacing and variation as the camera moves. `src/machinery.js` adds three tractors, three sheds and two windmills per valley. `src/borders.js` adds 871 trees and 748 berry bushes across the two valleys.
* Three stable variations per crop keep their shapes when switching from walking distance to close-up. The close-up camera adds the finest geometry within 2.3 m of its target. Meshes are generated on demand and reused. `src/crops.js` supplies the garden and field leaf surfaces. Photographed veins and pores layer onto shared procedural surfaces. Leaf shape and normal direction influence highlights and transmitted light. The depth pass shares the wind deformation, with roots fixed and a weaker response inside the greenhouse. The ground shader uses the same seeded row positions for contact shading.
* Pick a crop or press K in Fields to enter a working block. Enter starts or stops the guided walk. V toggles first person. Press C to stop and look at a plant, drag to orbit and scroll to zoom. Back or Escape returns to the aisle. Press Escape from the aisle to return to the aerial view. The walk stays within graded land with simple bounds around equipment. Use Farm to switch to the buildings. Tend switches a walk into working mode at the current location. Tractors remain stationary.
* In capture mode, set the walking destination to `'air'` for a flyover. For an aisle, use `'rows'`, the crop index (0–11) in the site argument and optionally `'side'` in the eye argument. For a plant close-up use `'plant'` instead, for example `window.frameAt('rail',4,.33,true,false,1,1.3,9,0,'rows','plant')` for sunflowers. The regular viewer also accepts `?view=fields`.

## Runtime

* `src/main.js` sets up the camera, lighting, time, input and scene switching. Each landscape has a main route, a 48-second farmyard loop and two additional 32-second tours. Press 3 for the main yard, 4 or 5 for a neighbour, C to switch between wide and close, and [ or ] to change the subject. The lake edition starts over Two Jack Lake. The train view follows the leading plough and rises for a broad three-quarter view. Each 51-second rail pass resets on a new approach.
* The unit is one metre. Y points up. In local coordinates, the -Z direction has a bearing of 180° at the lake or 255° in the valley. The origins are 51.2276, -115.4967 and 51.3994, -116.1284. The reference elevations are 1,520 m and 1,524 m.
* `src/elevation.js` samples two nested elevation fields per location and constructs an adaptive grid. `src/land.js` assigns the surface textures and lighting. The shader mixes rock, snow, ice, tree shadow, low sun and aerial perspective. The central field is 2,048 m across. Its 2 m sampling is interpolation plus local modelling. The far field is 32,768 m across.
* `src/conifers.js` generates eight snow-laden conifer variants. `src/spruce.js` pairs them with their atlas. `src/scatter.js` places them and moves trees out of the four new yards to form windbreaks. `tools/shade.mjs` uses the same worker in Chrome to bake the canopy shadows as two lossless 2048 × 2048 grayscale maps. `src/forest.js` uses a spatial index to switch between detailed trees and their matching cutouts. `src/parking.js` models winter visitors' vehicles. `src/train.js` builds the track and freight consist, positioning each car from its two bogies. `src/weather.js` renders cloud layers, haze, snow and powder thrown up beside the train.
* `src/yard.js` supplies a footprint, lamp and occlusion texture to the ground shader. `src/farm.js` builds two timber houses, a gambrel barn, hay and fences at each of the two main farms. The farms are fictional. `src/life.js` animates a farmer carrying a pail and another feeding livestock. Each yard has two stable horses, a pasture horse, two cows, four sheep and a collie. The yards have different palettes, placement, lighting and coat markings, with shared animal rigs.
* `src/fields.js` defines Spruce Dairy, Pine Hollow, Cedar Ridge and Frost Orchard. `src/elevation.js` grades the four sites. `src/outbuildings.js` creates instanced goat sheds, a poultry yard, pig shelters and an orchard with hutches. `src/holdings.js` shares geometry among 26 animals in these clearings. `src/menagerie.js` gives each one an individual phase and rate for feeding, looking around and moving its feet, ears or muzzle. The two main yards contribute 20 more animals, including four animated horses in the new stalls.
* `src/lenses.js` anchors 21 close-ups to head joints and keeps part of the frame steady while small animals dip towards their feed. The camera clears the ground. `src/focus.js` uses logarithmic depth to keep eyes and muzzles sharp while softening distant scenery. The two valleys share the full-resolution target, allocated on the first farm visit. At walking distance the same pass estimates contact shadows from 16 neighbouring samples. Portrait and plant close-ups soften the background.
* `src/wind.js` provides both the common gust strength and an integrated drift for snow and clouds. Camera captures evaluate the integral at the requested time. Live wind changes blend between strengths. Treetops, loose powder, smoke and breath respond. A gesture on the speaker starts filtered Web Audio noise. It falls silent when paused or hidden. `tools/mux.mjs` makes separate stereo wind noise for the preview.
* `src/optics.js` renders a reflected camera for the ice and a second camera looking down the railway for cab glass. Both views update less often than the main view to limit the cost. The train also supplies a headlight direction and position for the snowy ground. The ice is intentionally patchy and partly covered in blown snow.
* `src/page.html` contains the accessible controls and credit dialog. `tools/build.mjs` uses esbuild to bundle Three.js and the source assets into a single HTML file. All local files are sufficient for building once npm dependencies are installed.
* The procedural look and simulated rail route are deliberate. See [reference notes](REFERENCES.md) for source evidence and terms.

## Walking through the farm

* Press K in any farm for a third-person visit. B, 6 and 7 lead to the main barn, greenhouse and farmhouse approaches. Press Enter for an automatic walk, V for first person, Escape to return. Drag or turn with the arrow keys. Use WASD or the joystick to move. Movement interrupts the automatic path.
* `src/visit.js` defines the metres, angles, door thresholds, stops and collision volumes. The camera pulls forward near solid surfaces. `src/walker.js` uses a jointed visitor with a quilted parka, winter hat, backpack and stride driven by distance travelled. The normal pace is 1.54 m/s and the brisk pace is 2.25 m/s. Step heights match the porch. Keep roof limits in `src/weather.js` and footprints in `src/land.js` aligned with the doors.
* `src/barn.js` and `src/kitchen.js` provide the static geometry inside the two largest buildings. `src/stalls.js` provides two horses in each barn. `src/garden.js` builds the greenhouse and raised beds. `src/crops.js` shares ten plant meshes between the two gardens, with 106 individual plant placements per valley. `src/hedges.js` adds winter plants across all six farms.
* `src/shine.js` captures a 256-pixel cube face in each of six directions near the farm, excluding the visitor and reflective panes. The view angle and sun change the reflections on glass. A large change in evening light refreshes the capture. Four point lights are shared between rooms. The stove flickers and the timber floor takes highlights from the lamps. The greenhouse crops, shrubs and stall animals are created during idle time or on arrival if needed.

## Movement and loading

* `src/sculpt.js` builds joint meshes. `src/farmers.js` sets the boots at fixed contact points, then solves the knees and elbows from body position, foot placement and tool grips. A loaded pail swings and settles through a turn. The second worker reaches, scoops and spreads hay. `src/portrait.js` models the face and headwear, then shades eyelids, irises, brows, stubble, cheeks and knit fabric. Eye movements, blinks, a slight jaw opening and loose hair respond to the action.
* `src/mounts.js` deforms the horse and cow legs as weight shifts. Their coats stay attached to the resting anatomy, and chewing, ear flicks, breathing and tail movements have independent timing. `src/stock.js` provides the collie’s walk, pauses and sniffing and the ewes’ feeding motion. Each fleece is a continuous surface with irregular curls. `src/pelts.js` fixes the direction of the fur in local coordinates and draws the eye reflections. Both coat palettes are registered in a fixed order to resolve overlaps at a joint consistently.
* `tools/bake.mjs` generates the train, parking area, houses, tree meshes and animal and human parts in Node. The parking model reads the same elevation pixels with pngjs. Duplicate typed arrays share offsets and the remaining bytes are gzip compressed. `src/packed.js` inflates each section once with DecompressionStream. Raw input is released on success. Joint transforms and leg deformation remain live. The tree counts and drawing resolutions are unchanged. The four neighbouring herds reuse eleven sets of geometry. One animal is prepared per idle callback after the second scene has loaded. Visiting a pen immediately finishes its herd on demand. Their animation runs within 112 metres or during a direct visit.
* The build emits the elevation tiles first. `src/dispatch.js` starts the requested survey while the browser reads the rest of the file. `src/background.js` runs `src/survey.js` in two workers on systems reporting six or more logical processors. One builds the terrain and one places the trees. Other devices use one worker and keep just one temporary elevation pair. A local path handles browsers without worker canvas support. The conifer atlas begins decoding while the browser reads the model payload. The renderer uploads textures and starts linking shaders in parallel. Only after the initial frame is drawn does the viewer start preparing the other world. A switch shares any work in progress and both worlds remain cached.
* Use `?view=rail` to start with the train. Use `?frame=1` only for scripted captures. `window.frameAt` takes scene, action time, evening strength, snow, farm toggle, wind, camera time, site index (0–2 for farms, 0–11 for crops), subject number (0 for the wide view), walking destination and eye mode. Set the eye mode to `true` for first person or choose `'crops'`, `'kitchen'` or `'stalls'` for a scripted glance at that feature. `tools/shots.mjs` lists the 42 film shots. The 3D viewer has no service worker, network requirement or remote analytics.

## Rebuild instructions

Follow the [README](README.md) for normal build, Chrome checks and preview export. Generated product files go under `dist/` and visual checks under `test-output/`. These directories, node_modules and the tile cache stay out of Git.

Only to change the terrain generation or species artwork, use these commands.

```sh
python3 -m venv ../banff-tools
../banff-tools/bin/python -m pip install -r tools/requirements.txt
../banff-tools/bin/python tools/terrain.py
../banff-tools/bin/python tools/relief.py
node tools/spruce.mjs
node tools/shade.mjs
npm run build
```

Regenerate the canopy maps alone with `node tools/shade.mjs` after changing sun direction, terrain, farm placement, the spruce atlas or tree distribution. Terrain generation downloads Terrarium tiles from the public AWS bucket. Cached tiles are used when present. Changes upstream or changes in the graphics stack can affect rebakes. Preserve the committed terrain, cutout atlas and map credits when the goal is to reproduce this version. To run Chrome visual checks, use the resulting HTML in a local directory. No access tokens or API keys are required.

The slope and shelter maps contain synthetic detail derived from the committed terrain fields. Regenerating the surface photography is unnecessary. The four committed Poly Haven colour and normal textures were converted with `cwebp -q 93` from the 1K JPEG assets credited in [REFERENCES.md](REFERENCES.md).

## Verification

* `node tools/check-trees.mjs` verifies all eight evergreen meshes (44,470 triangles combined), surface coordinates, normals, 801 lake and 818 railway windbreak trees and shrubs, 19 apple positions and the crate. Compare the sunflower aisle, Frost Orchard, the lake shore and the train route at matching camera times when changing the atlas.

* `node tools/check-picking.mjs` checks planting slots and removal at different distances, including vine contact, cancellation and regrowth. `node tools/check-reap.mjs` checks 16 crop grips, 40 raised-bed approaches, blade travel, two-hand alignment and interrupted actions. `node tools/check-photo.mjs` checks the 24 source digests and the UV tile of each mapped vertex in the field, greenhouse and hand models. `node tools/check-produce.mjs` checks packed positions, normals, UVs and triangle indices.

* Run `node tools/check-land.mjs` for 412 valid landings, stocking, harvesting, watering, growth, replanting, full save round trips, v1 migration and bad input. `node tools/check-planted.mjs` checks each quarter against the drawn plants and soil texture.
* `node tools/check-handwork.mjs` samples the boot soles 3,319 times at 80 Hz, tests upper-body actions, interruptions and character variation. `node tools/check-chores.mjs` reaches 39 interactions on foot, including 18 feeding targets, four workers, 16 beds and the orchard. It checks that reactions settle back to the animated pose.
* Run `node tools/check-range.mjs` for direct field entry, keyboard and touch movement, switching valleys, inspecting a new crop, saved games and market sales. `node tools/check-yards.mjs` checks feeding, talking, greenhouse entry and exit, tending beds and returning after reload in offline Chrome.

* `node tools/check-homestead.mjs` exercises 986 actions with save round trips. `node tools/check-game.mjs` plays through crops, jobs, livestock, the dog, gifts, marriage, two children and a teenager in offline Chrome. It checks reload, exported saves, cancelled and invalid imports and a cross-edition transfer with touch emulation.
* `node tools/check-smallholding.mjs` walks to all 14 stops in each valley and checks camera changes and return. `node tools/check-breeze.mjs` compares fixed-camera renders in calm, gusts and evening light for all 12 crops plus the greenhouse per valley. Pixel differences demonstrate a response. Inspect close-ups for shape, shadow alignment and plausible bending.
* `node tools/check-motion.mjs` sampled each yard 1,801 times at 60 Hz. It checked foot contact, muzzle heights, glove attachment, pail clearance and five complete fork lifts per worker over 30 seconds.
* `node tools/check-fields.mjs` compared 11 geometry sets with freshly generated meshes. It sampled 4,186 poses over 16 seconds, checked ground contact and head motion and reported no overlapping solid bounds or fixtures.
* `node tools/check-pack.mjs` checked all 407 prepared meshes, 45,710,280 bytes of geometry attributes and indices, and nine complete poses per main yard against direct generation. It also retried a deliberately failed unpack.
* The new canopy bake with `node tools/shade.mjs` checked all 4,194,304 red-channel values per map against the canvas source after WebGL upload. No differences were found. The prepared and runtime tree locations and spatial indices matched. The counts remain 132,151 at the lake and 139,173 along the railway.
* `npm test` exercises both routes, all six farms and 21 portraits, wraparound, free flight, lighting, snow, wind, sound toggling in a muted browser, hiding and restoring controls, reset, pause, help and resizing. It checks for JavaScript errors, HTTP requests, covered buttons and off-screen controls in Chrome at 1440 × 810, 390 × 844, 320 × 640 and 844 × 390.
* `node tools/check-visit.mjs` exercised 7,664 simulated frames at 60 Hz. Each route stopped, resumed, crossed an entrance, moved sideways inside, walked back to the start and removed the visitor. `node tools/check-walk.mjs` drove Chrome through all six entrances and exits via keyboard and checked both camera modes. Touch checks included 320 × 640, 390 × 844 and 844 × 390 layouts and automatic greenhouse entry in the 390-pixel layout.
* `node tools/check-garden.mjs` verified 16 sloping roof panes and 106 plant placements per valley. The two gardens share ten geometries.
* `node tools/check-acreage.mjs` verifies all 103 plots, 8,052 rows, 600,565 m² of planting and 58,137 terrain triangles under the graded land. It checks the rendered planting grid, forest clearance, water, track separation and row slopes. The measured area excludes the four-metre aisles.
* `node tools/check-rows.mjs` opens the Lake and Fields editions and checks the crop menu, both perspectives, guided walking, stopping and flying again. It checks camera location in every crop on both routes and exercises three touch viewport sizes.
* `node tools/check-plants.mjs` checks 84 meshes for valid dimensions, normals, indices and stable silhouettes. `node tools/check-specimen.mjs` samples close-ups in both valleys, orbit, zoom, returning to the walk and touch controls in portrait and landscape. A separate inspection covered front and side views of all 12 crops in both valleys.
* `node tools/check-film.mjs` verified 168 seconds at 1280 × 720 and 24 fps, 4,032 distinct H.264 frames and stereo AAC. FFmpeg measured −35.8 dB mean and −19.4 dB peak. `node tools/check-order.mjs` found identical pixels three seconds into each of the 42 shots across lake-first and train-first launches.

To refresh the loading pictures using captures from a new film export, run the following commands with the WebP tools installed.

```sh
cwebp -quiet -q 85 test-output/final-lake0.jpg -o art/lake-poster.webp
cwebp -quiet -q 85 test-output/final-rail0.jpg -o art/rail-poster.webp
npm run build
npm test
```

### Timing comparison

The 2.4 build shares one evergreen atlas across the two valleys and packs conifer normals as signed 16-bit components. Each standalone file is 37.63 MiB, down from 37.74 MiB in 2.3. The three woodland source maps are only needed to rebuild the atlas.

Run `node tools/compare.mjs dist/Banff-Fields.html path/to/previous-fields.html 5` and repeat with `dist/Banff.html` and the previous lake edition. This local test alternates order, uses fresh Chrome contexts on the same Mac at 1280 × 720 with reduced motion, and measures navigation or click to the full scene's `data-ready` signal. The first pair is shown separately. The normal switch follows a one-second hold and a screenshot.

| Local time in ms | 2.3 first pair | 2.4 first pair | 2.3 median of 5 | 2.4 median of 5 |
| --- | ---: | ---: | ---: | ---: |
| Open fields | 651 | 648 | 598 | 628 |
| Fields to train | 164 | 104 | 88 | 91 |
| Open lake | 622 | 642 | 610 | 632 |
| Lake to train | 96 | 99 | 97 | 99 |
| Return to lake | 26 | 21 | 22 | 22 |
| Return to train | 14 | 15 | 15 | 15 |

A separate train-first run reached the railway in 724 ms and switched immediately to the lake in 314 ms. A fresh lake launch took 677 ms and an immediate switch to the railway took 325 ms. Entering the farm took 100 and 124 ms in those runs. First portrait took 34 and 20 ms to the second animation frame.

For the on-foot edition the first visit took 822 ms and the median of five visits was 780 ms. Homestead took 884 and 852 ms respectively. These measure two animation frames after controls appeared. On four-second walks after a 1.4-second settling interval, 95th percentile frame intervals were 16.8 ms at the lake and 16.8 ms by the railway. This comparison excludes downloading the files. Small differences on one computer do not establish a speedup on other devices.

## Limits and next actions

The trees are procedural approximations of mixed alpine stands. Distant trees use a single rendered angle per form and the field crowns use layered cutouts. The foreground river, railway, farms and mixed harvest season are invented. The distant planting pattern is a shader effect and individual plants become visible as you approach. Faces, winter clothes, hair and coats are procedurally modelled and still look stylised at close range. The new herds feed and shift in place. The farmers follow the same two routines at both main yards. The train approach resets after each pass. Ice and glass use intermittently refreshed reflection targets. Free flight can pass through objects. On foot, approximate collision volumes keep the visitor in the graded areas and out of furniture. Walkable interiors cover the main aisles and kitchen passage. The small cottage, neighbouring farm buildings and upper storeys are exterior scenery. Doors stay open. Planting and watering cover a section or bed. Harvesting is per plant, clump or fruit. Dense leaves can obscure the gloves. Yard feeding is per group. The distant map jumps between sites, while the local walking controls stay within the graded blocks and farm boundaries. Kitchen furniture is scenic. The neighbours gesture at fixed positions. The frosted panes inside the kitchen diffuse the light. Cached reflections omit the visitor. The price of quicker switching is holding both worlds in memory. Test peak memory and frame pacing on physical phones before making claims about phone performance. The downloadable editions also run offline.

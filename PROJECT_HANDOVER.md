# Project handover

Continue Banff Winter version 1.6.0 on `main` in [swc927/banff-winter-tour](https://github.com/swc927/banff-winter-tour).

[Version 1.6.0](https://github.com/swc927/banff-winter-tour/releases/tag/v1.6.0) distributes the two offline HTML files through GitHub Releases. Attach `dist/Banff-Fields.html` as built and `dist/Banff.html` as `Banff-Winter.html`. No hosted site is required.

## Field tour

* Build both offline files with `npm ci` and `npm run build`. `dist/Banff-Fields.html` opens on the new 104-second field flight. `dist/Banff.html` opens over the lake. To see the second farm landscape, choose Train then Fields. The launch setting only changes the first view.
* `src/acreage.js` defines graded blocks, planting directions, lane widths, equipment locations and 12 walking routes in each valley. The one-metre planting grid in `src/tilth.js` passes plot identity and row coordinates to the terrain shader. `src/elevation.js` interpolates the actual mesh triangles so feet and plant roots follow the same slopes. `src/scatter.js` relocates displaced conifers into dry outer stands.
* `src/harvest.js` draws rows in the terrain shader at distance. Within about 61 m it uses instanced plants from `src/mid-plants.js`, switching to detailed leaves and flowers from `src/field-plants.js` within about 12 m on foot. A fixed seed preserves spacing and variation as the camera moves. `src/machinery.js` adds three tractors, three sheds and two windmills per valley. `src/borders.js` adds 871 trees and 748 berry bushes across the two valleys.
* Three stable variations per crop keep their shapes when switching from walking distance to close-up. The close-up camera adds the finest geometry within 2.3 m of its target. Meshes are generated on demand and reused. `src/crops.js` supplies the garden and field leaf surfaces. Vein detail, translucency and wind vary across the blades. The ground shader uses the same seeded row positions for contact shading.
* Pick a crop or press K in Fields to enter a working block. Enter starts or stops the guided walk. V toggles first person. Press C to stop and look at a plant, drag to orbit and scroll to zoom. Back or Escape returns to the aisle. Press Escape from the aisle to return to the aerial view. The walk stays within graded land with simple bounds around equipment. Use Farm to switch to the buildings. Different growth stages, harvest mechanics and vehicle controls are outside the current model.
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
* `tools/bake.mjs` generates the train, parking area, houses, tree meshes and animal and human parts in Node. The parking model reads the same elevation pixels with pngjs. Duplicate typed arrays share offsets and the remaining bytes are gzip compressed. `src/packed.js` inflates each section once with DecompressionStream. Raw input is released on success. Joint transforms and leg deformation remain live. Each standalone file is 33.25 MiB, compared with 33.24 MiB in 1.5.0. The tree counts and drawing resolutions are unchanged. The four neighbouring herds reuse eleven sets of geometry. One animal is prepared per idle callback after the second scene has loaded. Visiting a pen immediately finishes its herd on demand. Their animation runs within 112 metres or during a direct visit.
* The build emits the elevation tiles first. `src/dispatch.js` starts the requested survey while the browser reads the rest of the file. `src/background.js` runs `src/survey.js` in two workers on systems reporting six or more logical processors. One builds the terrain and one places the trees. Other devices use one worker and keep just one temporary elevation pair. A local path handles browsers without worker canvas support. The conifer atlas begins decoding while the browser reads the model payload. The renderer uploads textures and starts linking shaders in parallel. Only after the initial frame is drawn does the viewer start preparing the other world. A switch shares any work in progress and both worlds remain cached.
* Use `?view=rail` to start with the train. Use `?frame=1` only for scripted captures. `window.frameAt` takes scene, action time, evening strength, snow, farm toggle, wind, camera time, site index (0–2 for farms, 0–11 for crops), subject number (0 for the wide view), walking destination and eye mode. Set the eye mode to `true` for first person or choose `'crops'`, `'kitchen'` or `'stalls'` for a scripted glance at that feature. `tools/shots.mjs` lists the 36 film shots. The 3D viewer has no service worker, network requirement or remote analytics.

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

* `node tools/check-motion.mjs` sampled each yard 1,801 times at 60 Hz. It checked foot contact, muzzle heights, glove attachment, pail clearance and five complete fork lifts per worker over 30 seconds.
* `node tools/check-fields.mjs` compared 11 geometry sets with freshly generated meshes. It sampled 4,186 poses over 16 seconds, checked ground contact and head motion and reported no overlapping solid bounds or fixtures.
* `node tools/check-pack.mjs` checked all 407 prepared meshes, 45,710,280 bytes of geometry attributes and indices, and nine complete poses per main yard against direct generation. It also retried a deliberately failed unpack.
* The new canopy bake with `node tools/shade.mjs` checked all 4,194,304 red-channel values per map against the canvas source after WebGL upload. No differences were found. The prepared and runtime tree locations and spatial indices matched. The counts remain 132,151 at the lake and 139,173 along the railway.
* `npm test` exercises both routes, all six farms and 21 portraits, wraparound, free flight, lighting, snow, wind, sound toggling in a muted browser, hiding and restoring controls, reset, pause, help and resizing. It checks for JavaScript errors, HTTP requests, covered buttons and off-screen controls in Chrome at 1440 × 810, 390 × 844, 320 × 640 and 844 × 390.
* `node tools/check-visit.mjs` exercised 7,664 simulated frames at 60 Hz. Each route stopped, resumed, crossed an entrance, moved sideways inside, walked back to the start and removed the visitor. `node tools/check-walk.mjs` drove Chrome through all six entrances and exits via keyboard and checked both camera modes. Touch checks included 320 × 640, 390 × 844 and 844 × 390 layouts and automatic greenhouse entry in the 390-pixel layout.
* `node tools/check-garden.mjs` verified 16 sloping roof panes and 106 plant placements per valley. The two gardens share ten geometries.
* `node tools/check-acreage.mjs` verifies all 103 plots, 8,052 rows, 600,565 m² of planting and 58,137 terrain triangles under the graded land. It checks the rendered planting grid, forest clearance, water, track separation and row slopes. The measured area excludes the four-metre aisles.
* `node tools/check-rows.mjs` opens both offline editions and checks the crop menu, both perspectives, guided walking, stopping and flying again. It checks camera location in every crop on both routes and exercises three touch viewport sizes.
* `node tools/check-plants.mjs` checks 84 meshes for valid dimensions, normals, indices and stable silhouettes. `node tools/check-specimen.mjs` exercises all 12 crops in both valleys, orbit, zoom, returning to the walk, and touch controls in portrait and landscape.
* `node tools/check-film.mjs` verified 144 seconds at 1280 × 720 and 24 fps, 3,456 distinct H.264 frames and stereo AAC. FFmpeg measured −35.8 dB mean and −19.4 dB peak. Review included samples every second. `node tools/check-order.mjs` found identical pixels three seconds into each of the 36 shots across lake-first and train-first launches.

To refresh the loading pictures using captures from a new film export, run the following commands with the WebP tools installed.

```sh
cwebp -quiet -q 85 test-output/final-lake0.jpg -o art/lake-poster.webp
cwebp -quiet -q 85 test-output/final-rail0.jpg -o art/rail-poster.webp
npm run build
npm test
```

### Timing comparison

Run `node tools/compare.mjs dist/Banff-Fields.html path/to/previous-fields.html 5`. The table shows five paired runs in alternating order, using fresh contexts in one native Chrome process on Apple silicon at 1280 × 720 with reduced motion. The first column of script output is labelled Lake even when the file opens in Fields. The clock starts at navigation or a button click and stops after the full scene draws and an animation frame passes. The script waits one second and captures the opening view before switching.

| Median time in milliseconds | 1.5.0 | 1.6.0 |
| --- | ---: | ---: |
| Initial fields | 574 | 577 |
| First switch to train | 78 | 80 |
| Return to lake | 18 | 19 |
| Return to train | 15 | 15 |

The 3 ms difference in starting time was smaller than the run-to-run variation. The first pair took 1,019 ms and 967 ms. Measurements preceded two small fixes to carrot shading and zoom restoration during close-ups. Touch checks used browser emulation. These numbers cover one desktop.

## Limits and next actions

The foreground river, railway, farms and mixed harvest season are invented. The distant planting pattern is a shader effect and individual plants become visible as you approach. Faces, winter clothes, hair and coats are procedurally modelled and still look stylised at close range. The new herds feed and shift in place. The farmers follow the same two routines at both main yards. The train approach resets after each pass. Ice and glass use intermittently refreshed reflection targets. Free flight can pass through objects. On foot, approximate collision volumes keep the visitor in the graded areas and out of furniture. Walkable interiors cover the main aisles and kitchen passage. The small cottage, neighbouring farm buildings and upper storeys are exterior scenery. Doors stay open. Furniture and crops are decorative. The frosted panes inside the kitchen diffuse the light. Cached reflections omit the visitor. The price of quicker switching is holding both worlds in memory. Test peak memory and frame pacing on physical phones before making claims about phone performance. The viewer runs offline and requires no deployment.

# Tree and crop photographs and surface maps

## Woodland materials

The three 1024 px maps in `art/woodland/` come from Poly Haven under [CC0](https://polyhaven.com/license). The branch structure, distant silhouettes and snow are generated for the game.

| Source | Creator | Use |
| --- | --- | --- |
| [Pine Bark](https://polyhaven.com/a/pine_bark) | Dimitrios Savva | `pine_bark_diff.webp` supplies the trunk surface and some of the bark texture on orchard wood. |
| [Pine Tree 01](https://polyhaven.com/a/pine_tree_01) | Photography by Rob Tuytel, modelling by Rico Cilliers | `pine_tree_01_twig_diff.webp` and `pine_tree_01_twig_alpha.webp` provide the colour and outline of needle sprays. |

For each of these three files the source was the matching `_1k.jpg`, converted with `cwebp -quiet -metadata none -q 94 NAME_1k.jpg -o art/woodland/NAME.webp`. The [atlas builder](tools/sprays.js) samples these locally. The standalone game loads the finished atlas from its own file. Leaves and twigs in the field hedges use generated shapes.

## Field, garden and orchard photographs

The game includes 24 photographs from Wikimedia Commons. Each is available under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The links identify the originals and their creators. Dates come from Commons. Sources checked on 30 December 2026.

The [crop materials](src/photo-surfaces.js) sample the photographs for surface detail on modelled plants. Leaves, stems, fruit and roots retain their own 3D shapes. Distant rows use simpler geometry. **View pick** pairs harvested produce with a photo for comparison. The apple photograph is used only for comparison. The carrot, pumpkin and apple held by the farmer use the separate scan textures credited below.

| File in `art/crops/` | Subject | Original photograph and creator | Photo date |
| --- | --- | --- | --- |
| `kale.webp` | Curly kale foliage | [Kale-Bundle.jpg](https://commons.wikimedia.org/wiki/File:Kale-Bundle.jpg) by Evan-Amos | 2011-09-28 |
| `savoy.webp` | Savoy cabbage wrappers | [Savoy cabbage - London, UK.jpg](https://commons.wikimedia.org/wiki/File:Savoy_cabbage_-_London,_UK.jpg) by Daderot | 2024-05-23 |
| `red.webp` | Red cabbage leaves | [Red Cabbage.jpg](https://commons.wikimedia.org/wiki/File:Red_Cabbage.jpg) by SeanTwice | 2025-04-26 |
| `lettuce.webp` | Lettuce ribs and leaves | [Lettuce in a stack.jpg](https://commons.wikimedia.org/wiki/File:Lettuce_in_a_stack.jpg) by Jeffery Martin | 2013-12-19 |
| `leek.webp` | Leek sheaths and blades | [Leeks on shelf.jpg](https://commons.wikimedia.org/wiki/File:Leeks_on_shelf.jpg) by Jeffery Martin | 2013-12-19 |
| `beetleaf.webp` | Beet greens and stems | [Beets-Bundle.jpg](https://commons.wikimedia.org/wiki/File:Beets-Bundle.jpg) by Evan-Amos | 2011-07-27 |
| `beet.webp` | Beetroot skin | [Beetroot fruit.jpg](https://commons.wikimedia.org/wiki/File:Beetroot_fruit.jpg) by Judethedeus | 2025-03-25 |
| `chard.webp` | Swiss chard, red-stemmed form | [Red chard - Public Domain.jpg](https://commons.wikimedia.org/wiki/File:Red_chard_-_Public_Domain.jpg) by Lisafern | 2014-07-04 |
| `carrottop.webp` | Carrot foliage | [Carrots variety.jpg](https://commons.wikimedia.org/wiki/File:Carrots_variety.jpg) by St Lucky R | 2025-09-05 |
| `carrot.webp` | Carrot roots | [Fruit carrots.jpg](https://commons.wikimedia.org/wiki/File:Fruit_carrots.jpg) by Fumikas Sagisavas | 2024-07-13 |
| `vine.webp` | Pumpkin foliage | [Pumpkin plant view.jpg](https://commons.wikimedia.org/wiki/File:Pumpkin_plant_view.jpg) by Iswaryadhamodharan2001 | 2023-11-21 |
| `squash.webp` | Orange pumpkins | [Orange pumpkins.jpg](https://commons.wikimedia.org/wiki/File:Orange_pumpkins.jpg) by Igor Sivolob | 2021-11-01 |
| `sunleaf.webp` | Sunflower leaves | [Sunflowers public domain helianthus annuus IMG 6937.jpg](https://commons.wikimedia.org/wiki/File:Sunflowers_public_domain_helianthus_annuus_IMG_6937.jpg) by S.G.S. | 2017-08-02 |
| `sunflower.webp` | Sunflower disc and petals | [Sunflower head close-up in the Jardin botanique Roger-Van den Hende.jpg](https://commons.wikimedia.org/wiki/File:Sunflower_head_close-up_in_the_Jardin_botanique_Roger-Van_den_Hende.jpg) by Wilfredo Rodríguez (Wilfredor) | 2022-08-13 |
| `grain.webp` | Wheat ears | [Wheat stalks.jpg](https://commons.wikimedia.org/wiki/File:Wheat_stalks.jpg) by Quer | Before 25 June 2011 |
| `lavender.webp` | Lavender florets | [Lavender Flower Closeup.jpg](https://commons.wikimedia.org/wiki/File:Lavender_Flower_Closeup.jpg) by Tyler C. | 2021-08-15 |
| `basil.webp` | Sweet basil leaves | [Sweet basil leaves.jpg](https://commons.wikimedia.org/wiki/File:Sweet_basil_leaves.jpg) by TheTechnician27 | 2023-08-17 |
| `tomleaf.webp` | Tomato leaves | [Feuille de tomate.jpg](https://commons.wikimedia.org/wiki/File:Feuille_de_tomate.jpg) by Mainty kely | 2024-12-16 |
| `tomato.webp` | Red tomatoes | [Ripe Red Tomatoes.jpg](https://commons.wikimedia.org/wiki/File:Ripe_Red_Tomatoes.jpg) by Glenda Green | 2012-08-11 |
| `plum.webp` | Plum tomato | [Tomate pera 2017 L.jpg](https://commons.wikimedia.org/wiki/File:Tomate_pera_2017_L.jpg) by Fructibus | 2017-11-11 |
| `capleaf.webp` | Pepper leaves | [Sibirischer Hauspaprika mit noch grünen Chilis.jpg](https://commons.wikimedia.org/wiki/File:Sibirischer_Hauspaprika_mit_noch_gr%C3%BCnen_Chilis.jpg) by Singlespeedfahrer | 2021-06-29 |
| `pepper.webp` | Red bell pepper | [Red-Pepper.jpg](https://commons.wikimedia.org/wiki/File:Red-Pepper.jpg) by Evan-Amos | 2011-09-28 |
| `gold.webp` | Yellow bell pepper | [Yellow bell pepper 2017 A1.jpg](https://commons.wikimedia.org/wiki/File:Yellow_bell_pepper_2017_A1.jpg) by Fructibus | 2017-10-02 |
| `apple.webp` | Red Delicious apple, comparison only | [Red Delicious Apples Raju C Reddy - 53082238608.jpg](https://commons.wikimedia.org/wiki/File:Red_Delicious_Apples_Raju_C_Reddy_-_53082238608.jpg) by rajucreddy | 2023-07-25 |

### Converting the photographs

For `vine`, `sunleaf`, `tomleaf` and `capleaf`, start with the 960 px versions on Commons. For the other files use the original photograph. The build assets use WebP quality 85 with metadata removed. The longer edge is capped at 1,152 px for `basil`, `beetleaf`, `grain`, `carrot`, `squash`, `chard` and `savoy`, or 920 px for the rest. Preserve the aspect ratio. For example, convert the landscape kale photograph with `cwebp -quiet -metadata none -resize 920 0 -q 85 Kale-Bundle.jpg -o art/crops/kale.webp`.

## Produce in the hand and basket

These models carry their original surface coordinates. ShareTextures applies [site terms](https://www.sharetextures.com/p/terms) to its CC0 assets. The game includes adapted, quantized geometry and resized colour maps. Visit the asset pages for the originals.

| Produce | Model and author | Runtime treatment |
| --- | --- | --- |
| Carrot | [Carrot 1](https://www.sharetextures.com/models/food/carrot-1) by M. Tolga Arslan and Ozgen Karagol Arslan, ShareTextures | 4,040 triangles. Grip at the shoulder of the root. |
| Pumpkin | [Pumpkin 2](https://www.sharetextures.com/models/food/pumpkin_2) by M. Tolga Arslan and Ozgen Karagol Arslan, ShareTextures | 5,000 triangles. A shader gives the striped scan the warmer orange colour of the field cultivar. |
| Apple | [Food Apple 01](https://polyhaven.com/a/food_apple_01) by Oliver Harries, Poly Haven | 7,012 triangles. The orchard and the hand share the same mesh. |

[ShareTextures licence](https://www.sharetextures.com/p/license) · [Poly Haven licence](https://polyhaven.com/license)

The shipped `models/*.mesh` files contain only vertex data and triangle indices. Each companion `art/pick-*.webp` is the 512-pixel version of the 1K base colour image. These files are sufficient for the offline build. The original FBX and glTF bundles are optional.

To repack, download the two FBX files and their 1K textures, plus the 1K apple glTF with its buffer. In the project root, run the following commands with the paths to your local copies. Blender 5.3 was used here.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/pack-produce.py -- 3D_carrot_1.fbx 3D_pumpkin_2.fbx food_apple_01.gltf
cwebp -quiet -resize 512 0 -q 86 carrot_1_basecolor-1K.png -o art/pick-carrot.webp
cwebp -quiet -resize 512 0 -q 86 pumpkin_2_basecolor-1K.png -o art/pick-squash.webp
cwebp -quiet -resize 512 0 -q 86 food_apple_01_diff_1k.jpg -o art/pick-apple.webp
```

Use **View pick** to inspect the most recent harvest during a field or farmyard visit. Other picked crops use the game's own models. No video frames were used as textures.

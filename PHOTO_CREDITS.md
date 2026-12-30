# Crop photographs and surface maps

The field and kitchen garden use four diffuse maps from [Poly Haven](https://polyhaven.com/license), downloaded 30 December 2026 under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Each original JPEG matched the checksum in its Poly Haven file manifest. The full maps were transcoded to WebP without metadata. Their combined size is 680,492 bytes.

| Bundled file in `art/` | Asset and authors | Source diffuse map | WebP quality |
| --- | --- | --- | --- |
| `leaf_scan.webp` | [Weed Plant 02](https://polyhaven.com/a/weed_plant_02) by Rob Tuytel (photography) and Rico Cilliers (modeling) | [2048 px JPEG](https://dl.polyhaven.org/file/ph-assets/Models/jpg/2k/weed_plant_02/weed_plant_02_diff_2k.jpg) | 86 |
| `flower_scan.webp` | [Flower Gazania](https://polyhaven.com/a/flower_gazania) by Jenelle van Heerden (photography) and James Ray Cock (modeling) | [1024 px JPEG](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/flower_gazania/flower_gazania_diff_1k.jpg) | 88 |
| `root_scan.webp` | [Sweet Potato](https://polyhaven.com/a/sweet_potato) by Jan Martens | [1024 px JPEG](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/sweet_potato/sweet_potato_diff_1k.jpg) | 87 |
| `skin_scan.webp` | [Food Lime 01](https://polyhaven.com/a/food_lime_01) by Oliver Harries | [1024 px JPEG](https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/food_lime_01/food_lime_01_diff_1k.jpg) | 89 |

## How the photographs are used

The standing crops have species-specific 3D geometry. The four shared surfaces supply veins, blemishes, petal ridges, pores and scars. For example, a carrot gets its fine skin detail from the sweet potato and retains its own shape and colouring. The plant meshes are procedural, with photographic detail on the walking and close-up versions. Middle and far rows use simplified shapes and colour.

[The material code](src/photo-surfaces.js) follows each photographed midrib in UV space. The sampled variation modifies pigment, roughness and relief. Each detailed plant shares the same maps across instances, valleys and the greenhouse. A simpler material remains visible until the maps decode.

To reproduce a conversion, save the linked source file and run `cwebp -quiet -metadata none -q 86 weed_plant_02_diff_2k.jpg -o art/leaf_scan.webp`, substituting the input, output and quality from the table for each other map. Run `node tools/check-photo.mjs` to verify the files and their use on the meshes.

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

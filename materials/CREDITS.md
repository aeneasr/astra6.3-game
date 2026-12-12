# Breakwater material sources

The table lists textures from the [Poly Haven collection](https://polyhaven.com/license).
The artists released them under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Asset | Artists | Use |
| --- | --- | --- |
| [Clarens Midday](https://polyhaven.com/a/clarens_midday) | Dimitrios Savva and Jarod Guest | Upper hemisphere of the tone-mapped panorama, reduced to 4096 × 1024 |
| [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Rob Tuytel | Road surface and aggregate |
| [Brick Wall 09](https://polyhaven.com/a/brick_wall_09) | Matterfield and Rob Tuytel | Brickwork and mortar |
| [Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007) | Charlotte Baglioni, Dario Barresi and Rico Cilliers | Concrete, plaster and stone |

The surface maps use the 1024 × 1024 diffuse and OpenGL normal images.
The game stores the color maps as WebP files and normal maps as JPEG files.

Two original procedural maps supply extra detail. `canopy.jpg` stores leaf
slopes in red and green and leaf brightness in blue. `fracture.jpg` stores
masonry cracks in red, surface wear in green and glass cracks in blue.

The original particle atlas `plumes.png` contains four views of dust volumes.
Its channels store density, light transmission and two directional gradients.

Croissant (photoscan)
=====================

Source:   Poly Haven, https://polyhaven.com/a/croissant
Authors:  Dario Barresi (scanning), Greg Zaal (processing)
License:  CC0 1.0 (public domain). No attribution required; credited here with thanks.

Files
-----
croissant.gltf / croissant.bin   the mesh (positions, normals, UVs), 20 cm long, no material
croissant_diff_{1k,2k}.webp      colour (sRGB)
croissant_nor_{1k,2k}.webp       normal map, OpenGL convention
croissant_arm_{1k,2k}.webp       R = ambient occlusion, G = roughness, B = metalness

Converted from Poly Haven's 1k/2k JPG downloads to WebP. The site loads 2k on capable devices, 1k otherwise.
Every 3D piece on the site is built from this one scan: see src/three/models/scanCroissant.ts (the composer's
sliced croissant) and src/three/models/scanProducts.ts (the counter's six pieces).

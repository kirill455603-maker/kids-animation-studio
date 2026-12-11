# Raster Cutout pilot — 3.1d-b (draft)

Hybrid art pack: the existing 29-group SVG reference remains available while independently prepared PNG artwork is substituted per layer. No production render or new dependencies.

- Manifest v1: bear, angle 0°, revision positive integer, logical canvas 480×640.
- Each override specifies a known rig part id, local PNG path under assets/characters/bear/raster/, native pixel width/height, logical crop rectangle and exact existing world pivot. No stretching, off-canvas rectangles, duplicated ids or arbitrary external paths.
- Compiler preserves the existing actual paint order and parent relationships, calculates pivot in image pixels, snapshots immutable input, leaves remaining layers as SVG. This is a technical registration contract, not approval of the image or character canon.
- RGBA PNG header checks dimensions and format only; does not prove actual transparency, chunk integrity, hidden-area recovery or image quality. Those require decoding and visual tests.
- A full illustration cannot be split automatically into usable rig layers merely by cropping visible regions. Hidden areas must be reconstructed and the neutral pose and movement inspected. Existing 29 anchors remain a provisional technical rig; if the art differs significantly, document a new mapping rather than silently distort the art.
- First pilot replaces only head artwork, then checks neck, ears and facial overlays. Independent hands and clothing follow only after this succeeds.
- Model sheet and art reference remain draft; a reference image is not a cutout resource. No production publishing until visual, rights and resource gates are passed.

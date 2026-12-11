# Independent character artwork — b2b2c

Stop treating visible crops of a finished illustration as complete anatomical assets. The next candidate is an independently authored cutout atlas; existing SVG and 18-layer raster studies remain regression fixtures.

- Neutral front view: friendly anthropomorphic brown bear, mint-green T-shirt, blue trousers, dark shoes, soft premium 2.5D lighting, consistent light from upper left.
- Author each whole anatomical part on transparency, including normally hidden attachment areas. Pelvis, torso, head without movable facial details, ears, upper arms, forearms, hands, thighs, shins, shoes, eyes, brows and mouth/muzzle components. Keep joint ends rounded and overlapping; no accidental fragments of adjacent parts. Use distinct nonoverlapping atlas cells with gutters; no captions or backgrounds baked into assets.
- Import the atlas as draft only. Measure each part's actual dimensions, transparency, contour and attachment points. Do not silently force new art into old 29- or 18-part geometry; create a measured registration map. Record source and derivative hashes and provenance.
- Establish a new neutral reference from the independently assembled parts; visual comparison with the previous concept is subjective and must be recorded separately. Exact RGBA QA compares later neutral renders against that candidate's own accepted reference, not against an unrelated older illustration. RGB under alpha=0 is ignored. Track changed visible pixels, opacity drift, opaque color drift and silhouette additions/loss independently.
- Production acceptance requires independent art, verified hidden areas, clean face base, visual approval, pose approval, rights verification, persisted assets, and exact neutral reconstruction. Synthetic CI is not evidence that a specific artwork passes these checks.
- No production render, paid services or canonical approval during this study. Compare against previous art before extending to other characters.

Tool: scripts/raster-art-qa.mjs. The gate consumes explicit evidence; it does not infer that an image is anatomically correct or licensed.

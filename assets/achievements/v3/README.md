# Breakaway earned achievement artwork v3

All 39 achievement illustrations use the approved forest green, neutral off-white and lime palette. Gold and warm cream were replaced; silver was removed because it resembled a locked award. Bold lime identifies earned focal details while most surfaces stay forest green or off-white with quiet dimensional matte/satin materials.

## Production workflow

The three approved lime samples (Showing Up, Both Feet and Film Student) were copied from `../color-samples-v2/` with identical decoded RGBA pixels. The remaining 36 illustrations are individual built-in ChatGPT `image_gen.imagegen` edits of their existing v2 files, using explicit image references and `transparent_background: true`. Every edit target was viewed before use. No Higgsfield, image-generation CLI, external API, programmatic recolouring, or replacement vector artwork was used.

Native generated PNGs are preserved under `originals/`. New illustrations were packaged with `@expo/image-utils.generateImageAsync` as 512×512 contain images, `backgroundColor: "transparent"`, and `removeTransparency: false`. The approved samples reuse their existing packages. Exact prompts are embedded in all original and packaged PNGs and saved in `prompts.json`; native generated paths and references are retained in `receipts.json` and `manifest-v3.json`.

All 39 final assets were visually reviewed by the lead and the coordinating agent. The only product code change is the artwork registry's static paths from v2 to v3 in `src/social/achievementArtwork.ts`. Existing `expo-image` rendering exposes full colour when earned and tints the same source alpha when locked. Achievement logic and locked-state rendering are unchanged. No separate locked rasters are shipped.

## Verification and files

- `<track-id>.png`: 39 runtime 512×512 RGBA illustrations.
- `originals/<track-id>.png`: native generated sources with original decoded pixels.
- `prompts.json`, `receipts.json`, `manifest-v3.json`: exact prompt and input/output provenance.
- `qa-v3.json`: dimensions, alpha, transparent pixel count, bounds, hashes, metadata pixel invariants, source preservation and silhouette overlap.
- `provenance-check.json`: exact embedded prompt checks for all 78 artwork/original files plus proof provenance.
- `contact-sheet-final.png`: deterministic AppKit dark-theme proof with 144px detail, 64px earned art and 64px locked alpha silhouettes. Page #080F0B, cards #151E16, locked tint #6F7E66. The proof only scales/composites existing art and adds labels.
- Per-producer prompt/receipt files and packaging/proof helpers remain for reproducibility.

All 39 runtime images are distinct, have genuine alpha transparency and no visible-alpha clipping at the canvas edge. PNG prompt insertion preserves decoded RGBA pixels and dimensions. All 39 old v2 image file hashes remain unchanged. All three approved sample artworks match their source decoded pixels exactly. Neither sample folder was modified.

These are generative colour/material edits rather than pixel-perfect palette substitutions. Object concepts and compositions remain closely aligned; small geometry and edge differences are possible. Source silhouette overlap is approximately 94–99% for 38 illustrations and 77% for Ball Carrying, whose platform/boot outline became slightly narrower while retaining the same subject arrangement. That final image was visually approved along with the set.

No native build, App Store, backend or Metro process changes were performed by the artwork producers. Bundle and theme checks are handled by the coordinating agent after registry installation.

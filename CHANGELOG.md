  Pixal3D via AssetFurnace — now run through `prop-3d`: `lantern-prop-076553 v0001` → `exported`
  (`source=image`, 604.84s; recorded in `docs/RESEARCH/HARDWARE.md` §4).
- Retired `components/model-viewer-three.tsx` (fiber + drei + turntable recorder) in favor of `components/studio/glb-view.tsx`
  (plain three.js 0.168). `compare-view.tsx` now renders two independent `GlbView`s; linked-camera sync was dropped.
  `components/model-viewer.tsx` deleted (unused; `@google/model-viewer` needs three ^0.183).
- `npm run lint` passes (24 errors in `model-viewer-three.tsx` are gone with the file).
- C6: real Pixal3D image-to-3D run through `prop-3d` (`source=image`), `lantern-prop-076553 v0001` → `exported`;
  recorded in `docs/RESEARCH/HARDWARE.md` §4.
- `@google/model-viewer` 4.4 needs three ^0.183 and is unused (`components/model-viewer.tsx` deleted, KNOWN_ISSUES #17).
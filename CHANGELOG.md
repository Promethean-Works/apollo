- Retired `components/model-viewer-three.tsx` (fiber + drei + turntable recorder) in favor of `components/studio/glb-view.tsx`
  (plain three.js 0.168). `compare-view.tsx` now renders two independent `GlbView`s; linked-camera sync was dropped.
  `components/model-viewer.tsx` deleted (unused; `@google/model-viewer` needs three ^0.183).
- `npm run lint` passes (24 errors in `model-viewer-three.tsx` are gone with the file).
- `@google/model-viewer` 4.4 needs three ^0.183 and is unused (`components/model-viewer.tsx` deleted, KNOWN_ISSUES #17).
# Delivery & upscale

Shipping above the canvas you generate and review at — the delivery size lives on the direction; `video.tsx` wires only how to reach it (`export.delivery.upscale`).

- Raise `size.megapixels` to the delivery instead when native high-res generation looks better. A canvas that already meets the delivery owes no upscaler.
- A delivery well above the canvas demands an upscaler — wiring none is an error.

```tsx
// direction.ts:
//   policy.format.size: {
//     megapixels: 0.9,                          // budget → derives 1248×704, where you review
//     delivery: { width: 1920, height: 1080 },
//   }

// video.tsx
import { assigned, defineVideo, upscale } from "konte";
import direction from "./direction";

defineVideo(direction, {
  export: {
    delivery: {
      upscale: ({ video, width, height }) =>
        upscale(assigned.upscaleVideo, { video, resolution: Math.min(width, height) }),
    },
  },
  timeline: ({ format, shot }) => {
    // …
  },
});
```

- `size.delivery` — the resolution `konte export` ships at; it sets the aspect the working canvas derives from and takes no 32-pixel grid.
- `export.delivery.upscale` — each video layer is upscaled, then the composition is re-rendered at delivery size; subtitles/overlays render native-sharp, image layers are scaled without an upscaler.
- It is a function konte calls with `({ video, scale, width, height })` — pass only what your upscaler takes through `upscale(adapter, inputs)`: scale-based → `scale`; absolute (SeedVR2) → `width`/`height`, injected as the layer's real size × scale, AR-preserving.

# RelayVSR

No negative prompt and no size input — every clip comes out at twice its width and height.

## Sizing

- Pass only `video`; the export scales the doubled layer to the delivery.
- 4× weights set in `ggen.components.relay_vsr` take `scale: 4`; a scale that differs from the weights fails the job.
- A delivery more than twice the layer is reached by plain scaling past 2×. Use `adapters.ggenSeedvr2Upscale` with `resolution: Math.min(width, height)` there.
- The doubled clip must fit in 4 GiB: about 17 s for a 1248×704 layer, 7 s for 1920×1080. A longer video layer (brought footage, `jsxVideo`) fails its `#delivery` job; upscale with SeedVR2 instead.

## Look

- Keeps the take's lines, tones and colour; soft detail stays soft.
- `adapters.ggenSeedvr2Upscale` redraws instead: crisper lines and small faces, at the cost of invented detail that flickers (lettering, teeth), crushed dark gradients and raised saturation.

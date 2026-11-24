---
name: export-guide
description: Render the accepted cut's deliverable — konte export, its delivery upscale chain, the report. Read when the user wants to export, render, or deliver the finished video.
user-invocable: false
---

Export the accepted cut; done = the render job finishes and `konte probe export` confirms the deliverable. Unaccepted shots return to `generation-loop-guide`.

- An export never stands in for the human's review — they watch the assembled cut in `konte preview`; your own per-shot checks are `konte probe`.

## Run the export

- The cover is the human's pick — a moment of the cut (`thumbnail: { at }`) or none (`thumbnail: false`); never set it unasked.
- Run only once `konte status` marks the video line `— ready to export` (under "Progress"):

```sh
konte export video
```

- Async — registers a render job and returns; `konte job run` renders it.
- Output — `video.mp4` + `manifest.json` (+ `thumbnail.jpg`, + one `<name>.mp4` per rendition) into `dist/video/<timestamp>/`. When it completes, run `konte probe export` to read the deliverable's real resolution/duration/fps/audio — report those and the path.
- Then offer `konte clean`; add `--delete-undecided` only once the human calls the video finished.
- Once the human calls the video finished, tell them the `konte-house-rules` skill can turn this video's review comments into house rules for the next piece.
- `--allow-unaccepted` renders unaccepted variants — only when the human explicitly asks for a rough-cut file.

## Renditions (size-capped copies)

- A file-size cap the human names (an upload limit) → `export.renditions: [{ name, maxMegabytes, height? }]` in `video.tsx`; each is re-encoded from `video.mp4` as `<name>.mp4`, 1 MB = 1,000,000 bytes, at the deliverable's frame. `height` scales it down — only when the human names one.

## Delivery (upscale at export time)

- If `export.delivery` is declared, export first runs the upscale chain at reserved `#delivery` addresses, then assembles at delivery resolution — `video:shot.<id>.motion#delivery` (per-layer) or `video:shot.<id>#composition#delivery` (per-frame).
- `#delivery` targets are ordinary visible assets, cached on the composition's identity — an unchanged shot is never re-upscaled.
- A delivery/upscale config the treatment did not agree → confirm the target resolution with the human first, then set `direction.policy.format.size.delivery` and wire `export.delivery.upscale` per `authoring-guide`.

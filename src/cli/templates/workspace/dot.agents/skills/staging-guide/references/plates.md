# Plates

- A plate holds one frame across the generated shots that stand on it — a setup two or more of them share owes one (`setup-unrealized`), and so does each setup nesting two `wide`/`medium` setups the piece cuts between along one `within` axis, both included (`axis-unrealized`). Any other setup gets none (`plate-unowed`): its keyframes stand on `reference:<location>`. An accepted plate left under one generated shot stays. Declare a plate under `plates` in animatic.tsx, keyed by the roster id (`animatic:plate.<setupId>`).
- Generate every plate from its view's image — `reference.view.<location>.<view>`, `front` being the `location` master itself (`plate-unviewed`, `plate-unanchored`).
- Cut a closer frame out of a view image (`imageCrop`) or in from a plate on it; cut an insert or a night frame in from a plate of the same view.
- Generate a plate, or the keyframe of a setup with no plate, over an `imageLayout` drawn from the setup's camera (`plate-unlaid`) — the layout first, the picture it is drawn from after it. `{ crop }` steps in from that picture's own camera, `{ about, yaw, … }` turns it. A frame that is a plain window of the picture is an `imageCrop` and needs neither.
- A root setup (`within: null`) declares its framing new — carry the master's setting and light onto each camera axis.
- Where a setup and its `within` setup both have a plate, generate the child's from the parent's (`plate-unnested`) — lay out a `{ crop }` of the parent plate, pass the parent plate as is after it, and write the step in from that frame; or crop a window out of it. Match its framing, camera height and perspective — the parent alone is enlarged to a blur.
- A plate fixes how much of the set is in frame, and is passed at canvas size — a plate larger than the canvas reads as a picture inside the frame, its edges drawn as a window.
- Include the setup's `holds`, each asked for by its `promptDepiction` in the prompt the plate is generated with (`plate-unnamed`).
- Where the shot needs a frame its plate does not hold, regenerate the plate to its setup or move the shot to a setup that holds that frame; never crop the plate inside the keyframe (`plate-recropped`).
- Feed `plates.<id>` to the keyframe — its first image input, or the last one where the keyframe stands on an `imageLayout`.
- An asset declared here and not returned is an intermediate — never review work, and its name may not be a setup id.
- Every shot stands on the place — its setup's plate, else `reference:<location>` (`setup-unconsumed`, satisfied by any one of its keyframes); a place held by prose alone changes every take. Where there is no plate, the keyframe prompt asks for each `holds` landmark by its `promptDepiction` (`landmark-unnamed`). Exempt: a shot with no generative step, and a plate handed over whole as a file.
- Empty a plate of figures — a pose baked into it is inherited by every shot on that setup.
- Keep the set the framing reaches — a bare wall or gradient fixes neither place nor look.
- A plate is the image `plates.<id>` returns — the keyframe names it as the empty frame in the adapter's notation and leaves what it holds to the picture.

## View images

- Each declared view but `front` costs its location a view image (`view-unrealized`) — returned from `views` in reference.tsx, filed at `reference:view.<location>.<view>` whatever the asset is named and reached as `reference.view.<location>.<view>`.

```tsx
views: ({ reference }) => {
  const roomTop = asset("roomTop", adapters.ggenMinimaxH3ImageEdit, { image1: reference.room, prompt: { … } });
  return { room: { top: roomTop } };
},
```

- One image per view, made from the master (`view-unanchored`); the adapter's craft guide has the prompt.
- Ask for each landmark in the view's `holds` by its `promptDepiction` (`view-unnamed`).
- Write the camera position, and what is in frame near to far with its share of the frame, in things the master shows. Never restate the room wall by wall — layout written against the master moves furniture.
- What the master does not show (a desk's legs, the wall behind its camera) takes its build only, never a distance or share — left out, it is invented per view.
- Draw the room at full distance — no close, insert or change of light; those are plates.
- Rework a broken view alone, by changing its text.

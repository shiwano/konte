# imageLayout

- Every generated plate, and every generated keyframe on a setup with no plate, stands on one (`plate-unlaid`). Words alone leave the camera where the view image has it.
- A keyframe that holds people stands on one with `figures` in it (`panel-unposed`), or goes on from its shot's first keyframe.
- The model paints over the layout: outline, place, size and rough colour are read from it, pattern and detail from the view image.

```tsx
// One set per location, shared by every layout of it.
const studySet = {
  measure: { from: [850, 1092], to: [850, 764], metres: 0.78 }, // the desk's height
  drop: [{ min: [-9, 0, -3.35], max: [-1.75, 9, 0] }],
  blocks: [
    { min: [-3.9, 0, -5.25], max: [-3.85, 2.95, -3.1], color: "#2c5264" }, // the wall
    { min: [-3.85, 0.94, -5.1], max: [-3.8, 2.62, -3.25], color: "#d9a657" }, // its window
    { min: [-4, -0.1, -6.2], max: [3, -0.03, 0], color: "#2b3a4a" }, // the floor
  ],
} satisfies LayoutSet;
asset("studyCornerLayout", adapters.imageLayout, {
  picture: reference.study,
  camera: { about: [362, 824], yaw: 38, distance: 2.7, eye: 1.25, aim: 0.95 },
  set: studySet,
});
```

- Pixels are the picture's, x rightward, y down. Metres are the room's: x to the picture's right, y up from the floor, z toward the picture's camera, which stands at x 0, z 0 — everything in the picture has a negative z.
- `konte probe points <picture> <x,y>…` prints the metres of each pixel, at the scale of the `measure` already written.

## camera

- `{ crop: [x, y, width, height] }` — a window of the picture, from its own camera, at the canvas's aspect. For a setup that only steps in; of the `set` it reads the `measure`, for `figures`. Try windows with `konte probe crop <picture> --rect x,y,width,height`. A window inside a plate lays out the setup `within` it, that plate being the `picture`.
- `{ about, yaw, distance, … }` — the camera moved:
  - `about` — the pixel, or the place in metres, the camera turns around and looks at. `aim` is the height it looks at there, the point's own when absent.
  - `yaw` — degrees round from the picture's camera: positive stands to the picture's right and looks left, negative the reverse.
  - `distance` metres off on the floor, `eye` metres up (the picture camera's height when absent). `distance: 0` with a high `eye` looks straight down.
  - `near` — what is nearer than this many metres is not drawn. Cut away a wall the camera stands behind.
- Past about 60° the picture shows little of what the camera sees. Take the `view` image of that side as the `picture`.

## set

- `measure` — one real height: `from` a pixel on the floor, `to` one straight above it on the same thing. A moved camera and `figures` need it; every metre depends on it.
- `blocks` — boxes of one colour between two opposite corners, `yaw` turning one about its centre. Build the walls, floor, windows and large furniture the picture does not show, and no pattern, books or panes. A wall or floor is a thin box.
- Probe the last thing the picture does show and continue from it. Stand a block a few centimetres behind a surface the picture shows, so the picture stays in front.
- `drop` — boxes of space whose picture surfaces are removed. A thing close to the picture's camera breaks up when the camera turns: drop it and stand a block there.
- Flat grey is what neither the picture nor a block fills, and the model invents it anew on each take.

## figures

```tsx
// One look per character, shared by every layout of it.
const nathan: FigureLook = {
  body: "elderly", height: 1.85, skin: "#cdbfc4",
  hair: ["balding", "#7f98a6"],
  top: ["longCoat", "#15152a", "#6d7590"], // the coat, then what shows under it
  bottom: ["trousers", "#25263c"],
  extras: [["roundGlasses"], ["tie"]],
};
// One frame per setup: its plate's layout and its keyframes' take the same picture, camera and set.
const studyCorner: LayoutFrame = { picture: reference.study, camera: { … }, set: studySet };

const key = asset("key", adapters.ggenMinimaxH3R2i, {
  image1: asset("keyLayout", adapters.imageLayout, {
    ...studyCorner,
    figures: [{ look: nathan, pose: "sit", seatAt: [362, 824], facing: 18, legs: "crossedR", arms: "lap" }],
  }),
  image2: reference.nathan,
  image3: plates.studyCorner,
  …
});
```

- Draw it from the picture the plate's layout is drawn from, never from the setup's own plate (`plate-recropped`). The plate goes last; a setup with none passes the view image there.
- `look` — the outline and rough colours only; face, pattern and small things come from the character's reference. `attach` adds an ellipsoid to the head for an outline no part gives (a ribbon, a moustache).
- `standAt` the floor under it, `seatAt` the seat. A seat seen from behind shows only its edge, and the body sinks into the chair's back: write its place in metres, from `konte probe points`.
- `facing` — degrees in the room, whatever the layout's camera: 0 toward the picture's camera, 90 the picture's right, -90 its left, 180 away.
- `arms` for its own body, `hands` for a thing in the room, `holds` for a thing in both hands. The body leans by itself as far as `hands` needs.
- Name the nearest pose first, then `adjust` it. Left and right are the figure's own. Cross the leg nearer the camera over.
- Look at the layout before the keyframe is drawn on it: put it alone on the `<Panel>`, `konte generate animatic`, `konte job run`, `konte probe image <address>`. Check the head, hands and feet against the shot's words — nothing reports a figure sunk into a chair. `konte job run` prints what a hand or foot falls short by.

### A note on the pose

Change the one key the note names, and the same words in the prompt. A visible step: 0.05–0.15 m, 10–20°.

- The whole figure elsewhere, or turned → `standAt` / `seatAt`, `facing`
- Legs crossed, open, tucked, folded under → `legs`
- Knees apart or together, the feet staying → `adjust.knees`
- One foot further out, forward, up → `adjust.feet`; on a step or a rail → `feet`
- Further forward or back on the seat, crouching, the weight on one leg → `adjust.hips`, the feet staying
- Leaning in or back, twisted, slumped to a side → `adjust.torso`
- The head down, turned, tilted → `adjust.head`; looking at a thing → `looksAt`
- A hand higher, closer, to the chin → `adjust.hands`; on a thing → `hands`; an elbow out → `adjust.elbows`
- What it holds higher or nearer → `adjust.held`
- Expression, fingers, the fall of cloth → the prompt; name the mouth and where the eyes look, or the reference's face stays

## Painting it

- Pass the layout as `image1` and the view image after it, with the canvas size. Describe the same frame in words, naming what each block stands for — where the words and the layout disagree on the camera, the words win.
- In `ggenMinimaxH3R2i`, with `<Picture 2>` the view image:

```
subjectDefinitions: <Picture 1> is a rough layout of the frame [Shot 1] holds: its camera and framing, and where the walls, window and furniture stand. Flat plain-coloured boxes and walls are rough stand-ins for parts of the room.
retentionAnalysis: <Picture 1> ([Shot 1] first frame): partially_preserved - the camera, framing and the places of the walls, window and furniture stay; torn surfaces are redrawn as clean painted background art, each flat stand-in is painted as the finished thing it stands for, where it stands and at its size, and every grey area is painted in as more of the same room.
retentionAnalysis: <Picture 2> ([Shot 1]): attribute_transfer - the furniture's design, the materials, palette, light and painted style carry over; its camera position and framing are not kept.
```

- With figures, `<Picture 2>` the character and `<Picture 3>` the plate:

```
subjectDefinitions: <Picture 1> is a rough layout of the frame [Shot 1] holds, with a plain 3D mannequin standing in for <Subject 1>: its camera and framing, where the furniture stands, and the mannequin's place, size, pose and facing.
subjectDefinitions: <Subject 1> is the stooping old man in the black coat, drawn from <Picture 2>.
subjectDefinitions: <Picture 3> is the same frame, empty: its furniture, materials, light and painted style.
retentionAnalysis: <Picture 1> ([Shot 1] first frame): partially_preserved - the camera, framing, the furniture's places and the figure's place, size, pose and facing stay; the mannequin is redrawn as <Subject 1> and the rough surfaces are redrawn as clean painted background art.
retentionAnalysis: <Subject 1> (appears in [Shot 1]): fully_preserved - face, hair, build and clothing hold; the expression and pose are remade as the description writes them, overriding the sheet's.
retentionAnalysis: <Picture 3> ([Shot 1]): attribute_transfer - the furniture's design, the materials, palette, light and painted style carry over.
```

- Two figures: tell the mannequins apart by their clothes — `the mannequins are redrawn as <Subject 1>, in the blue coat, and <Subject 2>, in the brown suit`.
- A figure seen from behind is painted facing the lens unless both `<Picture 1>` lines say it — `The mannequin in the blue coat is seen from behind: the back of its hair and the plain back of its coat are toward the lens.`, and `redrawn as <Subject 1> seen from behind`.

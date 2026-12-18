import type { AnimaticDefinition } from "./animatic.js";
import { ADAPTER_USES } from "./adapter-use.js";
import type { SoundtrackEntry } from "./soundtrack.js";
import type { MediaAsset } from "./media.js";
import { z } from "zod";
import { FONT_FAMILY_PATTERN, isLanguageTag, type LanguageTag } from "../typography.js";
import type {
  PinOccurrence,
  ImageInputOccurrence,
  PromptOccurrence,
  StemInputOccurrence,
  BuildFinding,
} from "./stage-build.js";

const ComfyModelTypeSchema = z.enum([
  "checkpoint",
  "lora",
  "VAE",
  "clip",
  "diffusion_model",
  "controlnet",
  "upscale",
  "embeddings",
  "clip_vision",
  "unet",
]);
export type ComfyModelType = z.infer<typeof ComfyModelTypeSchema>;

export const ComfyModelDeclarationSchema = z.object({
  filename: z.string(),
  type: ComfyModelTypeSchema,
  // The loader node that reads this file, when the adapter knows it. Its only job is to say which
  // optional branch owns the weights: if that node is pruned (an omitted `branch` input), the
  // declaration goes with it and konte provisions nothing for a branch that is not in the graph.
  // Left unset the model is always provisioned, which is the safe direction and the old behaviour.
  nodeId: z.string().optional(),
  // URL may contain `${VAR_NAME}` placeholders resolved at runtime against
  // process.env (the workspace's credentials are loaded into it).
  url: z.string(),
  savePath: z.string().optional(),
  base: z.string().optional(),
  displayName: z.string().optional(),
});
export type ComfyModelDeclaration = z.infer<typeof ComfyModelDeclarationSchema>;

export const ComfyNodeDeclarationSchema = z.object({
  // ComfyUI-Manager registry id (cnr_id), and the `custom_nodes` directory name a pack outside
  // the registry must be installed under.
  id: z.string(),
});
export type ComfyNodeDeclaration = z.infer<typeof ComfyNodeDeclarationSchema>;

// The verdict axis every asset kind carries.
//
//   deterministic — one outcome for one input. There is nothing to pick among, so `reroll` and
//     `dismiss` refuse, and `generate` re-bakes a stale take over whatever its accept says.
const VerdictAxes = {
  deterministic: z.boolean().optional(),
};

// The adapter a definition was declared with: a built-in's `adapters` key, and the use when it was
// reached as `assigned.<use>`.
const AdapterIdentity = {
  adapter: z
    .object({
      id: z.string().optional(),
      assignedAs: z.enum(ADAPTER_USES).optional(),
    })
    .optional(),
};

// The axis names, for `computeDefinitionHash` to strip. Derived from the shape above rather than
// written out again, so a second axis added there is excluded from the hash by that edit alone.
export const VERDICT_AXIS_KEYS = Object.keys(VerdictAxes) as ReadonlyArray<
  keyof typeof VerdictAxes
>;

// Which declared adapter input wrote each key of `inputs`: the backend's own key — `<nodeId>.<field>`
// for comfy, the provider field path for fal — mapped to the name the adapter declares it under. A
// built definition is keyed the backend's way (`136.prompt`), which names nothing a reader can act
// on. `also` targets and a pruned branch's keys follow their input, so the map and `inputs` always
// name the same set. A local asset declares none — its inputs already carry the adapter's names.
const InputLabelsSchema = z.record(z.string(), z.string()).optional();

// The `inputs` keys whose value the adapter supplied rather than the call site — a default the call
// left unset, a fixed value, a derived one. A definition that moved only there moved under the
// adapter, not under the stage file that calls it.
const AdapterSuppliedInputsSchema = z.array(z.string()).optional();

// What the adapter's `turbo` input resolved to (see `AdapterInputDef.turbo`) — read off the
// definition by `inspect --prompts` and off a take's `definition.json` by `probe motion`. The value
// itself already lives in `inputs`.
const TurboSchema = z.boolean().optional();

// Every definition field no backend reads, stripped before hashing (see `computeDefinitionHash`).
export const NON_GENERATIVE_KEYS: ReadonlyArray<string> = [
  ...VERDICT_AXIS_KEYS,
  "inputLabels",
  "adapterSuppliedInputs",
  "adapter",
  "turbo",
];

export const ComfyAssetDefinitionSchema = z.object({
  kind: z.literal("comfy"),
  workflow: z.string(),
  workflowHash: z.string().optional(),
  inputs: z.record(z.string(), z.unknown()),
  prunedNodes: z.array(z.string()).optional(),
  // Which of `prunedNodes` are pass-throughs, and on which input socket: `<nodeId>` → the input
  // whose source stands in for that node's output. An edge into such a node re-points at that
  // source rather than being dropped, which is what lets an optional branch be spliced out of a
  // chain (a ControlNet on the model line) and not just lopped off its end.
  prunedPassThroughs: z.record(z.string(), z.string()).optional(),
  outputNodeId: z.string().optional(),
  models: z.array(ComfyModelDeclarationSchema).optional(),
  nodes: z.array(ComfyNodeDeclarationSchema).optional(),
  inputLabels: InputLabelsSchema,
  adapterSuppliedInputs: AdapterSuppliedInputsSchema,
  turbo: TurboSchema,
  ...VerdictAxes,
  ...AdapterIdentity,
});

export type ComfyAssetDefinition = z.infer<typeof ComfyAssetDefinitionSchema>;

export const FileAssetDefinitionSchema = z.object({
  kind: z.literal("file"),
  path: z.string(),
  type: z.enum(["image", "video", "audio"]).optional(),
  ...VerdictAxes,
  ...AdapterIdentity,
});
export type FileAssetDefinition = z.infer<typeof FileAssetDefinitionSchema>;

export const FalAssetDefinitionSchema = z.object({
  kind: z.literal("fal"),
  endpointId: z.string(),
  mediaType: z.enum(["image", "video", "audio"]),
  inputs: z.record(z.string(), z.unknown()),
  inputLabels: InputLabelsSchema,
  adapterSuppliedInputs: AdapterSuppliedInputsSchema,
  turbo: TurboSchema,
  ...VerdictAxes,
  ...AdapterIdentity,
});

export type FalAssetDefinition = z.infer<typeof FalAssetDefinitionSchema>;

const GGenAssetDefinitionSchema = z.object({
  kind: z.literal("ggen"),
  // `<family>[:<variant>]/<operation>`, a ggen request's `kind`.
  operation: z.string(),
  mediaType: z.enum(["image", "video", "audio"]),
  // The request body: `inputs`, `params`, `formats` and `components`.
  inputs: z.record(z.string(), z.unknown()),
  inputLabels: InputLabelsSchema,
  adapterSuppliedInputs: AdapterSuppliedInputsSchema,
  turbo: TurboSchema,
  ...VerdictAxes,
  ...AdapterIdentity,
});

export type GGenAssetDefinition = z.infer<typeof GGenAssetDefinitionSchema>;

export const LocalAssetDefinitionSchema = z.object({
  kind: z.literal("local"),
  operation: z.enum([
    "resize",
    "crop",
    "blank",
    "trim",
    "retime",
    "concat",
    "frame",
    "render",
    "cutFrame",
    "layout",
  ]),
  mediaType: z.enum(["image", "video", "audio"]),
  inputs: z.record(z.string(), z.unknown()),
  ...VerdictAxes,
  ...AdapterIdentity,
});

export type LocalAssetDefinition = z.infer<typeof LocalAssetDefinitionSchema>;

export const AssetDefinitionSchema = z.discriminatedUnion("kind", [
  ComfyAssetDefinitionSchema,
  FileAssetDefinitionSchema,
  FalAssetDefinitionSchema,
  GGenAssetDefinitionSchema,
  LocalAssetDefinitionSchema,
]);

export type AssetDefinition = z.infer<typeof AssetDefinitionSchema>;

/**
 * One keyframe of an ANIMATIC shot — what a `<Panel>` in its composition declared.
 */
const PanelDefinitionSchema = z.object({
  // The part name — the leaf of `address`. What the review page labels the frame with, and what
  // the contact sheet frames.
  assetName: z.string(),
  // The panel's resolved address — exactly one of `animatic:shot.<id>.<name>`,
  // `animatic:timeline.<name>`, or `reference:<name>`. Carries the scope the leaf `assetName`
  // alone loses, so every consumer resolves the panel's real target instead of guessing by name.
  address: z.string(),
  // The window the panel holds, in shot-local seconds — resolved by `defineAnimatic` from the
  // declared `<Panel start>`s (absent ones divide the shot's duration equally) and the shot's end.
  // Display only: the video stage reads a panel as a keyframe image, never its cut position.
  start: z.number(),
  duration: z.number(),
  // The subject movement carrying THIS frame to the next one — or, when it is the shot's only
  // frame, its key, the shot's whole movement: into the moment the frame holds and on to the
  // shot's end (an only frame a `continuous` seam runs into opens the take, so its movement leaves
  // it). The transit, not either endpoint. Written from the take that came
  // back, so it is absent until bound; the last panel of a multi-panel shot is the landing frame
  // and never carries it (see assertPanelMoves) unless the next shot runs on from this lane in one
  // take (`continuedBy`), and every other panel must carry it before the board reaches review
  // (`movement-unwritten`).
  blocking: z.string().optional(),
  // The camera's behaviour over that same transit. Same position rule as `blocking`. A subject
  // leaving frame because the camera moved off it belongs here.
  camera: z.string().optional(),
});

export type PanelDefinition = z.infer<typeof PanelDefinitionSchema>;

// Which camera frame of a shot a keyframe belongs to: the shot's own picture, or the second frame
// a `<Cutin>` lays over it.
const PanelLaneSchema = z.enum(["main", "cutin"]);

export type PanelLane = z.infer<typeof PanelLaneSchema>;

export type ShotJoin = "continuous" | "jump-back" | "jump-forward";

export const ShotDefinitionSchema = z.object({
  id: z.string(),
  duration: z.number(),
  // Review metadata only — no hash reads it, so editing the direction's prose never marks a shot stale.
  action: z.string(),
  assets: z.record(z.string(), AssetDefinitionSchema),
  shotFn: z.custom<ShotFunction>().optional(),
  // Addresses the shot's composition (shotFn output) references, including
  // timeline assets pulled in via closure. Source of truth for composition deps.
  // Optional so raw ShotDefinition literals (tests) stay valid;
  // defineVideo always populates it. Consumers treat absent as [].
  compositionRefs: z.array(z.string()).optional(),
  // `compositionRefs` partitioned by media at discovery: `pictureRefs` feed the picture
  // composition (audio excluded so an audio-only edit never re-renders the picture),
  // `stemRefs` feed the shot's audio stem (<Audio>/<Video hasAudio> sources; a hasAudio
  // video's source is in both). Absent on raw literals; consumers fall back to compositionRefs.
  pictureRefs: z.array(z.string()).optional(),
  stemRefs: z.array(z.string()).optional(),
  // ANIMATIC ONLY: the narration cues, split out of `stemRefs` once the cues are classified. They
  // feed `#narrationStem` rather than `#stem`, so a motion model driven by the stem never mouths the
  // narrator's words.
  narrationStemRefs: z.array(z.string()).optional(),
  // ANIMATIC ONLY: the cues saying lines of a character the shot's frame does not hold, split out of
  // `stemRefs` the same way into `#offFrameStem`.
  offFrameStemRefs: z.array(z.string()).optional(),
  // What each `stemRefs` / `narrationStemRefs` / `offFrameStemRefs` cue is to the mix, decided from the direction's
  // script when the stage was built (see classifyShotCues) — the levels it is brought to, and
  // whether it ducks a bed. Stored here because the direction's lines are not on the stage
  // definition.
  cueKinds: z.record(z.string(), z.enum(["voice", "narration", "mob", "sfx"])).optional(),
  // ANIMATIC ONLY, on a direction with `policy.song`: the span of the song this shot holds, which
  // konte mixes into its `#stem` and never plays.
  songCue: z.object({ src: z.string(), mediaStart: z.number(), duration: z.number() }).optional(),
  // ANIMATIC ONLY, beside `songCue`: what of that span `#songStem` mixes, derived from the direction.
  // `vocals` where a singer in frame sings — sounding only in `windows`, the shot-local stretches
  // their lines are sung in — else the `instrumental` across the shot.
  songStem: z
    .discriminatedUnion("part", [
      z.object({
        part: z.literal("vocals"),
        windows: z.array(z.object({ start: z.number(), duration: z.number() })),
      }),
      z.object({ part: z.literal("instrumental") }),
    ])
    .optional(),
  // ANIMATIC ONLY: the keyframes this shot's composition declared with `<Panel>`, in document
  // order, each with its resolved window. A developed animatic shot always has at least one
  // (PANEL_REQUIRED); a video shot has none.
  panels: z.array(PanelDefinitionSchema).optional(),
  // ANIMATIC ONLY: per lane, the shot whose frame runs on from this one in one take (the direction's
  // `join: "continuous"`, where it is possible). This lane's last panel is then no landing frame.
  // Derived from the direction by `defineAnimatic`; no hash reads it.
  continuedBy: z.object({ main: z.string().optional(), cutin: z.string().optional() }).optional(),
  // ANIMATIC ONLY: the direction's `coverage` — one take the model cuts inside. No hash reads it.
  coverage: z.literal(true).optional(),
  // The second camera frame the composition lays over the picture with `<Cutin>`, present exactly
  // when it renders one. `refs` are the assets drawn inside it — on the video, what tells a cutin's
  // take from the main frame's — and `sharedRefs` those of them the shot's own picture draws too.
  // `panels` are its keyframes, on the animatic only; `<Panel>`s outside the `<Cutin>` stay in the
  // shot's own `panels`.
  cutin: z
    .object({
      refs: z.array(z.string()),
      sharedRefs: z.array(z.string()).optional(),
      panels: z.array(PanelDefinitionSchema).optional(),
    })
    .optional(),
  // A shot of the arc with no camera (the DSL's `GraphicShot`): its picture is the composition's own
  // layers, so it holds no keyframe in its main frame and owes the board nothing it could build on.
  graphic: z.literal(true).optional(),
  // A first-class "undeveloped shot" marker, on either composition stage.
  // A pending shot carries no composition/asset/job (`shotFn` and `assets` are empty) and nothing
  // of its own; the shot it stands for is the direction's `action`. Preview renders it as a black tile;
  // export refuses while any remain; status never counts it for review. It stays declared in the
  // shot list so direction drift checks see the shot as realized.
  //
  // Invariant — a pending shot has no shotFn/compositionRefs/assets; a developed shot has no
  // `pending`. Enforced by construction in defineVideo (the only builder), not by a schema refine:
  // this schema drives the user-facing generated type, which must stay a plain ZodObject (a
  // superRefine turns it into a ZodEffects the template's zod can't express).
  pending: z.literal(true).optional(),
  // A shot that occupies the clock without being part of the arc (see the DSL's `AsideShot`) — a
  // title card, an eyecatch, an OP dropped in whole. On the video it is an ordinary developed shot
  // wearing this flag; on the animatic it carries no `shotFn` at all, since the board never draws
  // one, and renders as a labelled slug of the declared duration so the reel's clock still matches.
  //
  // It is NOT `pending`: an aside is finished business, so export never refuses over it and status
  // never asks for it to be developed. `action` holds its label — the definition layer's field is the
  // prose a reader is shown for this shot, and for an aside that is what the span is.
  aside: z.literal(true).optional(),
});

export type ShotDefinition = z.infer<typeof ShotDefinitionSchema>;

export function isPendingShot(shot: ShotDefinition): boolean {
  return shot.pending === true;
}

/**
 * A composition stage's `timeline` callback. It both declares top-level (timeline) assets as a side
 * effect and returns the shot inputs; the shot starters it closes over are injected by the builder,
 * so callers pass only `{ format }` (the render size/fps assets may derive their inputs from).
 */
export type TimelineFunction = (args: { format: VideoFormat }) => {
  shots: Array<{ id: string; fn: ShotFunction }>;
  soundtracks: ReadonlyArray<SoundtrackEntry>;
  overlay?: ShotFunction;
};

/**
 * A stage's overlay (see `OverlayContext`): the timeline's length, the build its `<Composition>`
 * comes from (its context already bound), and the refs that composition draws.
 */
export type OverlayDefinition = {
  duration: number;
  fn: ShotFunction;
  compositionRefs: readonly string[];
};

/**
 * The video's thumbnail (`defineVideo`'s `thumbnail`). Its frame (`video:thumbnail#frame`) is the
 * cut at `at` on the timeline, `shotTime` into `shotId`, a `cutFrame` op. Its compose is the build
 * its still `<Composition>` comes from — run on the canvas it is laid out on, its `shot` already
 * bound — the refs that composition draws, and the still (`video:thumbnail#still`), a `render` op
 * over the working canvas; `assets` are the ones it declared (`video:thumbnail.<name>`).
 */
export type ThumbnailDefinition = {
  frame: ThumbnailFrame | null;
  assets: Record<string, AssetDefinition>;
  compose: ThumbnailCompose | null;
};

export type ThumbnailFrame = {
  at: number;
  shotId: string;
  shotTime: number;
  asset: LocalAssetDefinition;
};

export type ThumbnailCompose = {
  fn: (format: VideoFormat) => React.ReactElement;
  compositionRefs: readonly string[];
  still: LocalAssetDefinition;
};

/**
 * What konte hands a delivery upscale function at export time: the source `video` (a
 * placeholder so the dependency graph wires it up), the `scale` factor (delivery/working),
 * and the absolute target `width`/`height`. The user threads whichever its upscaler needs —
 * scale-based upscalers use `scale`, absolute/preset ones use `width`/`height`.
 *   - `video` mode: source = one video layer; width/height = the layer's real size × scale
 *     (ffprobed at export, AR-preserving).
 *   - `frame` mode: source = the composited shot (working res); width/height = delivery size.
 */
export type DeliveryUpscaleInput = {
  video: MediaAsset<"video">;
  scale: number;
  width: number;
  height: number;
};

/**
 * A delivery upscale: a function that, given konte's injected inputs, returns the upscale
 * definition (an AssetDefinition, usually built via the `upscale(adapter, inputs)` helper).
 */
export type DeliveryUpscaleFn = (input: DeliveryUpscaleInput) => AssetDefinition;

const deliveryUpscaleFnSchema = z.custom<DeliveryUpscaleFn>((v) => typeof v === "function");

/**
 * Optional "delivery" config, under the video's `export`. `size` is the delivery resolution
 * (from `direction.policy.format.size.delivery`); `upscale` is the author's upscaler in video.tsx.
 * Both are optional — either half may be declared alone, validated at export (`DELIVERY_*`) not at
 * load. `upscale.video` upscales each video layer then re-composites at delivery res (text/overlays
 * stay native — sharp); `upscale.frame` upscales the whole composited shot (any upscaler, incl.
 * preset — text upscaled with the frame). A video with no `delivery` ships at working size.
 */
const DeliverySchema = z.object({
  size: z.object({ width: z.number(), height: z.number() }).optional(),
  upscale: z
    .object({
      video: deliveryUpscaleFnSchema.optional(),
      frame: deliveryUpscaleFnSchema.optional(),
    })
    .optional(),
});
export type Delivery = z.infer<typeof DeliverySchema>;

/**
 * The video's render canvas: the working `size`/`fps` every generated asset and composition targets.
 * `defineVideo` derives this from the direction canvas (`resolveDirectionFormat` — the canvas derived
 * from `policy.format.size`, plus `fps`) and stores it here.
 */
export const VideoFormatSchema = z.object({
  size: z.object({ width: z.number(), height: z.number() }),
  fps: z.number(),
});
export type VideoFormat = z.infer<typeof VideoFormatSchema>;

/**
 * Export-time settings (delivery/upscale), read only when writing the final deliverable.
 */
/**
 * A copy of the deliverable re-encoded to fit `maxMegabytes` (1 MB = 1,000,000 bytes), written
 * beside `video.mp4` as `<name>.mp4` — at the deliverable's frame, or scaled down to `height`.
 */
const RenditionSchema = z.object({
  name: z.string(),
  maxMegabytes: z.number(),
  height: z.number().optional(),
});
export type Rendition = z.infer<typeof RenditionSchema>;

const ExportSchema = z.object({
  delivery: DeliverySchema.optional(),
  renditions: z.array(RenditionSchema).optional(),
});
export type Export = z.infer<typeof ExportSchema>;

/**
 * How a composition document is typeset: the direction's language on the document root, the piece's
 * fonts on its body.
 */
const TypographySchema = z.object({
  lang: z.custom<LanguageTag>((v) => typeof v === "string" && isLanguageTag(v)),
  fonts: z.array(z.string().regex(FONT_FAMILY_PATTERN)).optional(),
});
export type Typography = z.infer<typeof TypographySchema>;

// What the stage's `"prompt"` inputs were built with, read by the prompt check. Not hashed.
export const PromptsSchema = z.custom<readonly PromptOccurrence[]>().optional();

// What the stage's `pin` inputs were wired to, read by the pin check. Not hashed either.
export const PinsSchema = z.custom<readonly PinOccurrence[]>().optional();

// Every wired image input the stage declared, read by `plate-unnested` and `landmark-unheld`.
// Not hashed.
const ImageInputsSchema = z.custom<readonly ImageInputOccurrence[]>().optional();

// What the stage's `stem` inputs were wired to, read by `stem-unmouthed` and the line marks. Not
// hashed.
const StemInputsSchema = z.custom<readonly StemInputOccurrence[]>().optional();

// One line spelled as one model needs it — what `respell()` declared while the stage built, filed
// by the shot the call was made inside (absent for a cue declared on the timeline). Read by the
// voiced check and the cue classifier and printed beside the prompts; never hashed, since which
// spelling a model needs is not a change to the take.
const RespellingSchema = z.object({
  shot: z.string().optional(),
  line: z.string(),
  as: z.string(),
});
export type Respelling = z.infer<typeof RespellingSchema>;
const RespellingsSchema = z.array(RespellingSchema).optional();

// What the two composition stages have in common — everything the render, staleness, graph and
// review machinery reads. `animatic` and `video` are the same shape because they are the same
// thing at two points of the pipeline: a reel of `<Composition>` shots on one canvas. The stage
// each is rides on the definition rather than being passed alongside it, so every address a
// consumer formats is the definition's own.
export const StageDefinitionSchema = z.object({
  stage: z.enum(["animatic", "video"]),
  format: VideoFormatSchema,
  typography: TypographySchema,
  shots: z.array(ShotDefinitionSchema),
  topLevelAssets: z.record(z.string(), AssetDefinitionSchema).optional(),
  timelineSoundtracks: z.custom<readonly SoundtrackEntry[]>().optional(),
  // The `reference:<id>` of the song `policy.song` names, which konte lays under the whole
  // timeline from its first sample.
  song: z.string().optional(),
  overlay: z.custom<OverlayDefinition>().optional(),
  timelineFn: z.custom<TimelineFunction>().optional(),
  prompts: PromptsSchema,
  pins: PinsSchema,
  imageInputs: ImageInputsSchema,
  stemInputs: StemInputsSchema,
  respellings: RespellingsSchema,
  // What the build found of itself instead of refusing to load (see `BuildFinding`).
  buildFindings: z.custom<readonly BuildFinding[]>().optional(),
});

export type StageDefinition = AnimaticDefinition | VideoDefinition;

export const VideoDefinitionSchema = StageDefinitionSchema.extend({
  stage: z.literal("video"),
  export: ExportSchema.optional(),
  // null: the video exports no cover. Absent: undecided, which export refuses.
  thumbnail: z.custom<ThumbnailDefinition | null>().optional(),
});

export type VideoDefinition = z.infer<typeof VideoDefinitionSchema>;

export type ShotFunction = () => React.ReactElement;

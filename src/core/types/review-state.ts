import type { FindingText } from "../finding-text.js";
import type { RoleFunction } from "../direction-check.js";
import type { DirectionPartStatus, DirectionSectionStatus } from "../direction-acceptance.js";
import type { PanelRole } from "../direction-frames.js";
import type { Framing } from "../dsl/direction.js";
import type { ShotJoin } from "./definition.js";
import type { SongLineBody } from "../review-submit.js";
import type { HeardTake } from "../line-marks.js";
import type { ScriptLineView } from "./script.js";
import type { View } from "../view.js";
import type { DirectionSection } from "../address.js";

export type { DirectionSection, PanelRole, RoleFunction, ScriptLineView };

export type VariantStatus = "none" | "accepted";

export type MediaKind = "video" | "image" | "audio";

// The declaration one take was generated from — what `<stage>.tsx` handed the model then, read off
// the take's `definition.json` snapshot. Absent when the take has none (cleaned, a `file` mirror, a
// materialized leaf). A patched take's is its chain's, with its source take's declaration.
export type AssetInfo = AssetGenerationInfo | { patch: AssetPatchInfo };

export interface AssetPatchInfo {
  sourceVariantId: string;
  // Null when the source take has no snapshot (a `file` asset's).
  source: AssetGenerationInfo | null;
  // The chain step takes that produced the patched take, upstream first, the returned step last.
  steps: AssetPatchStepInfo[];
}

export interface AssetPatchStepInfo extends AssetGenerationInfo {
  name: string;
  address: string;
  variantId: string;
}

export interface AssetGenerationInfo {
  backend: "comfy" | "fal" | "ggen" | "local" | "file";
  // The built-in adapter it was declared with (`adapters.<name>`), else the backend's own
  // identifier: a workflow filename, an endpoint id, a ggen or ffmpeg operation, a path.
  adapter: string;
  deterministic: boolean;
  // The `"prompt"`/`"negativePrompt"`/`"spokenText"` inputs, split off so the text a model reads is
  // not buried among the numbers.
  prompts: AssetPromptInfo[];
  // Every other input, in declaration order.
  inputs: AssetInputInfo[];
}

export interface AssetPromptInfo {
  input: string;
  kind: "prompt" | "negative" | "spoken";
  value: string;
}

export interface AssetInputInfo {
  // The name the adapter declares this input under — never the backend's own key, which names
  // nothing a reviewer can act on.
  name: string;
  // Display form: a string as-is, anything else as indented JSON, with every `__konte:…__`
  // placeholder replaced by the address it names.
  value: string;
  // The addresses this input consumes, each with the still of the take it consumed when that take is
  // still in state.
  refs: AssetRefInfo[];
}

export interface AssetRefInfo {
  address: string;
  imageUrl: string | null;
}

interface VideoAssetInfo {
  assetName: string;
  address: string;
  variantId: string | null;
  variantStatus: VariantStatus;
  // True when an undecided, ready, non-stale variant stands beside the accepted one (a reroll
  // with no verdict) — surfaced so the reviewer knows to re-accept.
  hasUndecidedBesideAccepted: boolean;
  mediaKind: MediaKind;
  fileUrl?: string;
  variants: VariantInfo[];
}

// One composited media element on a shot's timeline (a Video or Audio layer), with
// its shot-local time range and audio routing — the data behind the video track's
// per-shot clips. `address`/`assetName` point at the owning asset (null when
// unmappable) so a clip can open that asset's variant gallery.
export interface ClipInfo {
  assetName: string | null;
  address: string | null;
  mediaType: "video" | "image" | "audio";
  start: number;
  end: number;
  mediaStart: number | null;
  volume: number | null;
  hasAudio: boolean;
  // The address this clip plays has no take yet, so it draws as a placeholder. Resolved
  // server-side (see `clipsFor`) — a clip may name an address the shot's assets do not carry.
  notReady: boolean;
}

// One placement of an audio asset on the global timeline (absolute seconds). The same
// asset may be placed multiple times (a reused SFX) — each is a separate cue. `cueId` labels a
// placement in the timeline; `shotId` is the shot whose composition placed it, absent
// only for a timeline bed. Accept and focus route through the cue's shot, so a reused asset needs
// no single owning shot.
export interface AudioCueInfo {
  start: number;
  end: number;
  cueId: string | null;
  volume: number | null;
  shotId?: string;
}

// An audio asset on the review timeline's audio track: per-shot `<Audio>` cues (kind "sound",
// each accepted with the shot that placed it) or a timeline-spanning bed (kind "soundtrack", i.e.
// BGM, accepted via `timeline#stem`). The accept affordance on a cue re-routes to the owning
// accept, never a standalone per-asset decision.
export interface AudioTrackAssetInfo {
  address: string;
  assetName: string;
  kind: "sound" | "soundtrack";
  variantId: string | null;
  variantStatus: VariantStatus;
  hasUndecidedBesideAccepted: boolean;
  fileUrl?: string;
  variants: VariantInfo[];
  // Every placement of this asset on the timeline, in absolute seconds.
  cues: AudioCueInfo[];
}

// One panel's declared movement, carried into the video review under the panel it moves out of.
export interface ShotMoveInfo {
  // The animatic panel's asset name — which board frame the prose starts from.
  panel: string;
  // The panel keys the shot's `<Cutin>`, the second camera frame over its picture.
  cutin: boolean;
  // What the panel's picture is judged as (`panelRole`).
  role: PanelRole;
  blocking: string;
  camera: string;
}

interface ShotStemStatus {
  address: string;
  variantId: string | null;
  // The stem's live definition hash, snapshotted like compositionDefinitionHash so an audio-only
  // edit (a retime, a volume change) ages a shot comment out.
  definitionHash: string | null;
  needsReview: boolean;
}

export interface ShotInfo {
  shotId: string;
  startTime: number;
  duration: number;
  action: string;
  // The shot's spoken/narrated lines, from the direction. Empty when the shot has none.
  script: ScriptLineView[];
  // Where each take the reel can show is heard to say the shot's lines (see `shownLineMarks`).
  heardTakes: HeardTake[];
  // The boundary into this shot, from the direction. Null on an ordinary cut.
  join: ShotJoin | null;
  // One take the model cuts inside, so a cut in its picture is the ask.
  coverage: boolean;
  // The movement the board declared for this shot, one entry per panel that carries one, in panel
  // order. `video.tsx` wrote its motion prompt from this prose, so it is the claim the motion is
  // watched against. Empty when the board has no shot of this id or none of its panels declares one.
  moves: ShotMoveInfo[];
  // The direction's waivers whose subject is this shot. Accepting the shot signs each off.
  waivers: ShotWaiverInfo[];
  assets: VideoAssetInfo[];
  // Composited clips on this shot's timeline, in document order.
  clips: ClipInfo[];
  feedback: FeedbackInfo[];
  // Handoff notes (AI -> reviewer) for this shot, shown inline always.
  handoffNotes: string[];
  allAccepted: boolean;
  /** Whether this shot's shown half still holds a verdict — the server's one answer (`shotNeedsVerdict`, or a waiver's `needsReview`). */
  needsVerdict: boolean;
  /** The gallery-backed addresses that verdict lands on, over the half being shown. */
  verdictAddresses: string[];
  hasComposition: boolean;
  // True for an undeveloped shot (the injected pendingShot): no composition/asset, rendered as a
  // black frame carrying the shot's `action`. Export refuses while any remain.
  pending: boolean;
  // True for an aside — a shot that occupies the clock without being a shot of the arc. On the board
  // it has no composition either (konte fills its span with a labelled slug), but unlike a pending
  // shot it is finished business: export never refuses over it, and it owes no accept here.
  aside: boolean;
  // The composition target address (when the shot has a shotFn), the currently
  // accepted composition variant, and whether that accepted variant is stale.
  compositionAddress: string | null;
  compositionVariantId: string | null;
  // The composition's live definition hash, snapshotted with a shot comment so it goes stale on a
  // shotFn edit (a transition) that mints no variant. null when the shot has no composition.
  compositionDefinitionHash: string | null;
  compositionNeedsReview: boolean;
  // The shot's audio stems (`#stem`, and a board shot's `#narrationStem` / `#offFrameStem`),
  // accepted with the shot. Empty when the shot has no audio. A stem's `needsReview` re-opens the shot just like
  // `compositionNeedsReview`.
  stems: ShotStemStatus[];
  // Whether this shot is standing in with the board of the same id — its delivered picture is not
  // made yet. Display only: the shot carries no verdict while it is true, so the accept toggle is
  // closed and a decision on it is dropped at submit.
  showingStandIn: boolean;
  // Why the board stands in, while it does.
  standInCause: StandInCause | null;
  // A track of this shot has no take yet (the timeline's dashed "Not ready" clip), so it is drawn
  // over a placeholder and its accept toggle is closed. See `shotNotReady`.
  notReady: boolean;
}

// `generating`: a job is making the take. `stale`: the take was made from inputs that have since
// changed and waits on `konte generate`. `unmade`: no take was ever made.
export type StandInCause = "generating" | "stale" | "unmade";

export interface TimelineNote {
  id: string;
  time: number;
  shotId?: string;
  text: string;
  x?: number;
  y?: number;
  stale?: boolean;
}

export interface ShotWaiverInfo {
  code: string;
  subject: string;
  reason: string;
  // Whether accepting the shot would sign it off — reworded, or new since the direction was accepted
  // whole.
  needsReview: boolean;
}

// What the preview server pushes over its socket. `session-ended` is the page host's own frame.
export type PreviewSocketMessage =
  | { type: "reload" }
  | { type: "state-changed" }
  | { type: "error"; payload: { error: string } }
  | { type: "session-ended" };

export interface ReelPreviewState {
  // One page for both composition stages; the mode says which reel it is playing.
  mode: "video-preview" | "animatic-preview";
  fps: number;
  shots: ShotInfo[];
  totalDuration: number;
  size: { width: number; height: number };
  // Every audio asset placed on the timeline — per-shot cues and timeline beds (BGM) — each
  // with its placements in absolute time. Drives the audio track; per-shot cues accept with their
  // shot, beds via the timeline stem below.
  audioAssets: AudioTrackAssetInfo[];
  // The take every address a composition CONSUMES was rendered from, keyed by address. Holds what
  // the page's own arrays cannot name — an `animatic:` panel, a `reference:` sheet, another shot's
  // frame — all of it on screen inside a composite. Carried back at submit so a comment's subject
  // covers everything the reviewer perceived, with a gallery pick overriding.
  compositionRefVariants: Record<string, string>;
  // The timeline audio stem (soundtrack beds) — the single in-context accept for the beds.
  // Absent when the video has no soundtracks.
  timelineStem?: TimelineStemInfo;
  // Absent when the stage declares no overlay.
  overlay?: OverlayInfo;
  // Absent unless the video declares a thumbnail and its still has a current take.
  thumbnail?: ThumbnailInfo;
  keep: KeepGraphInfo;
  handoffSummary?: string;
  // Handoff notes no shot shows (a plate's, the timeline's), carried by the summary banner.
  unroutedHandoffNotes: Array<{ address: string; text: string }>;
}

// What the Keep-or-regenerate prompt reads: the accepted takes standing downstream of an accept on
// this page, across stages, and what each was made from.
export interface KeepGraphInfo {
  // Every address an accept here can change or a prompt can name, keyed by address.
  addresses: Record<string, KeepAddressInfo>;
  // Every unit those addresses belong to, keyed by unit — a reel shot's address or a reference
  // asset's.
  units: Record<string, KeepUnitInfo>;
}

interface KeepAddressInfo {
  unit: string;
  // A generation or patch output: what Keep keeps and Regenerate rerolls. False for a take konte
  // re-makes itself or a `file`, listed as an upstream an accept can change.
  rerollable: boolean;
  acceptedVariantId: string | null;
  variants: Record<string, KeepVariantInfo>;
  // The rerollable addresses made from this one: directly (`via` is this address), or through takes
  // konte re-makes on its own — a deterministic intermediate, a stem (`via` is the one they consume).
  consumers: Array<{ address: string; via: string }>;
}

export interface KeepVariantInfo {
  outputHash: string | null;
  // Per upstream address, what this take reads current against once accepted: the output hash it
  // was made from, and what an accept kept it against (a hash, or a `via:` marker).
  inputs: Record<string, string[]>;
}

interface KeepUnitInfo {
  stage: "reference" | "animatic" | "video";
  label: string;
}

// The timeline audio stem (soundtrack beds): the beds' one accept, and the one reviewable
// target in the video review whose feedback is not shot-scoped — a bed spans the timeline, so
// its comments hang off the stem address and carry a playhead time but no pin.
interface TimelineStemInfo {
  address: string;
  variantId: string | null;
  // The stem's live definition hash, snapshotted with a soundtrack comment so a bed edit (a
  // retime, an added bed) ages it out even without a take switch. null when it has no definition.
  definitionHash: string | null;
  needsReview: boolean;
  // The gallery-backed takes the accept lands on (its beds).
  verdictAddresses: string[];
  feedback: FeedbackInfo[];
}

// The overlay: the picture layer over every shot, at `<stage>:timeline#overlay`. The shot accepts
// sign it off; `offered` is true once they all stand and it changed after them, and only then does
// the page show it with an accept of its own.
interface OverlayInfo {
  address: string;
  duration: number;
  variantId: string | null;
  definitionHash: string | null;
  needsReview: boolean;
  offered: boolean;
  // The overlay's own timeline takes the accept lands on.
  verdictAddresses: string[];
  feedback: FeedbackInfo[];
}

// The video's thumbnail, once its still (`video:thumbnail#still`) has a current take: the still,
// signed off by its own accept, and the assets it declared. Its comments hang off `target`
// (`video:thumbnail`).
interface ThumbnailInfo {
  target: string;
  // Its still when it composes one, else its frame.
  cover: VideoAssetInfo;
  // Where its frame is cut: `at` on the timeline, `shotTime` into `shotId`.
  frame: { at: number; shotId: string; shotTime: number } | null;
  imageUrl: string | null;
  // The take of each of its own assets the still was made from, by address.
  sources: Record<string, string>;
  // The cover or a take of one of its assets awaits a verdict.
  needsReview: boolean;
  assets: VideoAssetInfo[];
  feedback: FeedbackInfo[];
}

export interface FeedbackInfo {
  id: string;
  address: string;
  displayedVariants: Record<string, string>;
  annotation: { kind: "pin"; x: number; y: number } | null;
  text: string;
  time?: number;
  createdAt: string;
  createdBy: string;
  stale: boolean;
}

// The take a patched variant corrects. It is not a candidate of its own — a patched take is a
// "before", not an alternative — so this is the only handle the gallery has on it.
interface VariantBeforeInfo {
  variantId: string;
  variantStatus: VariantStatus;
  imageUrl: string | null;
  fileUrl?: string | null;
  auditionGain?: number;
}

// One take in a gallery — the card the reviewer picks among, on any stage.
// What konte read off a take of the song the piece is cut to, laid over its playback: its beats, and
// where each lyric line is sung — all on the take's own clock. A line with no `startSec` is one the
// take does not clearly place (`lyric-unplaced`); `set` is one a person placed.
export interface SongReadingInfo {
  variantId: string;
  // The take's length, null where it was never measured.
  durationSec: number | null;
  // Take-seconds of every beat as read, the index of beat 0 among them, and the meter it plays in.
  beats: number[];
  firstBeat: number;
  beatsPerBar: number;
  // The take-second of the read beat a person made beat 0, null where beat 0 is the reading's.
  firstBeatSet: number | null;
  // Where the separated vocal track sings, null where none could be separated.
  phrases: { startSec: number; endSec: number }[] | null;
  lines: {
    key: string;
    text: string;
    singer: string[];
    startSec: number | null;
    endSec: number | null;
    set: boolean;
  }[];
}

// A lyric line the reviewer placed on a take of the song, sent with the review.
export type SongLineEdit = SongLineBody;

export interface VariantInfo {
  variantId: string;
  variantStatus: VariantStatus;
  stale: boolean;
  // An undecided, non-stale variant standing beside an accepted one (a reroll or a patch output
  // with no verdict) — the take the reel shows in place of the accepted one until a verdict.
  undecidedBesideAccepted: boolean;
  // The reviewer decided against this take (badged "not used"). Still listed at full weight,
  // sorted out of the live candidates.
  dismissed?: boolean;
  createdAt: string;
  imageUrl: string | null;
  fileUrl?: string | null;
  before?: VariantBeforeInfo | null;
  // The take's pixel size, where measured.
  size?: { width: number; height: number };
  info?: AssetInfo;
  // A take of the song `policy.song` names, once read.
  song?: SongReadingInfo;
  // The gain an audio take plays at to sound where the mix puts it; absent at unity.
  auditionGain?: number;
}

// One asset in the flat reference pool. Reference has no shots/compositions — so a reference
// asset is just a named card with a variant gallery, feedback, and an accept toggle.
export interface ReferenceAssetInfo {
  assetName: string;
  address: string;
  variantId: string | null;
  variantStatus: VariantStatus;
  mediaKind: MediaKind;
  // Card preview: the variant's image (image kind), first thumbnail (video), or null (audio).
  imageUrl: string | null;
  // Playable media URL for video/audio variants.
  fileUrl?: string;
  variants: VariantInfo[];
  feedback: FeedbackInfo[];
  handoffNote?: string;
  // The direction parts this asset anchors, when it anchors any. Their prose describes the very
  // media on the card, so accepting the media signs them off too — printing them here is what makes
  // that a read rather than an assumption. Absent for a plain reference asset (a BGM bed, a texture)
  // that no part claims. More than one when a sample is cast twice (a narrator who is the
  // protagonist, twins): each cast slot brings its own brief for the same audio. A voice kind carries
  // the voice brief, not the character's visual one.
  directionRoster?: DirectionRosterEntryInfo[];
}

export interface DirectionRosterEntryInfo {
  kind: DirectionRosterKind;
  name: string;
  description: string;
  // The part's own acceptance standing. True when its prose is stale or was never signed off —
  // the accept decision is keyed on the variant, so a reword against an unchanged image would
  // otherwise leave the row reading "accepted" with nothing to press and no decision to send.
  needsReview: boolean;
}

// What a reference asset anchors in the direction: a roster entry's look, a cast voice's sample, or
// the narrator's.
export type DirectionRosterKind =
  | "character"
  | "character-voice"
  | "narrator-voice"
  | "prop"
  | "location";

export type ReferenceGroupKind =
  | "character"
  | "narrator"
  | "prop"
  | "location"
  | "song"
  | "material";

export interface ReferenceGroupMemberInfo {
  address: string;
  role: "look" | "voice" | "master" | "view" | "song" | "material";
  // The way the camera faces, on a `view`.
  view?: string;
  // The landmarks seen facing that way, by name. On a `master` and a `view`.
  holds?: string[];
  // The lines this voice speaks, in direction order.
  lines?: { text: string; acting: string | null }[];
}

// A subject the direction names and the reference assets that realize it. An asset no roster entry
// claims is a `material` group of its own.
export interface ReferenceGroupInfo {
  id: string;
  kind: ReferenceGroupKind;
  name: string;
  members: ReferenceGroupMemberInfo[];
}

export interface ReferencePreviewState {
  mode: "reference-preview";
  assets: ReferenceAssetInfo[];
  // Every asset, under the subject it realizes, in review order.
  groups: ReferenceGroupInfo[];
  keep: KeepGraphInfo;
  handoffSummary?: string;
}

// One reviewable part of the direction — feedback attaches to a synthetic
// `direction:<part>` address (no variants, so `displayedVariants` is always empty).
export interface DirectionPartInfo {
  address: string;
  // `unsigned` on a part that takes notes and no sign-off.
  status: DirectionPartStatus | "unsigned";
  feedback: FeedbackInfo[];
  handoffNote?: string;
}

// The feeling a stretch of the piece aims for. The only controlled vocabulary the page prints in
// full, because it is the only one a reviewer can take a position on.
interface DirectionPleasureInfo {
  name: string;
  gloss: string;
}

// No `role`: the shot's craft vocabulary (`method`, `peak`) stays server-side. `roleFunctionLabel`
// is what the reviewer sees — "rising", "payoff" — a claim they can dispute without the vocabulary.
// Both are null when the shot's role is not one its node's lens declares.
export interface DirectionShotInfo extends DirectionPartInfo {
  id: string;
  // An aside — a shot that occupies the clock without being a shot of the arc (a title card, an
  // eyecatch, an OP). It is reviewed like any other shot (is it there, is it that long) but every
  // column the arc reads is null on one, so the row prints as its label and its span alone.
  aside: boolean;
  // A shot of the arc with no camera — a UI screen, a motion graphic. It has a role, an action and
  // lines, and the frame columns (setup, framing, location, lineup, join) are null/empty on it.
  graphic: boolean;
  beatFunction: RoleFunction | null;
  roleFunctionLabel: string | null;
  // The shot's prose: a narrative shot's `action`, an aside's label.
  action: string;
  // The frame this shot is taken from — the declared setup's name, shown under the space chip so the
  // coverage (which shots share a frame) reads down the same column as the space. Null on an aside,
  // which is taken from no camera.
  setup: string | null;
  // The shot's framing size (wide/medium/close/insert) — the size cadence, shown as a chip. Read
  // through the setup, so null when the setup is not a declared one.
  framing: Framing | null;
  // The place this shot happens in — the declared location's name, shown as a chip so the space
  // continuity (which shots share a set) reads down the column. Read through the setup, so null when
  // the setup is not a declared one.
  location: string | null;
  // The shot's spoken/narrated lines — reviewed alongside the action. Empty when none.
  script: ScriptLineView[];
  // Who this frame holds, left to right, and the order the shot leaves behind, resolved to roster
  // NAMES. Both empty on a shot that declares none; `lineupTo` alone is empty when the frame does
  // not change inside the shot.
  lineup: string[];
  lineupTo: string[];
  passing: string[];
  // The props the frame shows, resolved to roster names.
  props: string[];
  // What the boundary into this shot is — `continuous` for one unbroken take across it, `jump-back`
  // into a flashback, `jump-forward` out of one or past a gap. Null is an ordinary cut. Drawn
  // between the rows, since it is about the boundary rather than the shot.
  join: ShotJoin | null;
  // A shot the model cuts inside: its frame columns are the opening frame.
  coverage: boolean;
  // The second camera frame laid over the shot (a wipe), read through its own setup like the shot's
  // frame, with who it holds as names and its own boundary. Null where the shot declares none.
  cutin: {
    setup: string;
    framing: Framing | null;
    location: string | null;
    lineup: string[];
    lineupTo: string[];
    passing: string[];
    props: string[];
    join: ShotJoin | null;
  } | null;
  // The shot's unspoken on-screen text (titles, lower thirds, speaker-less captions). Bare strings:
  // telop has no speaker to attribute. Empty when none.
  telop: string[];
  // The span on the timeline, in seconds on the frame grid; null on a direction cut to a song no
  // take of is read.
  duration: number | null;
  // The beats it was written as, on a direction cut to a song; null without one.
  beats: number | null;
  // The roster entries the shot shows, by roster id — its own frame's before its cutin's.
  shows: DirectionShotRoster;
}

export interface DirectionShotRoster {
  locations: string[];
  setups: string[];
  characters: string[];
  props: string[];
}

// A node of the arc tree below the root: an act. A leaf act carries `shots`; a branch act carries
// child `sequences` (recursively), so the tree nests to any depth. Exactly one of the two is present.
export interface DirectionSequenceInfo extends DirectionPartInfo {
  id: string;
  // Null for a container role with no dramatic function, or a role its lens does not declare.
  beatFunction: RoleFunction | null;
  roleFunctionLabel: string | null;
  synopsis: string;
  pleasure: DirectionPleasureInfo;
  shots?: DirectionShotInfo[];
  sequences?: DirectionSequenceInfo[];
}

export interface DirectionCharacterInfo extends DirectionPartInfo {
  id: string;
  name: string;
  description: string;
  // The voice cast for them, when there is one — a part of its own, with its own address, feedback
  // and acceptance standing.
  voice?: DirectionVoiceInfo;
}

// A cast voice: the brief describing how someone sounds — a character's, or the narrator's. The
// `reference:<id>` sample it is judged against is deliberately absent: this page reviews the brief,
// and the sample has its own card in `konte preview reference`.
export interface DirectionVoiceInfo extends DirectionPartInfo {
  description: string;
}

// A recurring prop, reviewed in its own box below the characters. Same shape as a character — anchored to a
// reference asset and named in synopses — but it never speaks, so it carries no script.
// The song's words, one part: each section's singers by name and its lines in singing order, a
// line's own singers null where its section's sing it.
export interface DirectionLyricsInfo extends DirectionPartInfo {
  sections: {
    label: string;
    singer: string[];
    lines: { text: string; singer: string[] | null }[];
  }[];
}

interface DirectionPropInfo extends DirectionPartInfo {
  id: string;
  name: string;
  description: string;
}

// A recurring location (a set/place), reviewed in its own box below the props. Same shape as a
// character/prop — anchored to a reference asset — but reached through a setup rather than named in
// the action prose, so it drives the shot table's space column.
export interface DirectionLocationInfo extends DirectionPartInfo {
  id: string;
  name: string;
  description: string;
  // What only this place has, in roster order — the things a setup's `holds` names and a plate's
  // sentence must say.
  landmarks: DirectionLandmarkInfo[];
  // Each way a camera faces in this place, with the landmarks it sees resolved to their NAMES.
  views: { view: string; holds: string[] }[];
}

// One landmark, shown under the location that declares it. It is no part of its own: what a place is
// made of is reviewed with the place, so it carries no address and no notes.
interface DirectionLandmarkInfo {
  id: string;
  name: string;
  description: string;
}

// A camera setup, reviewed under the location it is set in. Unlike the three identity rosters it
// anchors to no reference asset — what realizes it is an animatic plate — so it carries the frame's
// place and size instead, which is what the shot table's two cadence columns are read through.
export interface DirectionSetupInfo extends DirectionPartInfo {
  id: string;
  name: string;
  description: string;
  // The roster key of the location this frame is set in — what the Locations box groups by. Not a
  // declared id when the checker's `setup-unknown-location` is live, so the grouping must not assume
  // a match.
  locationId: string;
  // The location's NAME (not its id) — the same word the space column shows. Falls back to the id
  // when the roster has no such entry.
  location: string;
  framing: Framing;
  // What this frame carries of its place, left to right on screen, resolved to landmark NAMES.
  // Empty on an `insert`.
  holds: string[];
  // The wider frame this one steps in from, resolved to that setup's NAME; `null` where the
  // author declared this frame a root (`within: null`). ABSENT is a frame that declares neither —
  // legal only where no wider frame could be its parent, and `within-undeclared` otherwise, so the
  // page must not read it back as a root the author never wrote.
  within?: string | null;
  // The way the camera faces — a window's is its parent's. Absent where no root declares one.
  view?: View;
}

export type DirectionBriefField =
  | "logline"
  | "hook"
  | "audience"
  | "tone"
  | "look"
  | "outOfScope"
  | "tolerances"
  | "references"
  | "source";

export type DirectionBriefListField = "outOfScope" | "tolerances";

// One field of the agreed concept — prose, reviewed at the top of the page as its own feedback
// part. The two standing-verdict fields are list-valued, so `field` discriminates the two shapes. A
// prose field the author left out is absent rather than empty; a list field is always here, empty
// included, so a reviewer can ask for an entry the piece does not have yet.
export type DirectionBriefFieldInfo = DirectionPartInfo &
  (
    | {
        field: Exclude<DirectionBriefField, DirectionBriefListField | "references" | "source">;
        text: string;
      }
    | { field: DirectionBriefListField; items: string[] }
    | { field: "references"; references: BriefReferenceInfo[] }
    | { field: "source"; source: BriefSourceInfo }
  );

// The original the piece is adapted from: the span by its chapter headings, and the adaptation
// map's summary.
export interface BriefSourceInfo {
  span: string;
  keep: string[];
  drop: string[];
}

// A clip a human brought as "make it like this": what the piece takes from it and refuses of it, and
// the sheets of its study (`konte study clip`) where one was made — empty where none was.
export interface BriefReferenceInfo {
  clip: string;
  link: string | null;
  variant: string;
  avoid: string;
  sheets: string[];
}

// One machine-checked policy field — the canvas, the typesetting, the song — reviewed as its own
// feedback part below the brief. Structured rather than pre-formatted so the UI owns the labels and
// glosses (as it does for the brief): `format` is the canvas, `lang` the BCP-47 language tag the
// compositions render under, `fonts` the families they are set in, `song` the reference it is cut to.
export type DirectionPolicyFieldInfo = DirectionPartInfo &
  (
    | {
        field: "format";
        aspects: string[];
        fps: number;
        // The DERIVED working canvas. The author states `megapixels` and `delivery`; showing what
        // those resolved to is the only place the number every stage generates at is visible.
        base: { width: number; height: number };
        megapixels: number;
        delivery: { width: number; height: number };
      }
    | { field: "lang"; lang: string }
    | { field: "fonts"; fonts: string[] }
    | { field: "song"; song: string }
  );

// A finding a `waivers` entry has cleared: what was flagged, plus the reason it was signed off.
// Reviewable in its own right — the human may disagree with the waiver, so it takes feedback.
//
// Only *waived* findings cross the wire. An unwaived one blocks generation until the author clears
// it, so it is the author's problem, not the reviewer's: showing it would ask a person to arbitrate
// a rule they cannot read about a state that cannot survive.
export interface DirectionWaiverInfo extends DirectionPartInfo {
  code: string;
  subject: string | null;
  message: string;
  text: FindingText | null;
  reason: string;
}

// A media-less review of the direction: what the piece aims for, every shot (and long-form
// act), the characters, the rules the author waived, and how much of it a human has signed off
// (`sections`). One Accept, plus per-part feedback.
export interface DirectionPreviewState {
  mode: "direction-preview";
  pleasure: DirectionPleasureInfo;
  directionHash: string;
  // Every section, including the ones this direction has no content for — the page renders a box only
  // when it has rows, so an entry with no box is simply never read.
  sections: Record<DirectionSection, DirectionSectionStatus>;
  // The page's one Accept: whether there is anything it can sign, and whether all of it is.
  accept: { available: boolean; standing: boolean };
  // One entry per prose field the author filled in, plus both list fields — always, empty included.
  brief: DirectionBriefFieldInfo[];
  // The policy fields (format, lang, fonts, and the song where declared), each reviewed on
  // its own.
  policy: DirectionPolicyFieldInfo[];
  // On a direction cut to a song, the meter its read take plays in, which a shot's beats are shown
  // in bars by — null while no take is read; null without a song.
  song: { beatsPerBar: number | null } | null;
  // Absent when the direction declares no lyrics.
  lyrics?: DirectionLyricsInfo;
  sequence: DirectionPartInfo;
  characters: DirectionCharacterInfo[];
  // Absent when the direction casts none. Reviewed inside the Characters box.
  narrator?: DirectionVoiceInfo;
  props: DirectionPropInfo[];
  locations: DirectionLocationInfo[];
  setups: DirectionSetupInfo[];
  waivers: DirectionWaiverInfo[];
  handoffSummary?: string;
  kind: "flat" | "sequenced";
  shots?: DirectionShotInfo[];
  sequences?: DirectionSequenceInfo[];
}

export type PreviewState = ReelPreviewState | ReferencePreviewState | DirectionPreviewState;

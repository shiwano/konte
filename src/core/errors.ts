export type KonteErrorCode =
  | "INVALID_ADDRESS"
  | "ADDRESS_NOT_FOUND"
  | "LOAD_FAILED"
  | "VALIDATION_FAILED"
  | "CYCLE_DETECTED"
  | "INVALID_REFERENCE"
  | "INVALID_REFERENCE_DEPENDENCY"
  | "DOWNLOAD_FAILED"
  // A downloaded managed-tool artifact does not match its pinned SHA-256.
  | "CHECKSUM_MISMATCH"
  // A managed-tool URL with no entry in the checksum manifest — a bumped pin or a new platform.
  | "CHECKSUM_UNKNOWN"
  | "STATE_NOT_FOUND"
  | "STATE_ALREADY_EXISTS"
  | "STATE_WRITE_FAILED"
  | "STATE_READ_FAILED"
  | "VARIANT_NOT_FOUND"
  // An absent variant: in state, but its media is not in this checkout (git never tracked it).
  | "VARIANT_ABSENT"
  | "VARIANT_NOT_ACCEPTED"
  // `konte dismiss` was pointed at the accepted take.
  | "VARIANT_ACCEPTED"
  // `konte dismiss --off` was pointed at a take carrying no dismissal to lift.
  | "VARIANT_NOT_DISMISSED"
  // A take handed to a command that only takes review candidates (see variant-lineage).
  | "VARIANT_NOT_REVIEWABLE"
  | "VARIANT_AMBIGUOUS"
  // `konte vouch` was pointed at a shot whose tail is not silent.
  | "TAIL_NOT_SILENT"
  // Several targets handed to one command that cannot be decided together — two takes of one
  // address, or a target decided only on its own.
  | "TARGETS_CONFLICT"
  // `konte rename` onto an address already holding takes.
  | "RENAME_TARGET_TAKEN"
  // `konte rename` of an address a job is still making a take for.
  | "RENAME_JOB_ACTIVE"
  | "ASSET_NOT_FOUND"
  | "ADAPTER_NOT_FOUND"
  // `assigned.<use>` read with no adapter assigned to the use.
  | "ADAPTER_NOT_ASSIGNED"
  | "GENERATION_FAILED"
  | "SUBMISSION_UNCONFIRMED"
  | "JOB_NOT_FOUND"
  | "COMFYUI_ERROR"
  | "COMFYUI_JOB_GONE"
  | "COMFYUI_JOB_ORPHANED"
  | "COMFYUI_UNAVAILABLE"
  | "COMFYUI_UNAUTHORIZED"
  | "COMFYUI_WS_UNAVAILABLE"
  | "COMFYUI_MANAGER_UNAVAILABLE"
  | "COMFY_NODE_RESTART_REQUIRED"
  // A Comfy API / Comfy Cloud request failed for a reason none of the codes below names.
  | "COMFY_API_ERROR"
  // The account's Comfy API beta is not enabled (403 FEATURE_NOT_ENABLED).
  | "COMFY_API_NOT_ENABLED"
  // 401/403 from a Comfy API layer: COMFY_API_KEY was rejected.
  | "COMFY_API_UNAUTHORIZED"
  // A release could not be built: a model the builder cannot fetch, or `deployable: false`.
  | "COMFY_API_RELEASE_FAILED"
  // A model whose URL carries a credential, which a Build definition would keep.
  | "COMFY_API_AUTHENTICATED_MODEL"
  // 402 PAYMENT_REQUIRED from the Comfy API.
  | "COMFY_API_INSUFFICIENT_CREDITS"
  // A submit whose job was cancelled while it was being prepared (uploads, a 429 backoff); nothing
  // was sent.
  | "SUBMIT_CANCELLED"
  // A Comfy API deployment with no Build of its current adapters, or no ready deployment of that
  // Build's release.
  | "COMFY_API_DEPLOYMENT_NOT_READY"
  // The worker a `konte job run` started to run the jobs kept exiting.
  | "JOB_RUNNER_EXITED"
  // `konte job worker` run without the process that spawns it over IPC.
  | "WORKER_UNSUPERVISED"
  // Comfy Cloud's node or model index could not be read, so whether an adapter runs there is
  // unknown.
  | "COMFY_CLOUD_UNAVAILABLE"
  | "MISSING_TOKEN"
  | "WORKFLOW_NOT_FOUND"
  | "WORKFLOW_INVALID"
  | "INVALID_ASSET_TYPE"
  | "MISSING_REQUIRED_INPUT"
  // A set of inputs each individually well-typed that the adapter rejects together — a constraint
  // only the model knows, checked by the adapter's own `validators`. MISSING_REQUIRED_INPUT's
  // counterpart for what konte's schema cannot express.
  | "INVALID_ADAPTER_INPUT"
  // An adapter was declared outside the sites its `allowedIn` names.
  | "ADAPTER_OUT_OF_SCOPE"
  | "DELIVERY_NOT_REROLLABLE"
  // A reroll was pointed at a deterministic asset: the same inputs give the same output, so there
  // is no alternative to pick. `generate` is what re-bakes one.
  | "DETERMINISTIC_NOT_REROLLABLE"
  // A `dismiss` was pointed at a deterministic asset: it has one outcome, so there is no other take
  // to decide for. The correction is an edit to its definition.
  | "DETERMINISTIC_NOT_DISMISSABLE"
  | "PATCH_NOT_FOUND"
  | "PATCH_ALREADY_EXISTS"
  | "PATCH_ALREADY_APPLYING"
  | "PATCH_SOURCE_MISSING"
  // A patch's source is an absent variant (see VARIANT_ABSENT).
  | "PATCH_SOURCE_ABSENT"
  | "PATCH_SOURCE_NOT_READY"
  | "PATCH_INVALID"
  | "PATCH_TARGET_INVALID"
  | "DEPENDENCY_NOT_RESOLVED"
  | "DEPENDENCY_DEAD"
  | "JOB_NOT_CANCELLABLE"
  | "LOG_NOT_FOUND"
  | "RENDER_PLAN_FAILED"
  | "FFMPEG_ERROR"
  | "FFMPEG_NOT_FOUND"
  | "SHOT_NOT_FOUND"
  | "NO_RENDERABLE_ASSET"
  | "NO_EXPORT_FOUND"
  | "UNACCEPTED_ASSETS"
  | "PENDING_SHOTS"
  // `konte export video` while video.tsx leaves `thumbnail` out.
  | "THUMBNAIL_UNDECIDED"
  // A rendition's `maxMegabytes` cannot hold the cut, or no pass fit under it.
  | "RENDITION_TOO_SMALL"
  | "INVALID_TIMECODE"
  | "HYPERFRAMES_NOT_FOUND"
  | "HYPERFRAMES_ERROR"
  | "SRT_PARSE_ERROR"
  | "CHROMIUM_SETUP_FAILED"
  | "TSC_SETUP_FAILED"
  | "TYPE_CHECK_FAILED"
  | "DIRECTION_LANG_INVALID"
  // A spend that a finding or an unaccepted upstream holds — each named on its own line, a finding
  // by its code or waiver key.
  | "SPEND_HELD"
  // A review or an accept that a finding holds.
  | "REVIEW_HELD"
  // `konte preview video` while `konte generate video` would still submit work.
  | "GENERATION_UNSUBMITTED"
  // `konte accept --off` was pointed at a direction part carrying no sign-off to clear. The variant
  // path's VARIANT_NOT_ACCEPTED, for the stage that has no variants.
  | "DIRECTION_PART_NOT_ACCEPTED"
  // A direction review's accept of a direction that changed since its page loaded it.
  | "DIRECTION_CHANGED"
  // `konte accept` named the flow of a direction with no shots yet.
  | "DIRECTION_SHOTS_UNWRITTEN"
  // `konte accept` named a direction part that takes notes and no sign-off (the brief).
  | "DIRECTION_PART_UNSIGNED"
  // A developed animatic shot whose composition declares no `<Panel>`. A board shot IS its
  // keyframes; a plain `<Image>` is a layer.
  | "PANEL_REQUIRED"
  // A composition rendering a second `<Cutin>`, or one nested in another: a shot has one cutin frame.
  | "CUTIN_INVALID"
  // An `animatic.tsx` `plates` block that does not file its plates by roster id — a key naming no
  // declared setup, or an asset declared there and not returned as one.
  | "INVALID_PLATE"
  // A `reference.tsx` `views` block that does not file its images by location and view — a key naming
  // no declared location or no view it declares, or a handle declared outside `views`.
  | "INVALID_VIEW"
  // A `respell()` that names no line the direction wrote, or that hands over a blank spelling.
  | "INVALID_RESPELL"
  // A lyric line the song asset's words do not carry, in the direction's spelling or a respell().
  | "LYRICS_NOT_SUNG"
  // An accept of a song take with a lyric line placed neither by the reading nor by a person.
  | "SONG_LINES_UNPLACED"
  // A shot's seconds asked of a piece cut to its song while no take of the song has been read.
  | "SONG_UNREAD"
  // The song `policy.song` names played a second time over the bed konte lays: a soundtrack
  // of it, a board stem holding it placed with `<Audio>`, or a take cut to it placed with
  // `<Audio>` or `<Video hasAudio>`.
  | "SONG_DOUBLED"
  // An adapter's `stem` input written on a video shot of a piece cut to its song, where konte fills
  // it with the board's `#songStem`.
  | "SONG_STEM_OVERRIDDEN"
  // A `<Video>` of a take cut to the song whose window konte cannot fill: a `mediaStart` or a
  // `playbackRate` written on it, or a place on the song before the take starts.
  | "SONG_WINDOW_INVALID"
  // A script-line `<Subtitle>` entry naming a line the direction does not give, words the line does not
  // say, or pauses its take does not hold.
  | "SUBTITLE_LINE_INVALID"
  | "DUCK_INVALID"
  // A board shot with a line mixed apart from its `#stem` (narration, or a character its frame does
  // not hold) that no readable take carries, and a recording konte reads no words from beside it:
  // that recording may be the line or a sound in the frame, and the two go to different stems. Or
  // one take saying lines of two stems.
  | "CUE_UNATTRIBUTED"
  // An `animatic` that is not one: a `<Video>` inside it (a surface to draw motion on would route
  // around the gate), a top level that is not a `<Composition>`, a name it and the `build` both
  // declare, a `.stem` / `.narrationStem` / `.offFrameStem` reference when there is none, a
  // `.narrationStem` / `.offFrameStem` placed anywhere but an `<Audio>`, or `animatic.shot()`
  // called outside a build.
  | "ANIMATIC_INVALID"
  // An `<Animate script>` whose source cannot be embedded. It is serialized and wrapped as
  // `(<source>)(…)`, so a form that is not a standalone expression leaves the whole <script>
  // unparseable — nothing in it runs, the timeline registration included. Also one outside a
  // `jsxVideo` that runs its own clock (requestAnimationFrame, setInterval).
  | "ANIMATE_SCRIPT_INVALID"
  // An `<Animate data>` value JSON would drop or rewrite — the script would read null or a missing key.
  | "ANIMATE_DATA_INVALID"
  // An animatic cue that ends past the shot it sounds over. The stem is clamped to the shot, so the
  // tail is cut — a line lost mid-word, with nothing to show for it until the mix is heard. Read
  // from the declared clip length, so it is refused before the take is paid for.
  | "CUE_OVERRUNS_SHOT"
  // An animatic cue whose clip konte sized from the words and had to narrow to under half of what
  // the words take to say, lead-in aside, to fit the window after its start. The take comes back
  // rushed or clipped.
  | "CUE_WINDOW_TOO_SHORT"
  // A `volume` outside 0–MAX_AUDIO_GAIN on an <Audio>, <Video> or soundtrack().
  // The preview would clamp it and the mux would not, so it is refused before either sees it.
  | "AUDIO_GAIN_INVALID"
  // A `<Video playbackRate>` outside the bounds the render clamps to.
  | "PLAYBACK_RATE_INVALID"
  // An `audioRetime` whose target `duration` moves the take further than a voice carries unheard,
  // with no `waiver` declared.
  | "RETIME_RATE_EXCEEDED"
  | "FONT_FAMILY_INVALID"
  // A take one stage consumes from another that its own stage's review never shows.
  | "UPSTREAM_UNPLACED"
  | "BACKEND_NOT_CONFIGURED"
  // A `ggen.components` key no built-in ggen adapter's operation takes.
  | "GGEN_COMPONENTS_UNUSED"
  | "DELIVERY_UPSCALE_REQUIRED"
  | "NOT_A_KONTE_WORKSPACE"
  | "WORKSPACE_ALREADY_EXISTS"
  | "INVALID_AGENT_SETTINGS"
  // The workspace's managed files are not the ones this konte writes.
  | "WORKSPACE_SETUP_REQUIRED"
  // The workspace's `konte.version` names a newer konte than the one running.
  | "KONTE_OUTDATED"
  | "VIDEO_NOT_SELECTED"
  | "VIDEO_NOT_FOUND"
  | "VIDEO_ALREADY_EXISTS"
  | "VIDEO_COPY_FAILED"
  | "INVALID_VIDEO_NAME"
  | "WORKFLOW_IMPORT_FAILED"
  | "FAL_ERROR"
  | "FAL_UNAVAILABLE"
  // 401/403 from fal.ai: FAL_KEY was rejected.
  | "FAL_UNAUTHORIZED"
  | "FAL_UPLOAD_FAILED"
  | "GGEN_ERROR"
  | "GIT_ERROR"
  | "LOCK_TIMEOUT"
  | "COMPOSITION_BUILD_FAILED"
  | "FRAME_CAPTURE_FAILED"
  | "FFMPEG_SETUP_FAILED"
  | "FFPROBE_NOT_FOUND"
  | "FFPROBE_ERROR"
  | "FFPROBE_SETUP_FAILED"
  | "ANIMATIC_NOT_FOUND"
  | "REFERENCE_NOT_FOUND"
  | "ANIMATIC_LOAD_FAILED"
  | "CROSS_STAGE_REFERENCE_ERROR"
  | "FEEDBACK_NOT_FOUND"
  | "FEEDBACK_READ_FAILED"
  | "FEEDBACK_WRITE_FAILED"
  | "REVIEW_NOT_FOUND"
  | "EXPORT_FAILED"
  | "INVALID_CWD"
  | "INVALID_OPTION"
  // One argument of a variadic list holding several whitespace-separated values.
  | "JOINED_ARGUMENTS"
  | "PORT_IN_USE"
  | "CLOUDFLARED_SETUP_FAILED"
  // The managed sherpa-onnx source separator or its spleeter model could not be provisioned.
  | "SHERPA_SETUP_FAILED"
  // The managed Beat This! model could not be provisioned.
  | "BEAT_THIS_SETUP_FAILED"
  // The managed MoGe model, which reads a picture's depth for `imageLayout`, could not be provisioned.
  | "MOGE_SETUP_FAILED"
  // The managed IPADIC, which reads a Japanese line's pronunciation, could not be provisioned.
  | "IPADIC_SETUP_FAILED"
  | "TUNNEL_FAILED"
  // A page server's refusal of a request, or its failure to serve one.
  | "INVALID_REQUEST"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "PIN_REQUIRED"
  | "SESSION_REQUIRED"
  | "WS_UPGRADE_FAILED"
  | "PAGE_SHUTTING_DOWN"
  | "INTERNAL_ERROR"
  // `konte study clip` was handed a file running past the 30 minutes it reads.
  | "CLIP_TOO_LONG"
  // `konte study clip` was handed a file that is missing or holds no picture ffprobe can read.
  | "CLIP_UNREADABLE"
  // `konte study clip` could not download the URL it was handed, or the URL is a page it cannot read.
  | "CLIP_DOWNLOAD_FAILED"
  // A source's original is missing, or is no file its kind reads.
  | "SOURCE_UNREADABLE"
  // A comic whose binding neither ComicInfo.xml nor the PDF states, studied without `--binding`.
  | "COMIC_BINDING_UNKNOWN"
  | "CONFIG_UNREADABLE"
  | "CREDENTIALS_UNREADABLE"
  | "CONFIRMATION_REQUIRED"
  | "INVALID_TEMPLATE"
  | "TEMPLATE_REQUIRED"
  | "TEMPLATE_SYNC_FAILED";

/** The body of a page server's non-2xx JSON answer. */
export interface ErrorResponseBody {
  error: string;
  code: KonteErrorCode;
}

export class KonteError extends Error {
  readonly code: KonteErrorCode;
  readonly headline: string;
  readonly items: readonly string[];
  /**
   * `headline` is one line that states the count and where to fix it; `items` are the lines
   * listed under it. The CLI prints both on one line.
   */
  constructor(code: KonteErrorCode, headline: string, items: readonly string[] = []) {
    super(items.length > 0 ? `${headline}:\n${items.join("\n")}` : headline);
    this.name = "KonteError";
    this.code = code;
    this.headline = headline;
    this.items = items;
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  // An event rejected as-is — a WebSocket's ErrorEvent — stringifies to `[object ErrorEvent]`.
  if (typeof err === "object" && err !== null && "message" in err) {
    if (typeof err.message === "string") return err.message;
  }
  return String(err);
}

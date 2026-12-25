import { execFileSync } from "node:child_process";
import { loadAdapterCatalog } from "../src/core/adapter-catalog.js";
import { adapterGuides, GUIDE_SPECIFIER_PREFIX } from "../src/core/dsl/adapter.js";

// Guards the *chain-level* token load of what an agent reads: per journey,
// every file it loads end to end while doing its job. Each file can pass its
// per-file budget (skills:check) while the journey as a whole crowds out the
// context — this is the check for that.
//
// Two families, each charged its own always-loaded `AGENTS.md` (`CLAUDE.md` is
// the `@AGENTS.md` pointer). DEV prints first and SHIPPED last, so the numbers
// left on screen are the ones that reach users.
//
// SHIPPED — what a user's agent loads in their konte project.
// - `video` — the template skills loaded driving one video from reference →
//   animatic → video → export, then revising it. The chain is the fixed,
//   always-loaded set; the adapter guides it reads on the way are budgeted per
//   adapter (ADAPTER below), not listed.
//   `story.md` stands for whichever form reference scenario-guide routes to,
//   bar persuasion.md, which has its own journey.
// - `music-video` — the `video` chain for a mood piece cut to a song.
// - `adaptation` — the `video` chain for a piece adapted from a source, plus adaptation.md.
// - `persuasion` — the `video` chain with persuasion.md in place of story.md.
// - `konte-direction-critic` / `konte-prompt-critic` — a subagent contract, loaded whole
//   on every spawn. Its "Read only this" rules bar skills and records, so
//   contract plus `AGENTS.md` is the whole fixed load; what it reads (the
//   direction, a stage file) is the variable part, in its own fresh context.
//
// ADAPTER — one journey per adapter that ships a guide: its `meta.guide` chain,
// the files `konte adapter show` names, read in order. The chain is derived
// from the adapter itself; only the budget is written here. Every bundled guide
// must be named by an adapter.
//
// LANGUAGE — one journey per `policy.lang` with a notation reference: the file
// a piece in that language reads on top of whichever form's chain it follows.
//
// CONFIG — config-guide, read on top of whichever form's chain it follows, by a workspace whose
// backends need setting up. ggen on a local GPU large enough never opens it.
//
// DEV — what an agent working *on* konte loads, charged this repo's own
// `AGENTS.md`. One journey per kind of maintenance task, so the guides a task
// really opens together are budgeted together. Every dev skill must belong to
// at least one (enforced below) — an orphan is a guide nothing routes to.
//
// A budget may only be raised when its journey gains a genuinely new concept
// the agent has to learn, or when a human has been told why and agreed to the
// raise. Nothing else earns one: rewording, examples, sharper explanations of
// what is already there all have to fit by trimming prose elsewhere. Append every
// raise to the budget log below in the same `<journey> old → new: <the new concept>`
// form, one or two lines — a raise with no entry here is a regression that
// passed. A cut is logged the same way and drops that journey's older entries.
//
// Budget log:
// - config (new, 2,400): setting up the backends a piece needs.
// - adaptation 36,700 → 36,750, persuasion 35,950 → 36,000: `panel-unposed` — a character no figure
//   stands in for, declared `figure: false`.
// - adaptation 36,450 → 36,700, persuasion 35,700 → 35,950: a keyframe drawn over a layout with its
//   people posed in it, from the frame its plate is laid out from.
// - imageLayout 1,500 → 2,550: `figures` — the people in a layout, and where a note on their pose goes.
// - dev-render 10,900 → 11,000: the pages' languages — a page string as a dictionary entry, a
//   direction finding's message composed from it.
// - konte-prompt-critic 4,050 → 4,150: `turbo-misfit` — the take's turbo side against the conditions
//   its adapter guide sets.
// - adaptation 36,400 → 36,450, persuasion 35,650 → 35,700 (agreed by a human): an element on both
//   sides of a graphic shot's boundary kept in place, a shot picking up the last one's final frame.
// - persuasion (new, 35,650): the `video` chain for a persuasion piece, persuasion.md read in
//   place of story.md.
// - adaptation 36,350 → 36,400 (agreed by a human): a real product, logo, currency, landmark or
//   person found as a file before it is ever generated.
// - dev-render 10,850 → 10,900 (agreed by a human): code marked SUNSET with the version it is
//   removed in.
// - adaptation 36,300 → 36,350 (agreed by a human): a prompt revised by a whole rewrite, never naming
//   the defect it fixes.
// - konte-prompt-critic 4,000 → 4,050, konte-animatic-critic 3,900 → 4,000, konte-staging-critic
//   2,500 → 2,600, konte-video-critic 2,900 → 3,000, adaptation 36,200 → 36,300 (agreed by a human):
//   a guide a skill or a command names for a step, read whole before that step.
// - konte-prompt-critic 3,950 → 4,000, konte-animatic-critic 3,850 → 3,900 (agreed by a human): a
//   character's size against a recurring object, measured on the body.
// - lang-ja (new, 650): how a Japanese `script` line is written for a speech model.
// - adaptation 36,150 → 36,200 (agreed by a human): `<Screen>`, a layer warped onto a surface the
//   frame shows at an angle.
// - konte-video-critic 2,850 → 2,900 (agreed by a human): a shot cut back to its setup across a
//   cutaway read against the out frame of the shot it returns to.
// - ggenMinimaxH3R2v 5,350 → 5,400 (agreed by a human): which shot starts on `useTurbo`, and when
//   a retake turns it off.
// - konte-direction-critic 4,100 → 4,200 (agreed by a human): `lost-keep` — a `brief.source.keep`
//   item the viewer read cannot recover.
// - konte-source-reader (new, 2,350): the part of a source the human named, found, written down
//   as its chunks' digests and reviewed.
// - adaptation (new, 36,150): the `video` chain adapting a source — the digest read off subagents,
//   the adaptation map and `brief.source`.
// - adapter journeys (new): each adapter's `meta.guide` chain at its measured load.
// - dev-release 3,700 → 3,800 (agreed by a human): bringing the seeded `comfyVersion` up to
//   ComfyUI's latest release before the version commit.
// - konte-animatic-critic 3,800 → 3,850 (agreed by a human): `fabricated-ui`, a real product's
//   screen showing what it never displays, and `composition` as the surface of its fix.
// - dev-demo-ui (new, 4,400): syncing konte-demo's review-UI rebuilds with konte's pages.
// - dev-session-analysis (new, 8,450): the CLI friction a session hit, and the video's quality read
//   from its review records.
// - konte-source-reader 2,350 → 2,450 (agreed by a human): a comic's `pages`, every panel's
//   picture and text transcribed.
// - konte-direction-critic 4,050 → 4,100, konte-animatic-critic 3,750 → 3,800, konte-staging-critic
//   2,450 → 2,500 (agreed by a human): the workspace AGENTS.md's acceptance cascading across stages.
// - video 35,750 → 36,100, music-video 37,350 → 37,700, konte-direction-critic 3,950 → 4,050,
//   konte-animatic-critic 3,600 → 3,750, konte-video-critic 2,700 → 2,850, dev-direction 17,100 →
//   17,200, dev-render 10,800 → 10,850 (agreed by a human): the coverage shot — one take the model
//   cuts inside, boarded on its opening frame and rehearsed on a turbo take before the full one.
// - video 35,700 → 35,750, music-video 37,300 → 37,350 (agreed by a human): the piece's motion
//   grammar written once where every shot reads it.
// - video 35,600 → 35,700, music-video 37,200 → 37,300 (agreed by a human): when a long take is
//   the cut — a beat or event living on uncut time held on one setup with `join: "continuous"`.
// - dev-render 10,750 → 10,800 (agreed by a human): what it held over budget.
// - video 35,400 → 35,600, music-video 37,000 → 37,200 (agreed by a human): motion beats chained
//   on the last one's landing, a camera move written as a path, figures in contact told apart by one
//   visible axis.
// - video 35,350 → 35,400, music-video 36,950 → 37,000: a panel's role — a frame's only panel is its
//   key, the moment the shot reads, handed to the video as a reference.
// - video 38,750 → 35,350, music-video 39,800 → 36,950 (agreed by a human): cut to the measured
//   load (35,324 / 36,906) — one owner for the critic spawn rules and a panel's movement, no
//   per-prompt reread of staging-guide, no rule a type or a refusal's own message already states.
// - konte-animatic-critic 3,550 → 3,600 (agreed by a human): `plate` as the surface of a fix no
//   redrawn panel carries.
// - konte-prompt-critic 3,800 → 3,950, konte-animatic-critic 3,500 → 3,550 (agreed by a human): a
//   declared `join` read above each prompt and on the board, the `reference-contradicted` axis.
// - dev-direction 16,800 → 17,100, dev-render 10,600 → 10,750 (agreed by a human): what both held
//   over budget once the draft take's raise was taken back.
// - konte-video-critic (new, 2,700): each motion take against its shot's action, the board's
//   movement, the panels it was built on and the boundary into it.
// - dev-adapter 7,550 → 7,600, dev-direction 16,750 → 16,800, dev-render 10,550 → 10,600 (agreed
//   by a human): comfy routing to Comfy Cloud and Comfy API deployments, `arch-comfy-api-guide`.
// - dev-comfy-api (new, 5,700): the routing and deployment lifecycle guide.
// - dev-direction 16,650 → 16,750 (agreed by a human): a take's song reading kept in `song.json`
//   beside it, hashed in the variant's `song`.
// - dev-render 10,450 → 10,550 (agreed by a human): `#songStem`, what a motion model hears of the
//   song, and the adapter `stem` input konte fills with it.
// - konte-prompt-critic 3,750 → 3,800, konte-animatic-critic 3,450 → 3,500 (agreed by a human): the
//   workspace AGENTS.md's acceptance cascading only within a stage.
// - dev-direction 16,600 → 16,650, dev-render 10,350 → 10,450 (agreed by a human): the song bed,
//   the song span in a board stem and the take window it derives, `song-overrun`.
// - dev-release (new, 3,700): cutting a release.
// - every dev journey +200 (agreed by a human): AGENTS.md's Commits — the commit message format.
// - dev-render 10,050 → 10,150 (agreed by a human): source gain adjustments in arch-audio-guide;
//   submission uncertainty and resumable result retrieval in arch-jobs-guide.
// - dev-skills 10,250 → 11,900: Codex rollout analysis.
// - dev-direction 16,350 → 16,400 (agreed by a human): `join-impossible` is a compile error at the
//   `join` position (`ConstrainJoin` / `ConstrainCutinJoin`).
// - dev-direction 16,100 → 16,350, dev-render 10,000 → 10,050 (agreed by a human): a long take's
//   seam is one frame, the opening keyframe of the `join: "continuous"` shot (`join-unpinned`).
// - dev-comfy 9,900 → 9,950, dev-direction 15,400 → 16,100, dev-render 9,900 → 10,000,
//   dev-templates 5,950 → 6,000, dev-patch 8,500 → 8,550 (agreed by a human): the landmark
//   reference `animatic:landmark.<id>`, in AGENTS.md.
// - konte-prompt-critic 3,500 → 3,750: `landed-opening` — whether the shot's change is still ahead
//   of its opening keyframe.
// - every dev journey +350 (agreed by a human): AGENTS.md's Design Policy.
// - konte-direction-critic 3,050 → 3,950 (partly agreed by a human): the prompt check's roster
//   axis, figures no roster holds, reading `lineup` / `timeJump`, undivided motion, the declared
//   set, `join`.
// - konte-prompt-critic 2,650 → 3,500: spoken-line notation, a body's own left and right, the
//   `lineup` line, the occupied plate, the declared set.
// - konte-animatic-critic (new, 3,300) → 3,450: a viewer's read of one board sequence; the declared
//   set.
// - konte-staging-critic (new, 2,450): how one staging pass's panel prompts compose their frames.

const WORKSPACE = "src/cli/templates/workspace";
const SKILLS = `${WORKSPACE}/dot.agents/skills`;
const GUIDES = `${WORKSPACE}/dot.konte/guides`;
const AGENTS = "src/cli/templates/agents";
const DEV = ".agents/skills";

const ALWAYS = [`${WORKSPACE}/CLAUDE.md`, `${WORKSPACE}/AGENTS.md`];
const HOUSE_RULES = `${WORKSPACE}/HOUSE_RULES.md`;
const DEV_ALWAYS = ["CLAUDE.md", "AGENTS.md"];

const VIDEO_FILES = [
  ...ALWAYS,
  HOUSE_RULES,
  `${SKILLS}/konte-checkin/SKILL.md`,
  `${SKILLS}/drafting-playbook/SKILL.md`,
  `${SKILLS}/layout-guide/SKILL.md`,
  `${SKILLS}/production-guide/SKILL.md`,
  `${SKILLS}/scenario-guide/SKILL.md`,
  `${SKILLS}/scenario-guide/references/story.md`,
  `${SKILLS}/direction-guide/SKILL.md`,
  `${SKILLS}/direction-guide/references/rosters.md`,
  `${SKILLS}/direction-guide/references/camera.md`,
  `${SKILLS}/direction-guide/references/lineup.md`,
  `${SKILLS}/direction-guide/references/lenses.md`,
  `${SKILLS}/direction-guide/references/skeleton.md`,
  `${SKILLS}/direction-guide/references/cut-idioms.md`,
  `${SKILLS}/direction-guide/references/long-form.md`,
  `${SKILLS}/staging-guide/SKILL.md`,
  `${SKILLS}/staging-guide/references/plates.md`,
  `${SKILLS}/authoring-guide/SKILL.md`,
  `${SKILLS}/authoring-guide/references/delivery.md`,
  `${SKILLS}/prompt-guide/SKILL.md`,
  `${SKILLS}/generation-loop-playbook/SKILL.md`,
  `${SKILLS}/review-guide/SKILL.md`,
  `${SKILLS}/composition-guide/SKILL.md`,
  `${SKILLS}/composition-guide/references/staging-patterns.md`,
  `${SKILLS}/composition-guide/references/motion-craft.md`,
  `${SKILLS}/composition-guide/references/audio-patterns.md`,
  `${SKILLS}/composition-guide/references/sound-design.md`,
  `${SKILLS}/export-playbook/SKILL.md`,
  `${SKILLS}/revision-playbook/SKILL.md`,
];

const SHIPPED_JOURNEYS = [
  {
    name: "konte-direction-critic",
    budget: 4_200,
    files: [...ALWAYS, `${AGENTS}/konte-direction-critic.md`],
  },
  {
    name: "konte-prompt-critic",
    budget: 4_150,
    files: [...ALWAYS, `${AGENTS}/konte-prompt-critic.md`],
  },
  {
    name: "konte-animatic-critic",
    budget: 4_000,
    files: [...ALWAYS, `${AGENTS}/konte-animatic-critic.md`],
  },
  {
    name: "konte-staging-critic",
    budget: 2_600,
    files: [...ALWAYS, `${AGENTS}/konte-staging-critic.md`],
  },
  {
    name: "konte-source-reader",
    budget: 2_450,
    files: [...ALWAYS, `${AGENTS}/konte-source-reader.md`],
  },
  {
    name: "konte-video-critic",
    budget: 3_000,
    files: [...ALWAYS, `${AGENTS}/konte-video-critic.md`],
  },
  {
    name: "video",
    budget: 36_100,
    files: VIDEO_FILES,
  },
  {
    name: "adaptation",
    budget: 36_750,
    files: [...VIDEO_FILES, `${SKILLS}/scenario-guide/references/adaptation.md`],
  },
  {
    name: "persuasion",
    budget: 36_000,
    files: VIDEO_FILES.map((file) =>
      file.endsWith("/story.md") ? `${SKILLS}/scenario-guide/references/persuasion.md` : file,
    ),
  },
  {
    name: "music-video",
    budget: 37_700,
    files: [
      ...ALWAYS,
      HOUSE_RULES,
      `${SKILLS}/konte-checkin/SKILL.md`,
      `${SKILLS}/drafting-playbook/SKILL.md`,
      `${SKILLS}/layout-guide/SKILL.md`,
      `${SKILLS}/production-guide/SKILL.md`,
      `${SKILLS}/scenario-guide/SKILL.md`,
      `${SKILLS}/scenario-guide/references/mood.md`,
      `${SKILLS}/scenario-guide/references/song.md`,
      `${SKILLS}/drafting-playbook/references/song-first.md`,
      `${SKILLS}/direction-guide/references/song.md`,
      `${SKILLS}/composition-guide/references/song.md`,
      `${SKILLS}/direction-guide/SKILL.md`,
      `${SKILLS}/direction-guide/references/rosters.md`,
      `${SKILLS}/direction-guide/references/camera.md`,
      `${SKILLS}/direction-guide/references/lineup.md`,
      `${SKILLS}/direction-guide/references/lenses.md`,
      `${SKILLS}/direction-guide/references/skeleton.md`,
      `${SKILLS}/direction-guide/references/cut-idioms.md`,
      `${SKILLS}/direction-guide/references/long-form.md`,
      `${SKILLS}/staging-guide/SKILL.md`,
      `${SKILLS}/staging-guide/references/plates.md`,
      `${SKILLS}/authoring-guide/SKILL.md`,
      `${SKILLS}/authoring-guide/references/delivery.md`,
      `${SKILLS}/prompt-guide/SKILL.md`,
      `${SKILLS}/generation-loop-playbook/SKILL.md`,
      `${SKILLS}/review-guide/SKILL.md`,
      `${SKILLS}/composition-guide/SKILL.md`,
      `${SKILLS}/composition-guide/references/staging-patterns.md`,
      `${SKILLS}/composition-guide/references/motion-craft.md`,
      `${SKILLS}/composition-guide/references/audio-patterns.md`,
      `${SKILLS}/composition-guide/references/sound-design.md`,
      `${SKILLS}/export-playbook/SKILL.md`,
      `${SKILLS}/revision-playbook/SKILL.md`,
    ],
  },
];

const DEV_JOURNEYS = [
  // Adding or auditing a hosted-model adapter: the builder rules, then the
  // model's prompt guide and input descriptions that ship with it.
  {
    name: "dev-adapter",
    budget: 7_600,
    files: [
      ...DEV_ALWAYS,
      `${DEV}/adapter-authoring/SKILL.md`,
      `${DEV}/prompt-guide-authoring/SKILL.md`,
    ],
  },
  // Re-emitting a bundled ComfyUI adapter. The dev skill @-includes the shipped
  // one whole, so the template SKILL.md and both its references are charged here.
  {
    name: "dev-comfy",
    budget: 10_150,
    files: [
      ...DEV_ALWAYS,
      `${DEV}/konte-comfy-workflow/SKILL.md`,
      `${SKILLS}/konte-comfy-workflow/SKILL.md`,
      `${SKILLS}/konte-comfy-workflow/references/rename-conventions.md`,
      `${SKILLS}/konte-comfy-workflow/references/model-downloads.md`,
      `${DEV}/prompt-guide-authoring/SKILL.md`,
    ],
  },
  // Where a comfy asset runs off a ComfyUI, and a deployment's Build.
  {
    name: "dev-comfy-api",
    budget: 5_700,
    files: [
      ...DEV_ALWAYS,
      `${DEV}/arch-comfy-api-guide/SKILL.md`,
      `${DEV}/arch-jobs-guide/SKILL.md`,
    ],
  },
  // The direction. Acceptance and comment staleness key off the same
  // part hashes, so the review guide comes along.
  {
    name: "dev-direction",
    budget: 17_200,
    files: [
      ...DEV_ALWAYS,
      `${DEV}/arch-direction-guide/SKILL.md`,
      `${DEV}/arch-direction-guide/references/cascades.md`,
      `${DEV}/arch-review-system-guide/SKILL.md`,
    ],
  },
  // The render/export path — delivery upscales run as jobs, audio is muxed in
  // the same pass, and all of it shells out to the managed ffmpeg/Chromium.
  // The animatic rides along: it is the second stem and the second composition
  // the same render plan chooses between per shot.
  {
    name: "dev-render",
    budget: 11_000,
    files: [
      ...DEV_ALWAYS,
      `${DEV}/arch-delivery-guide/SKILL.md`,
      `${DEV}/arch-jobs-guide/SKILL.md`,
      `${DEV}/arch-audio-guide/SKILL.md`,
      `${DEV}/arch-animatic-guide/SKILL.md`,
      `${DEV}/arch-managed-binaries-guide/SKILL.md`,
    ],
  },
  // Authoring konte's own knowledge files: the conventions, the quality bar,
  // and the session evidence that says whether a guide is really being read.
  {
    name: "dev-skills",
    budget: 12_100,
    files: [
      ...DEV_ALWAYS,
      `${DEV}/agents-md-guide/SKILL.md`,
      `${DEV}/template-skills-guide/SKILL.md`,
      `${DEV}/konte-prose-trim/SKILL.md`,
      `${DEV}/konte-skill-audit/SKILL.md`,
      `${DEV}/konte-claude-session-analysis/SKILL.md`,
      `${DEV}/konte-codex-session-analysis/SKILL.md`,
    ],
  },
  // Reading a production session for what to improve in konte: the transcript
  // analysis, then the video's review records as the measure of its quality.
  {
    name: "dev-session-analysis",
    budget: 8_450,
    files: [
      ...DEV_ALWAYS,
      `${DEV}/konte-claude-session-analysis/SKILL.md`,
      `${DEV}/konte-codex-session-analysis/SKILL.md`,
      `${DEV}/quality-analysis-guide/SKILL.md`,
    ],
  },
  // The init template tree — where a file goes, and the conventions for the
  // skills that ship inside it.
  {
    name: "dev-templates",
    budget: 6_200,
    files: [
      ...DEV_ALWAYS,
      `${DEV}/arch-template-system-guide/SKILL.md`,
      `${DEV}/template-skills-guide/SKILL.md`,
    ],
  },
  // Correcting a single take. The lineage decides what is reviewable, so the
  // review model comes along.
  {
    name: "dev-patch",
    budget: 8_750,
    files: [
      ...DEV_ALWAYS,
      `${DEV}/arch-patch-guide/SKILL.md`,
      `${DEV}/arch-review-system-guide/SKILL.md`,
    ],
  },
  // Review-UI work: drive the SPA offline against a fixture, against the model
  // of what a review actually stores.
  {
    name: "dev-ui",
    budget: 8_100,
    files: [...DEV_ALWAYS, `${DEV}/konte-run/SKILL.md`, `${DEV}/arch-review-system-guide/SKILL.md`],
  },
  // Adding or changing a command: scope and root resolution, and the output
  // conventions an agent acts on.
  {
    name: "dev-cli",
    budget: 4_600,
    files: [...DEV_ALWAYS, `${DEV}/arch-cli-guide/SKILL.md`],
  },
  // Cutting a release: the version commit, its tag, and the workflow that
  // publishes from it.
  {
    name: "dev-release",
    budget: 3_800,
    files: [...DEV_ALWAYS, `${DEV}/konte-release/SKILL.md`],
  },
  // Syncing konte-demo's JSX rebuilds of the review UI with konte's real pages.
  {
    name: "dev-demo-ui",
    budget: 4_400,
    files: [...DEV_ALWAYS, `${DEV}/konte-demo-ui-sync/SKILL.md`],
  },
  // Surveying konte's source for refactoring candidates into a task list.
  {
    name: "dev-refactor-survey",
    budget: 4_100,
    files: [...DEV_ALWAYS, `${DEV}/konte-refactor-survey/SKILL.md`],
  },
];

const ADAPTER_BUDGETS: Record<string, number> = {
  imageKrea2TurboT2i: 250,
  ggenAceStep: 450,
  ggenBirefnetMatte: 350,
  ggenDrama3: 650,
  ggenKrea2: 250,
  ggenMinimaxH3ImageEdit: 2_800,
  ggenMinimaxH3R2i: 2_800,
  ggenMinimaxH3R2v: 5_400,
  ggenMossImage: 500,
  ggenQwenImageEdit: 800,
  ggenRelayVsrUpscale: 550,
  ggenSeedvr2Upscale: 550,
  ggenStableAudio: 400,
  ggenYue2: 450,
  ggenZonos2: 1_150,
  falKling45: 750,
  falNanoBanana2: 200,
  falNanoBanana2Edit: 200,
  falSeedance25: 550,
  imageCrop: 650,
  imageLayout: 2_550,
  jsxImage: 1_100,
  jsxVideo: 1_550,
  videoFrame: 350,
};

const catalog = await loadAdapterCatalog(WORKSPACE);
const ADAPTER_JOURNEYS = catalog.entries
  .map((entry) => ({
    name: entry.name,
    budget: ADAPTER_BUDGETS[entry.name] ?? 0,
    files: adapterGuides(entry.meta).map((specifier) =>
      specifier.startsWith(GUIDE_SPECIFIER_PREFIX)
        ? `${GUIDES}/${specifier.slice(GUIDE_SPECIFIER_PREFIX.length)}`
        : specifier,
    ),
  }))
  .filter((journey) => journey.files.length > 0);

const LANGUAGE_JOURNEYS = [
  {
    name: "lang-ja",
    budget: 650,
    files: [`${SKILLS}/direction-guide/references/japanese-notation.md`],
  },
];

const CONFIG_JOURNEYS = [
  {
    name: "config",
    budget: 2_400,
    files: [`${SKILLS}/config-guide/SKILL.md`],
  },
];

// Shipped last on purpose: it is the family that reaches users, so it is the
// block still on screen when the check finishes.
const JOURNEYS = [
  ...DEV_JOURNEYS,
  ...ADAPTER_JOURNEYS,
  ...LANGUAGE_JOURNEYS,
  ...CONFIG_JOURNEYS,
  ...SHIPPED_JOURNEYS,
];

const out = execFileSync(
  "waza",
  [
    "--no-update-check",
    "tokens",
    "count",
    SKILLS,
    GUIDES,
    AGENTS,
    DEV,
    ...ALWAYS,
    HOUSE_RULES,
    ...DEV_ALWAYS,
  ],
  {
    encoding: "utf8",
  },
);

const tokensByFile = new Map<string, number>();
for (const line of out.split("\n")) {
  const m = line.trim().match(/^(\S+\.md)\s+(\d+)\s+\d+\s+\d+$/);
  if (m) tokensByFile.set(m[1]!, Number(m[2]));
}

let failed = false;

for (const journey of JOURNEYS) {
  process.stdout.write(`\n${journey.name}\n`);

  let total = 0;
  const missing: string[] = [];
  for (const file of journey.files) {
    const tokens = tokensByFile.get(file);
    if (tokens === undefined) {
      missing.push(file);
      continue;
    }
    total += tokens;
    const label = file
      .replace(`${SKILLS}/`, "")
      .replace(`${GUIDES}/`, "guides/")
      .replace(`${AGENTS}/`, "")
      .replace(`${WORKSPACE}/`, "")
      .replace(`${DEV}/`, "dev/");
    process.stdout.write(`${String(tokens).padStart(6)}  ${label}\n`);
  }

  if (missing.length > 0) {
    failed = true;
    process.stderr.write(
      `Journey "${journey.name}" files missing (renamed or deleted? update JOURNEYS in ${import.meta.url}):\n` +
        missing.map((f) => `  ${f}\n`).join(""),
    );
    continue;
  }

  process.stdout.write(`${String(total).padStart(6)}  total (budget ${journey.budget})\n`);
  if (total > journey.budget) {
    failed = true;
    process.stderr.write(
      `Journey "${journey.name}" over budget by ${total - journey.budget} tokens — cut or consolidate before shipping.\n`,
    );
  }
}

for (const { file, message } of catalog.errors.filter((e) => !e.message.startsWith("guide "))) {
  failed = true;
  process.stderr.write(`\nAdapter ${file} failed to load: ${message}\n`);
}

const unbudgeted = ADAPTER_JOURNEYS.filter((j) => !(j.name in ADAPTER_BUDGETS)).map((j) => j.name);
const staleBudgets = Object.keys(ADAPTER_BUDGETS).filter(
  (name) => !ADAPTER_JOURNEYS.some((j) => j.name === name),
);
for (const [label, names] of [
  ["Adapters with a guide and no budget (add to ADAPTER_BUDGETS", unbudgeted],
  ["ADAPTER_BUDGETS entries with no guided adapter (remove from ADAPTER_BUDGETS", staleBudgets],
] as const) {
  if (names.length === 0) continue;
  failed = true;
  process.stderr.write(
    `\n${label} in ${import.meta.url}):\n` + names.map((n) => `  ${n}\n`).join(""),
  );
}

// Every shipped subagent, bundled adapter guide and dev skill must sit in a
// journey, or its tokens escape this check entirely. Template skills are
// exempt: the `video` chain is one route through them, not a roster of all of
// them.
const budgeted = new Set(JOURNEYS.flatMap((j) => j.files));
for (const [label, prefix, fix] of [
  ["Shipped subagents", `${AGENTS}/`, `add one to JOURNEYS in ${import.meta.url}`],
  ["Adapter guides", `${GUIDES}/`, "name it in an adapter's `guide`, or delete it"],
  ["Dev skills", `${DEV}/`, `add one to JOURNEYS in ${import.meta.url}`],
] as const) {
  const orphans = [...tokensByFile.keys()]
    .filter((f) => f.startsWith(prefix))
    .filter((f) => !budgeted.has(f));
  if (orphans.length === 0) continue;
  failed = true;
  process.stderr.write(
    `\n${label} with no journey (${fix}):\n` + orphans.map((f) => `  ${f}\n`).join(""),
  );
}

if (failed) process.exit(1);
process.stdout.write("\nAll journeys within budget.\n");

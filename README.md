# konte

[![Tag](https://img.shields.io/github/tag/shiwano/konte.svg)](https://github.com/shiwano/konte/releases)
[![Build Status](https://github.com/shiwano/konte/actions/workflows/ci.yml/badge.svg)](https://github.com/shiwano/konte/actions/workflows/ci.yml)

**You direct. Your agent produces.**

konte treats the video as a software project, so Claude Code or Codex can run the production end to end. The agent plans the shots, drives generation, tracks every take, and carries your feedback into the next round. You discuss the idea, review the cut in your browser, and decide what changes.

https://github.com/user-attachments/assets/6e47740c-b12b-4a7e-aa88-8df246534436

<sup>Project files for this video: [konte-demo-video](https://github.com/shiwano/konte-demo-video/tree/main/videos/readme-hero).</sup>

> **Early technical preview.** Expect rough edges and breaking changes. See [Status](#status).

## Why

AI made a single clip easy. A video gets harder with every shot you add: the shots have to agree with each other, each one is generated many times, takes have to be picked, and one change ripples into its neighbors. Those are production management problems, the kind software engineering already knows how to solve.

So konte keeps the production as project files: the direction, the shots, every take, which one won, what depends on what, and your feedback. A coding agent already works with a project like that, so it can carry your idea to a finished video while you direct.

The longer argument is in [Vision](docs/VISION.md).

## How you use it

After setup, start a session with one skill:

```
> /konte-checkin   # Codex: $konte-checkin, Muse: /konte
```

The agent helps you develop a new idea or picks up an existing project where you left off, then proposes the next step.

1. **Plan.** Discuss your idea with the agent and accept the shot plan.
2. **Review shared assets.** Accept the characters, locations, and other references.
3. **Review the cut.** The agent builds a timed storyboard, then video, one sequence at a time.
4. **Revise.** Choose takes and leave comments; the agent makes the changes.
5. **Export.** When you accept the cut, the agent renders the MP4.

https://github.com/user-attachments/assets/465819b3-bd07-4ca8-901e-bb942a0d5cd1

<sup>Project files for this video: [konte-demo-video](https://github.com/shiwano/konte-demo-video/tree/main/videos/how-you-use-it).</sup>

## Quick start

**Requirements:** Claude Code, Codex or Muse. Supports macOS, Linux, and Windows (including WSL). konte needs no Node.js, Python, or other runtime installation. Generation runs on your machine by default; see [Backends](#backends) for rented and hosted options.

Create a workspace directory, then install the plugin, run setup in a chat opened there, and check in (`$` = terminal, `>` = agent chat).

### Claude Code

**1. Install** from the terminal:

```
$ claude plugin marketplace add shiwano/konte@plugin
$ claude plugin install konte@konte
```

Or in the desktop app, open **Settings → Plugins → Add marketplace → Add from a repository**, enter `shiwano/konte@plugin` as **URL**, and install **konte**.

**2. Set up** in a new chat in your workspace, then start a new chat as setup instructs:

```
> /konte:setup
```

**3. Check in** in that new chat:

```
> /konte-checkin
```

https://github.com/user-attachments/assets/18882070-7814-4f83-9862-200e86a9eb84

<sup>Project files for this video: [konte-demo-video](https://github.com/shiwano/konte-demo-video/tree/main/videos/claude-code-desktop-setup).</sup>

### Codex

**1. Install** from the terminal:

```
$ codex plugin marketplace add shiwano/konte@plugin
$ codex plugin add konte@konte
```

Or in the desktop app, open **Settings → Plugins → Add plugin marketplace**, then:

- **Source**: `shiwano/konte`
- **Git ref**: `origin/plugin`
- **Sparse paths**: leave empty

Install **konte** from the added marketplace.

**2. Set up** in a new chat in your workspace, then start a new chat as setup instructs:

```
> $konte:setup
```

**3. Check in** in that new chat:

```
> $konte-checkin
```

https://github.com/user-attachments/assets/8c183e5c-3878-4497-ab82-fcb3466faae1

<sup>Project files for this video: [konte-demo-video](https://github.com/shiwano/konte-demo-video/tree/main/videos/codex-desktop-setup).</sup>

### Muse (experimental)

**1. Install the skills** in your main chat:

```
> Save these as skills in ~/workspace/custom-skills/:
  https://raw.githubusercontent.com/shiwano/konte/main/integrations/muse/konte/SKILL.md
  https://raw.githubusercontent.com/shiwano/konte/main/integrations/muse/konte-setup/SKILL.md
```

**2. Set up** a workspace, `~/konte-workspaces/main` (`/konte-setup <name>` for another):

```
> /konte-setup
```

**3. Check in** in the same chat:

```
> /konte
```

### Uninstall

Close agent sessions using konte, then remove the **konte** plugin and its marketplace (on Muse, the `konte` and `konte-setup` skills in `~/workspace/custom-skills/`). Delete your workspace directories unless you want to keep the videos and source files.

## Backends

By default, konte generates with [ggen](https://github.com/shiwano/ggen) on your machine; no API key is needed. A backend that requires a key takes it from `konte credentials` or its environment variable.

### Open models

Each model can run somewhere different, such as images on your machine and video on a rented GPU.

| Where                            | Setup                                                                                        |
| -------------------------------- | -------------------------------------------------------------------------------------------- |
| Your machine                     | Nothing to set up. konte downloads the engine and each model's weights on first use.         |
| [Runpod](https://www.runpod.io/) | Requires a Runpod API key. Tell the agent which GPUs to rent.                                |
| Your own server                  | Run `ggen serve` there and set `ggen.url` to its URL, plus a key if the server requires one. |

Plan on 24 GB of VRAM for local video generation. Apple silicon generates video much more slowly than a CUDA GPU.

On Runpod, konte starts a Pod when a job needs one and releases it after the idle timeout. Runpod charges for the whole time the Pod runs.

### Hosted models

[fal.ai](https://fal.ai/) hosts Seedance, Nano Banana, and other models. Requires an API key; paid per generation.

### ComfyUI

- **Your own [ComfyUI](https://comfy.org/download).** Requires ComfyUI-Manager. Set `comfy.comfyui.url` to its URL, plus credentials if the server requires them. konte installs the models and nodes the workflows use.
- **[Comfy API](https://platform.comfy.org).** Requires an API key; paid per generation.

### Bring your own ComfyUI workflow

Give your agent a workflow saved from ComfyUI:

```
> /konte-comfy-workflow ~/Downloads/my-workflow.json   # Codex: $konte-comfy-workflow
```

The agent creates an adapter with typed inputs, dependencies, and a prompting guide. No API-format export is needed.

## Features

### Agent tooling

- **Validation.** konte runs more than 150 [checks](docs/FINDINGS.md) on the shot plan, prompts, and takes. A blocking finding stops generation before it costs anything.
- **Independent reviews.** Separate subagents review the shot plan, staging, prompts, storyboard, and video, each against its own [checklist](docs/CRITICS.md).
- **Inspection tools.** The agent checks its own work as contact sheets, filmstrips, waveforms, and an audio timeline.
- **Prompting guides.** Each bundled model comes with a guide the agent reads before writing a prompt.

### Sound and subtitles

- **Mixing.** konte sets dialogue, narration, ambience, music, and effects each to their own loudness, and lowers the music under speech.
- **Timing.** A sound effect plays exactly on its cue. A voice take or video clip changes speed without changing pitch.
- **Dialogue checks.** konte transcribes each voice take with [Qwen3-ASR](https://huggingface.co/Qwen/Qwen3-ASR-1.7B) and flags words that are missing, changed, or cut off. Japanese lines are compared by reading.
- **Subtitle timing.** Subtitles follow the spoken line and keep the script's spelling, even when the speech model needs a phonetic one.
- **Beat detection.** konte finds the song's beats with [Beat This!](https://github.com/CPJKU/beat_this), and the agent times cuts to them.
- **Lyric alignment.** konte separates the vocals with [HTDemucs](https://github.com/facebookresearch/demucs) and finds where each line is sung.
- **Song assembly.** konte joins a song generated in sections into one track.

### Compositing

- **Chroma key, inserts, and cut-ins.** konte removes a solid backdrop, fits footage onto a screen or sign in perspective, and plays a second camera angle in a corner of the shot.
- **Graphics.** The agent writes title cards, motion graphics, and overlays in JSX, animated with GSAP and styled with Tailwind.
- **Thumbnails.** The thumbnail is a frame of the cut, with optional graphics on top.

### Image and video

- **Camera angles.** konte estimates a location's depth with [Depth Anything 3](https://github.com/ByteDance-Seed/Depth-Anything-3) and renders a rough view from another angle. The agent stands plain 3D blocks where the picture shows nothing. An image model uses that view as a reference.
- **Long takes.** The agent continues a take from its last frame to run past a model's maximum duration.
- **Upscaling.** Export upscales each video layer, or the finished frame, to the delivery resolution.
- **Local edits.** Crop, resize, and trim run locally with ffmpeg. The agent can also patch a single take instead of regenerating it.

### Adaptation and reference

- **Adaptation.** Give your agent a novel (`.txt`, `.md`, `.epub`), a comic (page images, `.cbz`, `.pdf`, `.zip`), or a film to adapt.
- **Reference analysis.** Give your agent a video file or URL to match. konte reads its cuts, look, music tempo, and voice.

## What the agent writes

The agent writes four TypeScript files per video. They stay in code so they can be diffed, reviewed, and checked before money is spent. konte checks types, the shot plan, and dependencies before generation.

| File            | What it describes                                                |
| --------------- | ---------------------------------------------------------------- |
| `direction.ts`  | The shot plan, timing, characters, locations, and camera setups. |
| `reference.tsx` | Shared assets such as character references and music.            |
| `animatic.tsx`  | The timed storyboard, including still images and dialogue.       |
| `video.tsx`     | The final shots, sound, subtitles, and overlays.                 |

`konte.state.json` records takes and which ones you accepted; review comments are kept under `review/`. Each asset has an address such as `video:shot.01.motion`; konte tracks changes to its definition and inputs. The agent asks before replacing a take you accepted.

A shot in `video.tsx` references the animatic's keyframes and fills the model's prompt sections, all as typed fields:

```tsx
shot("01", ({ duration }) => {
  const motion = asset("motion", ggenMinimaxH3R2v, {
    image1: animatic.shot("01").image("first"),
    prompt: {
      summary: { tasks: ["keyframe completion"], text: "The girl of <Picture 1> adds a stroke..." },
      detailedDescription: { style: "2D-animated.", shots: ["She lifts her gaze, smiling..."] },
    },
  });
  return (
    <Composition>
      <Video src={motion} />
      <Subtitle entries={[{ start: 1, end: duration - 0.5, text: "Animatic it." }]} />
    </Composition>
  );
});
```

Adapters define model inputs and prompting rules separately from the shot plan. The [kitchen-sink example](src/cli/templates/workspace/videos/kitchen-sink) is maintained and type-checked with konte.

## What konte is not

- **Not a generative model.** It orchestrates open and hosted models; it has none of its own.
- **Not a timeline editor.** You direct through feedback and regeneration, not by moving clips on a timeline.
- **Not a taste machine.** It records what was tried, accepted, and invalidated. It never decides what looks good.
- **Not for a one-off clip.** konte pays off as shots, takes, and days of iteration accumulate.

## Status

konte is a pre-1.0 technical preview:

- Project definitions and state formats can change without migration support.
- Claude Code in the terminal with local ggen on a CUDA GPU is the most tested combination.
- The review UI is minimal, with playback, take comparison, acceptance, and pinned comments.
- Film-scale productions have not been tested.

Share feedback on [GitHub Issues](https://github.com/shiwano/konte/issues/new). The `konte-feedback` skill can draft a report.

## License

MIT. See [LICENSE](LICENSE).

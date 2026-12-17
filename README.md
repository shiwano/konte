# konte

[![Tag](https://img.shields.io/github/tag/shiwano/konte.svg)](https://github.com/shiwano/konte/releases)
[![Build Status](https://github.com/shiwano/konte/actions/workflows/ci.yml/badge.svg)](https://github.com/shiwano/konte/actions/workflows/ci.yml)

**You direct. Your agent produces.**

konte lets you make films the way you build software with Claude Code or Codex.

Describe the film you have in mind. Your agent works out the shot plan with you, generates footage, and assembles a cut. Watch it in your browser, pick the takes you like, and tell the agent what to change.

https://github.com/user-attachments/assets/6e47740c-b12b-4a7e-aa88-8df246534436

<sup>[View the project files](https://github.com/shiwano/konte-demo-video/tree/main/videos/readme-hero)</sup>

> **[Technical preview](#status).** Expect breaking changes.

## Why

A week after reviewing a scene, you leave a note on the second shot.

> The lighting feels flat. Try it with the sun behind her. Keep the rest of the scene as is.

The project may have hundreds of takes by now. To make that change, your agent needs to know which take you picked, which references and prompts produced it, and what else depends on it.

konte structures the production as a software project. Your agent can read the shot plan, trace dependencies, and look up your notes on each take. In a new chat, it can pick up where you left off and generate a new take without changing the rest of the cut. You watch the scene again and decide which version works.

As coding agents get better at managing large projects, we expect them to handle more ambitious films, too. [Read the vision](docs/VISION.md)

## How you use it

After [setup](#quick-start), start each session with one command in chat.

- **Claude Code** `/konte-checkin`
- **Codex** `$konte-checkin`

Your agent helps you develop a new idea or picks up where you left off and suggests the next step.

1. **Plan the film.** Start with an idea or a script and agree on a shot plan with your agent.
2. **Review shared assets.** Approve character, prop, and location references, music, and other shared assets.
3. **Watch the animatic.** Check the pacing of a timed storyboard with dialogue before generating footage.
4. **Review the cut.** Compare takes and pin notes to frames in your browser. Your agent revises the cut one sequence at a time.
5. **Export.** Once you accept the cut, your agent renders an MP4.

https://github.com/user-attachments/assets/465819b3-bd07-4ca8-901e-bb942a0d5cd1

<sup>[View the project files](https://github.com/shiwano/konte-demo-video/tree/main/videos/how-you-use-it)</sup>

## Quick start

konte runs on macOS, Linux, and Windows (including WSL). You don't need to install Node.js or Python. See [Backends](#backends) for local and hosted generation options.

[Claude Code](#claude-code) · [Codex](#codex) · [Muse](#muse-experimental)

### Claude Code

**Terminal**

```sh
claude plugin marketplace add shiwano/konte@plugin
claude plugin install konte@konte
```

**Desktop app**

Open **Settings → Plugins → Add marketplace → Add from a repository**. Enter `shiwano/konte@plugin` in the **URL** field and install **konte**.

**Workspace setup**

1. Create a workspace folder and open a chat in it.
2. Run `/konte:setup` in the chat.
3. When setup finishes, open a new chat in the same folder and run `/konte-checkin`.

https://github.com/user-attachments/assets/18882070-7814-4f83-9862-200e86a9eb84

<sup>[View the project files](https://github.com/shiwano/konte-demo-video/tree/main/videos/claude-code-desktop-setup)</sup>

### Codex

**Terminal**

```sh
codex plugin marketplace add shiwano/konte@plugin
codex plugin add konte@konte
```

**Desktop app**

Open **Settings → Plugins → Add plugin marketplace**. Use these settings and install **konte** from the new marketplace.

- **Source**: `shiwano/konte`
- **Git ref**: `origin/plugin`
- **Sparse paths**: leave empty

**Workspace setup**

1. Create a workspace folder and open a chat in it.
2. Run `$konte:setup` in the chat.
3. When setup finishes, open a new chat in the same folder and run `$konte-checkin`.

https://github.com/user-attachments/assets/8c183e5c-3878-4497-ab82-fcb3466faae1

<sup>[View the project files](https://github.com/shiwano/konte-demo-video/tree/main/videos/codex-desktop-setup)</sup>

### Muse (experimental)

Send this message in your main chat.

```text
Save these as skills in ~/workspace/custom-skills/:
https://raw.githubusercontent.com/shiwano/konte/main/integrations/muse/konte/SKILL.md
https://raw.githubusercontent.com/shiwano/konte/main/integrations/muse/konte-setup/SKILL.md
```

1. Run `/konte-setup` to create `~/konte-workspaces/main`. For a different workspace name, run `/konte-setup <name>`.
2. Run `/konte` in the same chat.

### Uninstall

Close all sessions that use konte. In Claude Code or Codex, remove the **konte** plugin and its marketplace. In Muse, remove the `konte` and `konte-setup` skills from `~/workspace/custom-skills/`.

Keep your workspace directories if you want to keep your videos and source files.

## Backends

By default, [ggen](https://github.com/shiwano/ggen) runs models on your machine without an API key.

If your backend requires a key, enter it under **Credentials** in `konte settings` or set the corresponding environment variable.

### Open models

You can choose where each model runs. For example, you can generate images locally and rent a GPU for video.

| Where                            | Setup                                                                                        |
| -------------------------------- | -------------------------------------------------------------------------------------------- |
| Your machine                     | No setup required. konte downloads the engine and model weights on first use.                |
| [Runpod](https://www.runpod.io/) | Add your Runpod API key and tell your agent which GPUs to rent.                              |
| Your own server                  | Run `ggen serve` and set `ggen.url` to the server URL. Add a key if the server requires one. |

For local video generation, use 24 GB of VRAM as a rough guide. Apple silicon can take much longer to generate video than a CUDA GPU.

On Runpod, konte starts a Pod on demand and releases it after the idle timeout. Runpod charges for the full time the Pod runs.

### Hosted models

[fal.ai](https://fal.ai/) hosts MiniMax H3 Max, Seedance, Nano Banana, and other models. You need an API key and pay per generation.

### ComfyUI

- **Self-hosted.** Install [ComfyUI](https://comfy.org/download) with ComfyUI-Manager and set `comfy.comfyui.url` to the server URL. Add credentials only if the server requires them. konte installs the models and nodes your workflows use.
- **[Comfy API](https://platform.comfy.org).** Add an API key and pay per generation.

#### Bring your own ComfyUI workflow

Save the workflow as a standard ComfyUI JSON file. You can skip the API-format export.

- **Claude Code** `/konte-comfy-workflow ~/Downloads/my-workflow.json`
- **Codex** `$konte-comfy-workflow ~/Downloads/my-workflow.json`

Your agent creates an adapter with typed inputs, dependencies, and a prompting guide.

## Features

### Agent tooling

- **Validation.** konte runs more than 150 [checks](docs/FINDINGS.md) on shot plans, prompts, and takes. Blocking findings stop generation before it incurs costs.
- **Independent reviews.** Separate subagents review the shot plan, staging, prompts, storyboard, and video using [checklists](docs/CRITICS.md).
- **Inspection tools.** Your agent can inspect contact sheets, filmstrips, waveforms, and an audio timeline.
- **Prompting guides.** Each bundled model has a guide your agent reads before writing prompts.

### Audio

- **Mixing.** Dialogue, narration, ambience, music, and effects have separate loudness targets. Music ducks under speech.
- **Timing.** Sound effects start on cue. You can change the speed of a voice take or video clip without changing its pitch.

### Music

- **Beat detection.** Your agent can time cuts to beats detected by [Beat This!](https://github.com/CPJKU/beat_this).
- **Lyric alignment.** konte isolates vocals with [Spleeter](https://github.com/deezer/spleeter) and identifies when each line is sung.
- **Song assembly.** Generate a song in sections and join them into a single track.

### Dialogue and subtitles

- **Dialogue checks.** konte compares transcripts from [SenseVoice](https://github.com/FunAudioLLM/SenseVoice) or [Parakeet](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) against the script and flags missing, changed, or truncated words. For Japanese, it compares readings.
- **Subtitle timing.** Subtitles follow the recorded dialogue and keep the original spelling, even when the speech model needs a phonetic spelling.

### Compositing

- **Chroma key, inserts, and cut-ins.** Remove a solid background, fit footage to a screen or sign in perspective, or show a second camera angle in a corner.
- **Graphics.** Your agent builds title cards, motion graphics, and overlays in JSX, with GSAP for animation and Tailwind for styling.
- **Thumbnails.** Choose a frame from the cut and optionally add graphics.

### Image and video

- **Camera angles.** konte uses depth estimates from [MoGe-2](https://github.com/microsoft/MoGe) to render a rough view of a location from a new angle, and your agent stands plain 3D blocks where the picture shows nothing. An image model uses that view as a reference.
- **Long takes.** To extend a shot beyond the model's duration limit, your agent starts the next clip from the last frame.
- **Upscaling.** At export, upscale individual video layers or the final frame to the delivery resolution.
- **Local edits.** Crop, resize, and trim with ffmpeg. Your agent can also patch a single take without regenerating it.

### Adaptation and reference

- **Adaptation.** Start from a novel (`.txt`, `.md`, `.epub`), a comic (page images, `.cbz`, `.pdf`, `.zip`), or a film.
- **Reference analysis.** Give your agent a video file or URL to analyze its cuts, visual style, music tempo, and voice.

## What the agent writes

Your agent defines each video in four TypeScript files. Before generation, konte checks types, the shot plan, and asset dependencies.

| File            | What it describes                                                |
| --------------- | ---------------------------------------------------------------- |
| `direction.ts`  | The shot plan, timing, characters, locations, and camera setups. |
| `reference.tsx` | Shared assets such as character references and music.            |
| `animatic.tsx`  | The timed storyboard, including still images and dialogue.       |
| `video.tsx`     | The final shots, sound, subtitles, and overlays.                 |

`konte.state.json` tracks every take and records which ones you accepted. Review comments live in `review/`.

Each asset has an address, such as `video:shot.01.motion`. konte tracks changes to its definition and inputs. Your agent asks before replacing an accepted take.

In this example from `video.tsx`, the `motion` asset uses the first keyframe from shot `01` of the animatic. The adapter defines typed inputs and model-specific prompting rules.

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

The [kitchen-sink example](src/cli/templates/workspace/videos/kitchen-sink) is type-checked with konte.

## Status

- Project definitions and state formats may change without migration support.
- Claude Code in the terminal with a local ComfyUI server is the most thoroughly tested setup.
- The review UI supports playback, take comparison, acceptance, and pinned comments.
- We haven't tested full-scale film productions.

Report issues on [GitHub](https://github.com/shiwano/konte/issues/new?template=support.yml). The `konte-feedback` skill can draft the report.

## License

MIT. See [LICENSE](LICENSE).

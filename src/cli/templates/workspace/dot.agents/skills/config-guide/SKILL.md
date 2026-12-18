---
name: config-guide
description: Read when a key "is not set", konte doctor reports a backend failure, a comfy asset routes to the wrong place, or the human asks to change a setting — API keys, where ggen runs, the ComfyUI connection, Comfy Cloud and Comfy API routing, preview access, local tools.
user-invocable: false
---

Bring `konte.config.json`, `konte.config.local.json` and the credentials to what the work needs; done = `konte doctor --backends` passes the backends it uses.

## Routing

- `<KEY> is not set`, `Replace <KEY> … with a valid key`, a `FAL connection` FAIL, an adapter missing from `konte adapter list` → API keys
- `ggen runs <models> on this machine…` / `on this Mac…`, `OUT_OF_MEMORY`, `ggen.backend / ggen.device name …`, the human names a GPU → ggen
- A `ComfyUI connection` FAIL, `… ComfyUI at <url>` unreachable or `rejected the credentials`, a ComfyUI install → ComfyUI
- `BACKEND_NOT_CONFIGURED` on a comfy asset, an adapter to move between ComfyUI and Comfy Cloud → Comfy routing
- `COMFY_API_DEPLOYMENT_NOT_READY`, a deployment to build → Comfy API deployment
- The human reviews from another device, their own ffmpeg → Preview and local tools
- A LoRA or other weights for a ggen model → [ggen-components.md](references/ggen-components.md)

## Writing config

- Edit the files directly. `konte.config.json` is shared through the repo; `konte.config.local.json` is this machine's, gitignored, merged onto it key by key — `null` there unsets a key.
- This machine only → local: `ggen.modelDir`, `ggen.backend`, `ggen.device`, `local.*`, `preview.host`, a ComfyUI on this machine.
- The next konte command validates the merged result, naming both files when the local one is in play — a `null` in local can break a key the shared one still relies on; `konte doctor --backends` checks the result.
- **Never read or edit `konte.credentials.json`**, and never ask for a key's value in chat.

## Confirm before

Write these only on the human's word:

- `ggen.runpod`, its GPUs and a route to `runpod` — billed to their Runpod account.
- A route to `local` — this machine's GPU, which may be too small.
- `ggen.components` — every take of that model goes definition-stale.
- `comfy.comfyui.autoInstall*: false`, outside what remote-comfyui.md sets — the human then installs models and node packs by hand.
- `preview.host` — opens the preview to the network.

## API keys

1. Run `konte doctor --backends` — each unconfigured backend prints its variable and where to obtain it. WARN = survey only; configure only the backends the work uses (plain `konte doctor` FAILs on one an asset uses).
2. Ask the human to set each listed key, naming it and its source URL from the message.
   - Their browser can open this machine's `127.0.0.1` → run `konte credentials` in the background; they enter them there.
   - Otherwise (a remote VM, a container) → they set each as an environment variable in the machine's environment settings, not by `export` in a shell, which a new session loses.
3. Re-run `konte doctor --backends`. A key set as an environment variable after this session started reaches konte only in a new session.

- An adapter missing from `konte adapter list` → its backend is unconfigured (`--all` shows it); `generate` refuses it. `file`/`local` assets need no backend.

## ggen

- `ggen.adapters` routes each ggen model (`krea2`, `minimax_h3` — the operation before `:` or `/`) to `local`, `url` or `runpod`; `*` is the default. Unrouted → `url` if `ggen.url` is set, else `runpod` if `ggen.runpod` is, else `local`. A route to `url` or `runpod` without its block is rejected.

  ```json
  {
    "ggen": {
      "runpod": { "gpu": ["NVIDIA A40", "NVIDIA L40S"] },
      "adapters": { "*": "local", "minimax_h3": "runpod" }
    }
  }
  ```

- `local` — this machine; nothing to set. The first take of a model downloads the engine (`.konte/ggen/bin/`) and its weights (`.konte/ggen/models/`, or `ggen.modelDir`, relative to the workspace root), tens of GB, with progress in the job log. `ggen.backend` (`cuda`, `rocm`, `vulkan`, `metal`, `cpu`) and `ggen.device` pick the GPU; `konte doctor --backends` lists the ones this machine has.
- `url` — the `ggen serve` at `ggen.url`; its key is `GGEN_API_KEY`.
- `runpod` — a Pod konte starts on the human's Runpod account; its key is `RUNPOD_API_KEY`. `gpu` — Runpod GPU IDs, tried in order; `containerDisk` — GB holding the weights (100); `unusedTimeout` — seconds the Pod stays once no job uses it (300); `name` — one Pod per workspace when omitted. A new Pod downloads the weights on its first take.
- A gated model → `HF_TOKEN`.

- `ggen runs <models> on this machine…` / `on this Mac…` or `OUT_OF_MEMORY` on a local job → ask the human to route them to `runpod`, `url`, `local` (keeping this machine), or the `comfy` adapters on Comfy Cloud; write their pick into `ggen.adapters`.
- `OUT_OF_MEMORY` on `runpod` → ask for a larger GPU first in `ggen.runpod.gpu`; on `url` → tell the human that server's GPU is too small.
- `ggen.backend / ggen.device name …` → set one of the devices it lists.

## ComfyUI

- No `comfy` block → no comfy adapter is listed or generated.
- `comfy.comfyui.url` — the server. Behind an auth front (a remote pod, a reverse proxy) → `comfy.comfyui.headers`, sent on every request; a credential header is a `${VAR}` placeholder (an auth scheme may precede it), its value set in `konte credentials` — a literal is rejected.

  ```json
  {
    "comfy": {
      "comfyui": { "url": "https://…", "headers": { "Authorization": "Bearer ${COMFYUI_TOKEN}" } }
    }
  }
  ```

- `autoInstallModels` / `autoInstallNodes` / `autoRebootAfterNodeInstall` (on by default) — konte downloads a missing model, installs a missing node pack and restarts ComfyUI to load it.
- `unreachableTimeoutMinutes` — how long a job polls a server it cannot reach before failing; a local URL has a ceiling by default, a remote one waits forever (`0`).

- Unreachable → check in order: ① ComfyUI is running, ② `comfy.comfyui.url` host/port, ③ the host resolves from where konte runs.
- WSL2 with ComfyUI on Windows → `127.0.0.1` is WSL itself: enable mirrored networking (`networkingMode=mirrored` in `%UserProfile%\.wslconfig`, then `wsl --shutdown`; Win11 22H2+), or set the Windows host IP (can change on reboot).
- `rejected the credentials` → check the `headers` placeholder and its `konte credentials` entry.
- ComfyUI on the human's machine, konte on a remote VM → [remote-comfyui.md](references/remote-comfyui.md).

## Comfy routing

- `comfy.adapters` — per adapter (workflow file name without `.json`), the targets tried in order; `*` is the default, an adapter's own key replaces it whole. `generate` prints each asset's target.
  - `comfyui` — usable when `comfy.comfyui.url` is set.
  - `comfyapi:cloud` — Comfy Cloud. Usable when `COMFY_API_KEY` is set and Comfy Cloud has every node and model the asset uses.
  - `comfyapi:<name>` — the human's own deployment under `comfy.comfyapi.deployments`, with `comfyVersion` — the ComfyUI release tag its Build runs. Usable when `COMFY_API_KEY` is set. `cloud` is reserved.
- `BACKEND_NOT_CONFIGURED` → each candidate's reason is listed; set what it names, or add a target to the adapter's key.
- An adapter the human's ComfyUI cannot run (VRAM) → give it its own key without `comfyui` — konte cannot tell.

## Comfy API deployment

konte builds a deployment's Build and release; only the human creates and deletes the deployment, on the Build page.

1. Run `konte adapter comfy build` in the background — a changed Build takes several minutes. Exit 0 → ready; done.
2. Exit 1 → it opened the Build page and printed its URL. Tell the human, with that URL, to press Deploy on the release it names, keeping Always-warm workers at 0 — above 0 bills a GPU for as long as the deployment exists. It is ready in a few minutes.
3. Once deployed, run the command again in the background — it waits for the deployment and exits 0 once it is ready.

- A deployment not ready → tell the human its status and the Build page URL; they read why there and deploy again.
- A deployment running an earlier release → ask the human to delete it on the same page — it bills its models' storage until deleted.
- Done with Comfy API for now → the human may delete the deployment; the next `konte adapter comfy build` asks for a new one.

## Preview and local tools

- Another device → `konte preview --host 0.0.0.0` or `--tunnel`, per run (review-guide). `preview.host` only when the human wants it on every run, in the local file — in the shared one it opens every clone's preview to its LAN.
- `preview.allowedHosts` — host names for a proxy the human fronts the preview with; a tunnel and `--host` need none.
- `local.ffmpegPath` / `local.ffprobePath` — the human's own ffmpeg in place of the one konte manages.

## Done

- Return to the skill that sent you; with none, the playbook `konte status` names.

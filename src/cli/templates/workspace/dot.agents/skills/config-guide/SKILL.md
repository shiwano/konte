---
name: config-guide
description: Read when a key "is not set", konte doctor reports a backend failure, or a comfy asset routes to the wrong place — API keys, where ggen runs, the ComfyUI connection, Comfy Cloud and Comfy API routing.
user-invocable: false
---

Configure the required backends; done = those backends pass `konte doctor --backends`.

A setting only this machine needs (`ggen.modelDir`, `ggen.backend`, `ggen.device`, `local.*`, a ComfyUI on this machine) goes in `konte.config.local.json`, gitignored and merged onto `konte.config.json` key by key; `null` there unsets a key.

## API keys

1. Run `konte doctor --backends` — each unconfigured backend prints the variable name and where to obtain it.
   - WARN = survey only — configure only the backends you'll use; plain `konte doctor` FAILs on one an asset uses.
2. Ask the user to set the listed keys, naming each key and its source URL from the message. Never ask for a key's value in chat.
   - The user's browser can open this machine's `127.0.0.1` → run `konte settings --tab credentials` in the background; the user enters them there.
   - Otherwise (a remote VM, a container) → the user sets each as an environment variable in the machine's environment settings, not by `export` in a shell, which a new session loses.
3. Once the user has set the keys, re-run `konte doctor --backends` — the backends you need report connected. A key set as an environment variable after this session started reaches konte only in a new session.

- An adapter missing from `konte adapter list` → its backend is unconfigured (`--all` shows it); `generate` refuses it. `file`/`local` assets need no backend.

## ggen

- `ggen.adapters` routes each ggen model (`krea2`, `minimax_h3` — the operation before `:` or `/`) to `local` (this machine's GPU), `url` or `runpod`; `*` is the default. Unrouted, a model runs on the one of `ggen.runpod` / `ggen.url` configured, else `local`.

  ```json
  {
    "ggen": {
      "runpod": { "gpu": ["NVIDIA A40", "NVIDIA L40S"] },
      "adapters": { "*": "local", "minimax_h3": "runpod" }
    }
  }
  ```

- `ggen runs <models> on this machine…` or `on this Mac…` (`adapter list`, `doctor`), or `OUT_OF_MEMORY` on a local job → ask the user to route them to `runpod`, `url`, `local` (keeping this machine), or to use the `comfy` adapters on Comfy Cloud (Comfy routing below); write their pick into `ggen.adapters`. Never write `local` without the user.
  - `OUT_OF_MEMORY` on `runpod` → ask the user for a larger GPU first in `ggen.runpod.gpu`; on `url` → tell the user that server's GPU is too small.
- `ggen.backend / ggen.device name …` → set one of the devices it lists.
- `local` needs nothing set; the first take of a model downloads the engine and that model's weights, tens of GB, with progress in the job log. The engine is kept under `.konte/ggen/bin/`, the weights under `.konte/ggen/models/`; `ggen.modelDir` (relative to the workspace) moves the weights; `ggen.backend` (`cuda`, `rocm`, `vulkan`, `metal`, `cpu`) and `ggen.device` pick the GPU.
- A gated model → `HF_TOKEN` under Credentials.
- `url` — the `ggen serve` at `ggen.url`; its key is `GGEN_API_KEY` under Credentials.
- `runpod` — a Pod konte starts on Runpod, billed to the user's account; its key is `RUNPOD_API_KEY` under Credentials. Ask the user which GPUs before writing `ggen.runpod`.
  - `gpu` — Runpod GPU IDs, tried in order. `containerDisk` — GB holding the weights (100). `unusedTimeout` — seconds the Pod stays once no job uses it (300). `name` — the Pod's name, one per workspace when omitted.
  - The first take on a new Pod downloads the weights there, with the Pod's progress in the job log.
- A model with no route runs on `url` if it is set, else `runpod` if it is set, else `local`. A route to `url` or `runpod` without its block is rejected.
- `ggen.components` swaps the weights a built-in (`adapters.*`) ggen adapter loads — a workspace adapter writes its own `components` — keyed by model (`minimax_h3`) or one variant (`minimax_h3:ref2va`, which then replaces the model's; `{}` opts it out), per component slot as the operation's request names it (`diffusionModel`, `vae`, `llm`, …): `file` (relative to the model dir; `url` downloads it when missing, `sha256` checks it), and `loras` (`{ file, url?, sha256?, strength? }`, applied after any the adapter loads). Write it only on the user's word: every take of that model goes definition-stale. `konte adapter show` lists what is set; a LoRA's trigger words go in the prompt.

  ```json
  {
    "ggen": {
      "components": {
        "krea2": {
          "diffusionModel": {
            "loras": [
              {
                "file": "loras/style.safetensors",
                "url": "https://huggingface.co/…/style.safetensors",
                "strength": 0.8
              }
            ]
          }
        }
      }
    }
  }
  ```

## ComfyUI connection

- No `comfy` block → no comfy adapter is listed or generated; add one to use a workflow of your own.

- `comfy.comfyui.url` — edit `konte.config.json` directly, or use `konte settings`' Config tab.
- `cannot reach <url>` → check in order: ① ComfyUI is running, ② `comfy.comfyui.url` host/port, ③ the host resolves from where konte runs (WSL2: below).
- `rejected the credentials` → check the `comfy.comfyui.headers` placeholder and its Credentials entry.
- A ComfyUI behind an auth front (a remote pod, a reverse proxy) takes `comfy.comfyui.headers`, sent on every request. A credential header is always a `${VAR}` placeholder (an auth scheme may precede it), stored under Credentials — a literal is rejected.

  ```json
  {
    "comfy": {
      "comfyui": { "url": "https://…", "headers": { "Authorization": "Bearer ${COMFYUI_TOKEN}" } }
    }
  }
  ```

- ComfyUI on the user's machine while konte runs on a remote VM → [remote-comfyui.md](references/remote-comfyui.md).
- WSL2: `127.0.0.1` points at WSL itself, not a ComfyUI running on Windows — either enable WSL mirrored networking (`networkingMode=mirrored` in `%UserProfile%\.wslconfig`, then `wsl --shutdown`; needs Win11 22H2+) so `127.0.0.1` works unchanged, or set `comfy.comfyui.url` to the Windows host IP (can change on reboot).

## Comfy routing

- `comfy.adapters` — per adapter (workflow file name without `.json`), the targets tried in order; `*` is the default, an adapter's own key replaces it whole. `generate` prints each asset's target.
  - `comfyui` — usable when `comfy.comfyui.url` is set.
  - `comfyapi:cloud` — Comfy Cloud, the managed Comfy API deployment. Usable when `COMFY_API_KEY` is set and Comfy Cloud has every node and model the asset uses.
  - `comfyapi:<name>` — your own Comfy API deployment under `comfy.comfyapi.deployments`, with `comfyVersion` — the ComfyUI release tag its Build runs. Usable when `COMFY_API_KEY` is set. `cloud` is reserved.
- `COMFY_API_DEPLOYMENT_NOT_READY` → the Comfy API deployment steps below.
- `BACKEND_NOT_CONFIGURED` on a comfy asset → each candidate's reason is listed; set what it names, or add a target to the adapter's key.
- An adapter your ComfyUI cannot run (VRAM) → give it its own key without `comfyui` — konte cannot tell.

## Comfy API deployment

konte builds a deployment's Build and release; only the user creates and deletes the deployment, on the Build page.

1. Run `konte adapter comfy build` in the background — a changed Build takes several minutes. Exit 0 → ready; done.
2. Exit 1 → it opened the Build page and printed its URL. Tell the user, with that URL:
   - press Deploy on the release it names, keeping Always-warm workers at 0 — above 0 bills a GPU for as long as the deployment exists
   - it reaches ready in a few minutes
3. Once the user has deployed it, run the command again in the background — it waits while the deployment comes up, and exits 0 once it is ready.

- A deployment named as not ready → tell the user its status and the Build page URL; they read why on that page and deploy again.
- A deployment named as running an earlier release → ask the user to delete it on the same page — a deployment bills its models' storage until deleted.
- Done with Comfy API for now → the user may delete the deployment on the Build page; the next `konte adapter comfy build` asks for a new one.

## Done

- Return to the skill that sent you; with none, the playbook `konte status` names.

# ggen.components — the weights a ggen adapter loads

Swap the weights a built-in (`adapters.*`) ggen adapter loads, or add a LoRA; done = `konte adapter show` lists what is set. A workspace adapter writes its own `components`.

- Key — a model (`minimax_h3`) or one variant (`minimax_h3:ref2va_base`, which then replaces the model's; `{}` opts it out).
- Slot — a component as the operation's request names it (`diffusionModel`, `vae`, `llm`, …).
  - `file` — relative to the model dir; `url` downloads it when missing, `sha256` checks it.
  - `loras` — `{ file, url?, sha256?, strength? }`, applied after any the adapter loads.
- A LoRA's trigger words go in the prompt.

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

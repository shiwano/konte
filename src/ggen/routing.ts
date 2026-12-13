import { ggenModelOf } from "../core/ggen-components.js";
import type { GGenConfig, GGenTarget } from "../core/types/config.js";

export { ggenModelOf };

export interface GGenRoute {
  target: GGenTarget;
  /** Whether `ggen.adapters` names it, by the model's own key or by `*`. */
  explicit: boolean;
}

export function ggenRoute(config: GGenConfig | undefined, operation: string): GGenRoute {
  const adapters = config?.adapters ?? {};
  const named = adapters[ggenModelOf(operation)] ?? adapters["*"];
  if (named !== undefined) return { target: named, explicit: true };
  const target =
    config?.runpod !== undefined ? "runpod" : config?.url !== undefined ? "url" : "local";
  return { target, explicit: false };
}

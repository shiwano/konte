import type { GGenConfig, GGenTarget } from "../core/types/config.js";

/** The model `ggen.adapters` keys an operation by: `minimax_h3` of `minimax_h3:ref2va/video.generate`. */
export function ggenModelOf(operation: string): string {
  return operation.split(/[:/]/)[0]!;
}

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

/**
 * A production step an adapter can be assigned to (`konte adapter assign`, `konte.config.json`'s
 * `assignedAdapters`), reached in a definition as `assigned.<camelCase>`.
 */
export const ADAPTER_USES = [
  "image.design",
  "image.view",
  "image.keyframe",
  "image.edit",
  "video.shot",
  "audio.speech",
  "audio.music",
  "audio.sound",
  "upscale.video",
] as const;

export type AdapterUse = (typeof ADAPTER_USES)[number];

type CamelUse<S extends string> = S extends `${infer A}.${infer B}` ? `${A}${Capitalize<B>}` : S;
export type AssignedKey = CamelUse<AdapterUse>;

export function assignedKey(use: AdapterUse): AssignedKey {
  const [kind, step] = use.split(".") as [string, string];
  return `${kind}${step[0]!.toUpperCase()}${step.slice(1)}` as AssignedKey;
}

export function isAdapterUse(value: string): value is AdapterUse {
  return (ADAPTER_USES as readonly string[]).includes(value);
}

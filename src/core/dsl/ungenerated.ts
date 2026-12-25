import type { AdapterMeta } from "./adapter.js";

const UNGENERATED = Symbol("konte.ungenerated");

// Marks a video no model generated the motion of: a file, a JSX bake, or a local op over one. Kept
// off the enumerable fields, so no input hash or serialized definition sees it.
export function withUngenerated<T extends object>(asset: T, ungenerated: boolean): T {
  if (ungenerated) {
    Object.defineProperty(asset, UNGENERATED, { value: true, enumerable: false });
  }
  return asset;
}

export function isUngenerated(value: unknown): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { [UNGENERATED]?: true })[UNGENERATED] === true
  );
}

// The mark as host-element props: a symbol key, which no attribute is rendered from.
export function ungeneratedProps(src: unknown): object {
  return isUngenerated(src) ? { [UNGENERATED]: true } : {};
}

export function declaresUngenerated(
  meta: Pick<AdapterMeta, "backend" | "mediaType" | "inputs">,
  inputs: unknown,
): boolean {
  if (meta.mediaType !== "video") return false;
  if (meta.backend === "file") return true;
  if (meta.backend !== "local") return false;
  const given = (inputs ?? {}) as Record<string, unknown>;
  return Object.entries(meta.inputs)
    .filter(([name, input]) => input.type === "video" && given[name] !== undefined)
    .every(([name]) => [given[name]].flat().every(isUngenerated));
}

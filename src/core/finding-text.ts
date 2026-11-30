import { en } from "../i18n/en.js";

type FindingMessages = typeof en.findingMessages;

/** A finding's message as its dictionary key and parts. */
export type FindingText = { key: string; params: unknown };

export function say<K extends keyof FindingMessages>(
  key: K,
  ...params: Parameters<FindingMessages[K]>
): { message: string; text: FindingText } {
  const render = en.findingMessages[key] as (...args: Parameters<FindingMessages[K]>) => string;
  return { message: render(...params), text: { key, params: params[0] ?? null } };
}

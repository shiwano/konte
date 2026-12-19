// The `sceneTakes` inputs of the assets a stage declares, gathered while it is built and filled
// once the build knows which direction line each asset voices (`fillSceneTakes`).
export interface SceneTakeSlot {
  // The definition's own inputs record, by reference — what identifies the asset.
  inputs: Record<string, unknown>;
  // The model the asset runs: a take carries on only from takes of the same one.
  operation: string;
  // Lists the takes at these addresses, oldest first.
  write: (addresses: readonly string[]) => void;
}

let sink: SceneTakeSlot[] | null = null;

// Called from `beginPromptCollection`.
export function beginSceneTakeCollection(): void {
  sink = [];
}

// A no-op outside a collection.
export function recordSceneTakeSlot(slot: SceneTakeSlot): void {
  sink?.push(slot);
}

export function endSceneTakeCollection(): SceneTakeSlot[] {
  const collected = sink ?? [];
  sink = null;
  return collected;
}

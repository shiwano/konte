import { formatAddress } from "./address.js";
import type { DirectionIndex } from "./dsl/direction.js";
import type { SceneTakeSlot } from "./dsl/scene-take-collect.js";
import { spokenWordsIn } from "./dsl/spoken-cues.js";
import { linesSaid } from "./spoken-text.js";
import type { AnimaticDefinition } from "./types/index.js";

// How many of the scene's lines before one a take carries on from.
const SCENE_TAKES = 3;

/**
 * Fills each `sceneTakes` input with the takes of the last lines before the one its asset voices in
 * the same scene, oldest first. A scene runs until story time jumps, and for dialogue only while
 * shots stay in one location; narration carries on only from narration, and a take only from takes
 * of its own model. A line voiced by no asset with such an input is passed over.
 */
export function fillSceneTakes(
  definition: AnimaticDefinition,
  index: DirectionIndex,
  slots: readonly SceneTakeSlot[],
): void {
  if (slots.length === 0) return;
  const slotByInputs = new Map(slots.map((slot) => [slot.inputs, slot]));
  const shotById = new Map(definition.shots.map((shot) => [shot.id, shot]));
  const said = new Map<string, string[]>();
  for (const p of definition.prompts ?? []) {
    if (p.spoken) said.set(p.address, [...(said.get(p.address) ?? []), ...spokenWordsIn(p)]);
  }

  type Take = { address: string; operation: string };
  const scenes = { dialogue: [] as Take[], narration: [] as Take[] };
  let location: string | undefined;
  for (const shotId of index.durationById.keys()) {
    const here = index.locationById.get(shotId);
    const jumps = index.timeJumpIds.has(shotId);
    if (jumps || here === undefined || here !== location) scenes.dialogue = [];
    if (jumps) scenes.narration = [];
    location = here;
    const shot = shotById.get(shotId);
    if (!shot || shot.pending) continue;
    const lines = index.scriptById.get(shotId) ?? [];
    // A line said twice in one shot goes to the takes saying it in the order they are declared.
    const claimed = new Set<number>();
    const voiced = Object.entries(shot.assets).flatMap(([name, asset]) => {
      const slot = "inputs" in asset ? slotByInputs.get(asset.inputs) : undefined;
      const address = formatAddress("animatic", shotId, name);
      const words = said.get(address);
      if (!slot || words === undefined) return [];
      const saying = new Set(linesSaid(definition, shotId, words, lines));
      const at = lines.findIndex((line, i) => saying.has(line) && !claimed.has(i));
      if (at < 0) return [];
      claimed.add(at);
      return [{ at, address, slot, line: lines[at]! }];
    });
    for (const take of voiced.sort((a, b) => a.at - b.at)) {
      const scene = "narration" in take.line ? scenes.narration : scenes.dialogue;
      const before = scene.filter((t) => t.operation === take.slot.operation).slice(-SCENE_TAKES);
      take.slot.write(before.map((t) => t.address));
      scene.push({ address: take.address, operation: take.slot.operation });
    }
  }
}

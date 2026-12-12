import * as fs from "node:fs/promises";
import * as path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { getAssetEntry } from "../../core/definition-addresses.js";
import { spokenLinesAt } from "../../core/prompt-check.js";
import { loadDefinitionForAddress } from "../../core/stage-definitions.js";
import type { GGenAssetDefinition } from "../../core/types/index.js";
import { ctx, initWorkspace, useTempWorkspace } from "./cli-fixtures.js";

vi.setConfig({ testTimeout: 60000 });

useTempWorkspace();

const REFERENCE_TSX = `import { defineReference, asset } from "konte";
import { ggenDrama3 } from "konte/workspace/adapters/ggen/drama3.js";
import direction from "./direction";

export default defineReference(direction, { references: () => {
  const voice = asset("voice", ggenDrama3, {
    script: "[sadly] ごめんね。[sighs] 約束、<whisper>守れなかった</whisper>。 [language: ja]",
  });
  const noted = asset("noted", ggenDrama3, {
    referenceAudio: voice,
    script: "Direction: icy calm, almost a whisper.\\nLine: そう。(小声で)これでお別れね。",
  });
  return { voice, noted };
} });
`;

const request = (def: GGenAssetDefinition) => def.inputs.inputs as Record<string, unknown>;

async function load(video: string, name: string) {
  const address = `reference:${name}`;
  const definition = await loadDefinitionForAddress(video, address);
  return {
    asset: getAssetEntry(definition, address) as GGenAssetDefinition,
    words: spokenLinesAt(definition.prompts ?? [], address),
  };
}

describe("shipped Drama 3 adapter", () => {
  it("reads the words with every cue cut, and hands the model the script whole", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "d"));
    await fs.writeFile(path.join(video, "reference.tsx"), REFERENCE_TSX);

    const voice = await load(video, "voice");
    expect(voice.words).toEqual(["ごめんね。 約束、守れなかった。"]);
    expect(request(voice.asset).prompt).toContain("[sighs]");

    // A director's note is cut down to its line; round parentheses are spoken, so they stay.
    expect((await load(video, "noted")).words).toEqual(["そう。(小声で)これでお別れね。"]);
  });

  it("sends a voice to clone only when one is passed", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "b"));
    await fs.writeFile(path.join(video, "reference.tsx"), REFERENCE_TSX);

    expect(request((await load(video, "voice")).asset).audios).toBeUndefined();
    expect(request((await load(video, "noted")).asset).audios).toEqual([
      "__konte:reference:voice__",
    ]);
  });
});

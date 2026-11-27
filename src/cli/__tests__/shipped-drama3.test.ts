import * as fs from "node:fs/promises";
import * as path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { getAssetEntry } from "../../core/definition-addresses.js";
import { spokenLinesAt } from "../../core/prompt-check.js";
import { loadDefinitionForAddress } from "../../core/stage-definitions.js";
import type { ComfyAssetDefinition } from "../../core/types/index.js";
import { ctx, initWorkspace, useTempWorkspace } from "./cli-fixtures.js";

vi.setConfig({ testTimeout: 60000 });

useTempWorkspace();

const REFERENCE_TSX = `import { defineReference, asset } from "konte";
import { audioDrama3Tts } from "konte/workspace/adapters/comfy/audio_drama3_tts.js";
import direction from "./direction";

export default defineReference(direction, { references: () => {
  const voice = asset("voice", audioDrama3Tts, {
    script: "[sadly] ごめんね。[sighs] 約束、<whisper>守れなかった</whisper>。 [language: ja]",
  });
  const noted = asset("noted", audioDrama3Tts, {
    referenceAudio: voice,
    script: "Direction: icy calm, almost a whisper.\\nLine: そう。(小声で)これでお別れね。",
  });
  return { voice, noted };
} });
`;

async function load(video: string, name: string) {
  const address = `reference:${name}`;
  const definition = await loadDefinitionForAddress(video, address);
  return {
    asset: getAssetEntry(definition, address) as ComfyAssetDefinition,
    words: spokenLinesAt(definition.prompts ?? [], address),
  };
}

describe("shipped Drama 3 adapter", () => {
  it("reads the words with every cue cut, and hands the model the script whole", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "d"));
    await fs.writeFile(path.join(video, "reference.tsx"), REFERENCE_TSX);

    const voice = await load(video, "voice");
    expect(voice.words).toEqual(["ごめんね。 約束、守れなかった。"]);
    expect(voice.asset.inputs["7.text"]).toContain("[sighs]");

    // A director's note is cut down to its line; round parentheses are spoken, so they stay.
    expect((await load(video, "noted")).words).toEqual(["そう。(小声で)これでお別れね。"]);
  });

  it("takes the transcribing branch out of a take with no voice to clone", async () => {
    const { video } = await initWorkspace(path.join(ctx.dir, "b"));
    await fs.writeFile(path.join(video, "reference.tsx"), REFERENCE_TSX);

    const pruned = (await load(video, "voice")).asset.prunedNodes ?? [];
    expect([...pruned].sort()).toEqual(["3", "4", "5", "6"]);
    expect((await load(video, "noted")).asset.prunedNodes ?? []).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { ggenBirefnetMatte } from "../dsl/adapters/ggen/birefnet.js";
import type { MediaAsset } from "../types/media.js";

describe("ggenBirefnetMatte", () => {
  it("sends the one image, as a take with a single outcome", () => {
    const image = { src: "whale.png" } as MediaAsset<"image">;
    expect(ggenBirefnetMatte.createDefinition({ image })).toMatchObject({
      kind: "ggen",
      operation: "birefnet/image.matte",
      mediaType: "image",
      inputs: { inputs: { images: ["whale.png"] } },
      deterministic: true,
    });
  });
});

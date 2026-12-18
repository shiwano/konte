import { describe, expect, it } from "vitest";
import { useMeta } from "../dsl/adapter.js";
import { modelAdapters } from "../dsl/adapters/models.js";
import { ADAPTER_USES } from "../types/adapter-use.js";

describe("adapter uses", () => {
  it("recommends at most one built-in per use and backend, and a ggen one for every use", () => {
    for (const use of ADAPTER_USES) {
      const recommended = Object.values(modelAdapters).filter((a) =>
        a.meta.recommendedFor?.includes(use),
      );
      const backends = recommended.map((a) => a.meta.backend);
      expect(new Set(backends).size, use).toBe(backends.length);
      expect(backends, use).toContain("ggen");
    }
  });

  it("refuses a recommendation for a use the adapter does not declare", () => {
    expect(() =>
      useMeta({ allowedIn: ["reference"], uses: ["image.design"], recommendedFor: ["image.edit"] }),
    ).toThrowError(/recommendedFor names image.edit, which uses does not/);
  });

  it("refuses a use whose sites allowedIn does not name", () => {
    expect(() => useMeta({ allowedIn: ["reference", "shot"], uses: ["image.edit"] })).toThrowError(
      /uses names image.edit, whose assets are declared in patch, which allowedIn does not name/,
    );
  });
});

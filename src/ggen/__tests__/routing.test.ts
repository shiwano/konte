import { describe, expect, it } from "vitest";
import { ggenModelOf, ggenRoute } from "../routing.js";

const H3 = "minimax_h3:ref2va/video.generate";

describe("ggenRoute", () => {
  it("keys an operation by its model", () => {
    expect(ggenModelOf(H3)).toBe("minimax_h3");
    expect(ggenModelOf("krea2/image.generate")).toBe("krea2");
  });

  it("takes the model's own key, then *, then the one remote configured, then local", () => {
    const runpod = { gpu: "NVIDIA A40" };
    expect(ggenRoute({ adapters: { minimax_h3: "runpod", "*": "url" }, runpod }, H3)).toEqual({
      target: "runpod",
      explicit: true,
    });
    expect(ggenRoute({ adapters: { "*": "local" }, runpod }, H3)).toEqual({
      target: "local",
      explicit: true,
    });
    expect(ggenRoute({ runpod }, H3)).toEqual({ target: "runpod", explicit: false });
    expect(ggenRoute({ url: "http://gpu:8080" }, H3)).toEqual({ target: "url", explicit: false });
    expect(ggenRoute(undefined, H3)).toEqual({ target: "local", explicit: false });
    expect(ggenRoute({ url: "http://gpu:8080", runpod }, H3)).toEqual({
      target: "url",
      explicit: false,
    });
  });
});

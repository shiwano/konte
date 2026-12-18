import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ensureTsc } from "../tsc-binary.js";
import { typeCheckWorkspace, typeErrorRemedies } from "../type-check.js";

vi.mock("../tsc-binary.js", () => ({ ensureTsc: vi.fn() }));

let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "konte-type-check-"));
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

it("reports a compiler launch failure instead of inventing a type error", async () => {
  const missingCompiler = path.join(dir, "missing-tsc");
  vi.mocked(ensureTsc).mockResolvedValue(missingCompiler);
  fs.writeFileSync(path.join(dir, "tsconfig.json"), "{}");

  await expect(typeCheckWorkspace(dir, null)).rejects.toMatchObject({
    code: "TSC_SETUP_FAILED",
    message: expect.stringMatching(/tsc execution failed \(code: ENOENT\).*missing-tsc/s),
  });
});

it("preserves the location and message of compiler diagnostics", async () => {
  vi.mocked(ensureTsc).mockResolvedValue(path.resolve("node_modules/.bin/tsc"));
  fs.writeFileSync(path.join(dir, "tsconfig.json"), JSON.stringify({ files: ["adapter.ts"] }));
  fs.writeFileSync(path.join(dir, "adapter.ts"), 'const value: number = "broken";');

  const result = await typeCheckWorkspace(dir, null);
  expect(result.success).toBe(false);
  expect(result.diagnostics).toContainEqual({
    file: "adapter.ts",
    line: 1,
    column: 7,
    code: "TS2322",
    message: "Type 'string' is not assignable to type 'number'.",
  });
  expect(result.output).toContain("adapter.ts");
  expect(result.output).toContain("TS2322");
});

it("names konte's own adapters when an import misses a file under adapters/", () => {
  const diagnostic = (code: string, message: string) => ({
    file: "videos/a/reference.tsx",
    line: 2,
    column: 27,
    code,
    message,
  });

  expect(
    typeErrorRemedies([
      diagnostic(
        "TS2307",
        "Cannot find module 'konte/workspace/adapters/ggen/krea2.js' or its corresponding type declarations.",
      ),
    ]),
  ).toEqual([expect.stringContaining("`konte adapter list` names them")]);
  expect(
    typeErrorRemedies([
      diagnostic(
        "TS2307",
        "Cannot find module 'konte/workspace/adapters/comfy/audio_zonos2_voice_clone.js' or its corresponding type declarations.",
      ),
    ]),
  ).toEqual([
    expect.stringContaining("`konte adapter list` names them"),
    expect.stringContaining("replaced by `adapters.ggenZonos2` (ggen)"),
  ]);
  expect(
    typeErrorRemedies([
      diagnostic(
        "TS2307",
        "Cannot find module '../../adapters/comfy/image_moss_image_t2i.js' or its corresponding type declarations.",
      ),
      diagnostic(
        "TS2307",
        "Cannot find module 'konte/workspace/adapters/comfy/constructor.js' or its corresponding type declarations.",
      ),
    ]),
  ).toEqual([
    expect.stringContaining("`konte adapter list` names them"),
    expect.stringContaining("replaced by `adapters.ggenMossImage` (ggen)"),
  ]);
  expect(
    typeErrorRemedies([
      diagnostic(
        "TS2307",
        "Cannot find module './direction' or its corresponding type declarations.",
      ),
      diagnostic("TS2339", "Property 'x' does not exist on type 'konte/workspace/adapters/'."),
    ]),
  ).toEqual([]);
  expect(
    typeErrorRemedies([
      diagnostic(
        "TS2551",
        "Property 'falSeedance25R2v' does not exist on type '{ ... }'. Did you mean 'falSeedance25'?",
      ),
    ]),
  ).toEqual([expect.stringContaining("use `adapters.falSeedance25`")]);
});

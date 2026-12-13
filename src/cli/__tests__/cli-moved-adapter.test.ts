import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { initWorkspace, run } from "./harness.js";

vi.setConfig({ testTimeout: 60000 });

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "konte-moved-adapter-"));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

it("stops on an import of an adapter file konte no longer bundles, naming adapters.*", async () => {
  const { video } = await initWorkspace(path.join(tmpDir, "ws"));
  const reference = path.join(video, "reference.tsx");
  const source = await fs.readFile(reference, "utf8");
  await fs.writeFile(
    reference,
    `import { ggenKrea2 } from "konte/workspace/adapters/ggen/krea2.js";\nvoid ggenKrea2;\n${source}`,
  );

  await expect(run(["status"], video)).rejects.toMatchObject({
    stderr: expect.stringMatching(
      /ADAPTER_NOT_FOUND[\s\S]*`adapters\.<name>` of `import \{ adapters \} from "konte"`[\s\S]*konte\/workspace\/adapters\/ggen\/krea2\.js, imported by .*reference\.tsx/,
    ),
  });
});

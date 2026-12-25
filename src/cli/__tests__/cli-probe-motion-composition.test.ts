import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it, vi } from "vitest";
import { ensureFfmpeg } from "../../core/ffmpeg.js";
import {
  ffmpegBin,
  SINGLE_FRAME_INPUT_ARGS,
  SINGLE_FRAME_OUTPUT_ARGS,
} from "../../core/ffmpeg-binary.js";
import {
  TEST_VIDEO_CHAINED_SHOTS_TSX,
  acceptDirection,
  ctx,
  initWorkspace,
  run,
  runCapture,
  useTempWorkspace,
} from "./cli-fixtures.js";

const captured: number[][] = [];
// Set, a shot drawing a layer no take resolves is refused before capture.
const layers = { check: false };

// A real frame per requested time, in a content-hash dir, so the strip tiles without Chromium.
vi.mock("../../core/composition-capture.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../core/composition-capture.js")>();
  return {
    ...actual,
    assertCompositionLayersResolve: async (
      ...args: Parameters<typeof actual.assertCompositionLayersResolve>
    ) => {
      if (layers.check) await actual.assertCompositionLayersResolve(...args);
    },
    captureCompositionFrames: async (options: {
      videoRoot: string;
      outputDir: string;
      captureOptions: { timestamps?: number[] };
    }) => {
      const timestamps = options.captureOptions.timestamps ?? [0];
      captured.push(timestamps);
      const dir = path.join(options.outputDir, "c0ffee");
      await fs.mkdir(dir, { recursive: true });
      const ffmpeg = await ffmpegBin();
      return Promise.all(
        timestamps.map(async (timestamp) => {
          const file = path.join(dir, `at-${Math.round(timestamp * 1000)}ms.jpg`);
          await promisify(execFile)(ffmpeg, [
            "-y",
            "-v",
            "error",
            ...SINGLE_FRAME_INPUT_ARGS,
            "-f",
            "lavfi",
            "-i",
            "color=c=gray:s=128x72",
            "-frames:v",
            "1",
            ...SINGLE_FRAME_OUTPUT_ARGS,
            file,
          ]);
          return { file: path.relative(options.videoRoot, file), timestamp };
        }),
      );
    },
  };
});

vi.setConfig({ testTimeout: 30000 });

useTempWorkspace();

const ANIMATED_VIDEO_TSX = TEST_VIDEO_CHAINED_SHOTS_TSX.replace(
  "import { Composition,",
  "import { Animate, Composition,",
).replace(
  "return <Composition><Video src={motion} /></Composition>;",
  `return (
        <Composition>
          <Video src={motion} />
          <div id="title">hi</div>
          <Animate script={({ timeline }) => { timeline.to("#title", { x: 100, duration: 1 }, 0); }} />
        </Composition>
      );`,
);

async function setup(): Promise<string> {
  captured.length = 0;
  layers.check = false;
  await ensureFfmpeg();
  const { video: projectDir } = await initWorkspace(path.join(ctx.dir, "testproject"));
  await fs.writeFile(path.join(projectDir, "video.tsx"), ANIMATED_VIDEO_TSX);
  return projectDir;
}

async function writeClip(projectDir: string): Promise<void> {
  const clip = path.join(projectDir, "assets", "files", "clip.mp4");
  await fs.mkdir(path.dirname(clip), { recursive: true });
  await promisify(execFile)(await ffmpegBin(), [
    "-y",
    "-v",
    "error",
    "-f",
    "lavfi",
    "-i",
    "color=c=blue:s=64x64:d=2:r=12",
    "-pix_fmt",
    "yuv420p",
    clip,
  ]);
}

async function setupGraphicPiece(shot02: string): Promise<string> {
  const projectDir = await setup();
  await writeClip(projectDir);
  const files = {
    "direction.ts": `import { defineDirection } from "konte";
export default defineDirection({
  brief: { logline: "test" },
  characters: {},
  locations: {},
  setups: {},
  policy: { format: { fps: 30, size: { megapixels: 0.589824, delivery: { width: 1024, height: 576 } } }, lang: "en" },
  sequence: {
    lens: "mini-drama",
    pleasure: "cute",
    shots: [
      { kind: "graphic", id: "01", role: "ordinary", action: "the title card", duration: 2 },
      { kind: "graphic", id: "02", role: "hero", action: "the tea pours", duration: 2 },
    ],
  },
});
`,
    "reference.tsx": `import { adapters, asset, defineReference } from "konte";
import direction from "./direction";
export default defineReference(direction, {
  references: () => ({ pour: asset("pour", adapters.videoFile, { path: "assets/files/clip.mp4" }) }),
});
`,
    "animatic.tsx": `import { Composition, defineAnimatic } from "konte";
import direction from "./direction";
export default defineAnimatic(direction, {
  timeline: ({ graphicShot }) => ({
    shots: graphicShot("01", () => <Composition><div>card</div></Composition>)
      .nextGraphicShot("02", () => <Composition><div>pour</div></Composition>),
  }),
});
`,
    "video.tsx": `import { adapters, asset, Composition, defineVideo, Video } from "konte";
import direction from "./direction";
import reference from "./reference";
export default defineVideo(direction, {
  timeline: ({ graphicShot }) => ({
    shots: graphicShot("01", () => <Composition><div>card</div></Composition>)
      .nextGraphicShot("02", () => ${shot02}),
  }),
});
`,
  };
  for (const [name, source] of Object.entries(files)) {
    await fs.writeFile(path.join(projectDir, name), source);
  }
  await acceptDirection(projectDir);
  return projectDir;
}

describe("probe motion on a composition", () => {
  it("tiles the window on the shot's frame grid into the composition's frame cache", async () => {
    const projectDir = await setup();

    const { stdout } = await run(
      [
        "probe",
        "motion",
        "video:shot.01#composition",
        "--at",
        "1",
        "--window",
        "0.6",
        "--frames",
        "4",
      ],
      projectDir,
    );

    const strip = stdout.trim();
    expect(strip).toMatch(/strip-at1000ms-w600ms-f4\.jpg$/);
    expect(strip).toContain(path.join(".konte", "cache", "thumbnails"));
    expect(existsSync(strip)).toBe(true);
    expect(captured).toEqual([[0.7, 0.9, 1.1, 1.3]]);
  });

  it("heads each strip with its address when mixed with other targets", async () => {
    const projectDir = await setup();

    const { stdout } = await run(
      ["probe", "motion", "video:shot.01#composition", "video:shot.02#composition"],
      projectDir,
    );

    expect(stdout).toContain("# video:shot.01#composition");
    expect(stdout).toContain("# video:shot.02#composition");
    expect(stdout).toMatch(/strip-full-f16\.jpg/);
  });

  it("sweeps under --needs-review only a composition that places no video take", async () => {
    const projectDir = await setup();
    await writeClip(projectDir);
    await fs.writeFile(
      path.join(projectDir, "video.tsx"),
      TEST_VIDEO_CHAINED_SHOTS_TSX.replace(
        "import { Composition,",
        "import { adapters, Composition,",
      ).replace(
        /timeline: [\s\S]*$/,
        `timeline: ({ shot }) => ({
    shots: shot("01", () => {
      const clip = asset("clip", adapters.videoFile, { path: "assets/files/clip.mp4" });
      return <Composition><Video src={clip} /></Composition>;
    }).nextShot("02", () => <Composition><div /></Composition>),
  }),
});
`,
      ),
    );
    await acceptDirection(projectDir);

    const { stdout, stderr } = await run(
      ["probe", "motion", "--needs-review", "video", "--verbose"],
      projectDir,
    );

    expect(stdout).toContain("# video:shot.01.clip");
    expect(stdout).not.toContain("# video:shot.01#composition");
    expect(stdout).toContain("# video:shot.02#composition");
    expect(stderr).toMatch(/video:shot\.02#composition .*\n {2}action {4}\S/);
  });

  it("sweeps under --needs-review a composition placing another stage's video", async () => {
    const projectDir = await setupGraphicPiece(
      `<Composition><Video src={reference.pour} /></Composition>`,
    );
    await run(["accept", "reference", "-y"], projectDir);
    await run(["accept", "animatic", "-y"], projectDir);

    const { stdout } = await run(["probe", "motion", "--needs-review", "video"], projectDir);

    expect(stdout).toContain("# video:shot.02#composition");
    expect(stdout).not.toContain("video:shot.01#composition");
  });

  it("lists what an empty --needs-review left out, with the reason", async () => {
    const projectDir = await setupGraphicPiece(`<Composition><div>pour</div></Composition>`);
    await run(["accept", "animatic", "-y"], projectDir);

    const { stdout } = await run(["probe", "motion", "--needs-review", "video"], projectDir);
    expect(stdout).toContain("No video takes or compositions awaiting review under this scope.");
    expect(stdout).toContain("Left out (2):");
    expect(stdout).toMatch(/video:shot\.01#composition {3}.*signed off by the animatic accept/);

    const narrowed = await run(["probe", "motion", "--needs-review", "video:shot.02"], projectDir);
    expect(narrowed.stdout).toContain("Left out (1):");
    expect(narrowed.stdout).not.toContain("video:shot.01");
  });

  it("names the accepted take a left-out composition places", async () => {
    const projectDir = await setupGraphicPiece(
      `<Composition><Video src={asset("clip", adapters.videoFile, { path: "assets/files/clip.mp4" })} /></Composition>`,
    );
    await run(["accept", "animatic", "-y"], projectDir);
    await run(["accept", "video:shot.02.clip", "-y"], projectDir);

    const { stdout } = await run(["probe", "motion", "--needs-review", "video"], projectDir);
    expect(stdout).toMatch(/video:shot\.02#composition {3}.*video:shot\.02\.clip/);
  });

  it("names the compositions under a stage with no video take", async () => {
    const projectDir = await setupGraphicPiece(`<Composition><div>pour</div></Composition>`);

    const { stderr } = await runCapture(["probe", "motion", "video"], projectDir);

    expect(stderr).toContain("VARIANT_NOT_FOUND");
    expect(stderr).toContain(
      "konte probe motion video:shot.01#composition video:shot.02#composition",
    );
    expect(captured).toEqual([]);
  });

  it("leaves an undeveloped shot out of the compositions it names", async () => {
    const projectDir = await setupGraphicPiece(`<Composition><div>pour</div></Composition>`);
    const file = path.join(projectDir, "video.tsx");
    const source = await fs.readFile(file, "utf8");
    await fs.writeFile(
      file,
      source.replace(/\.nextGraphicShot\("02".*\),\n/, '.nextPendingShot("02"),\n'),
    );

    const { stderr } = await runCapture(["probe", "motion", "video"], projectDir);

    expect(stderr).toContain("konte probe motion video:shot.01#composition");
    expect(stderr).not.toContain("video:shot.02");
  });

  it("sweeps a stage whose only video is a file take not yet synced", async () => {
    const projectDir = await setupGraphicPiece(
      `<Composition><Video src={asset("clip", adapters.videoFile, { path: "assets/files/clip.mp4" })} /></Composition>`,
    );

    const { stdout } = await run(["probe", "motion", "video"], projectDir);

    expect(stdout).toContain("# video:shot.02.clip");
  });

  it("reports the address still unresolved once a file take syncs", async () => {
    const projectDir = await setupGraphicPiece(
      `<Composition><Video src={asset("clip", adapters.videoFile, { path: "assets/files/clip.mp4" })} /></Composition>`,
    );

    const { stderr } = await runCapture(
      ["probe", "motion", "video", "video:shot.01.missing"],
      projectDir,
    );

    expect(stderr).toContain('No ready variant for "video:shot.01.missing"');
  });

  it("reports the unresolved address ahead of a stage with no video take", async () => {
    const projectDir = await setupGraphicPiece(`<Composition><div>pour</div></Composition>`);

    const { stderr } = await runCapture(
      ["probe", "motion", "video:shot.01.missing", "video"],
      projectDir,
    );

    expect(stderr).toContain('No ready variant for "video:shot.01.missing"');
    expect(stderr).not.toContain("#composition");
  });

  it("refuses a shot drawing a layer no take resolves and names the generate", async () => {
    const projectDir = await setup();
    layers.check = true;

    const { stderr } = await runCapture(
      ["probe", "motion", "video:shot.01#composition", "--at", "1", "--window", "0.5"],
      projectDir,
    );

    expect(stderr).toContain("DEPENDENCY_NOT_RESOLVED");
    expect(stderr).toContain("video:shot.01.motion");
    expect(stderr).toContain("`konte generate video`");
    expect(captured).toEqual([]);
  });

  it("refuses a window with no --at, and --fps", async () => {
    const projectDir = await setup();

    const noAt = await runCapture(
      ["probe", "motion", "video:shot.01#composition", "--window", "1"],
      projectDir,
    );
    expect(noAt.stderr).toContain("INVALID_OPTION");
    expect(noAt.stderr).toContain("needs --at");

    const fps = await runCapture(
      ["probe", "motion", "video:shot.01#composition", "--fps", "native"],
      projectDir,
    );
    expect(fps.stderr).toContain("INVALID_OPTION");
    expect(captured).toEqual([]);
  });
});

describe("probe reel-thumbnails on an animated shot", () => {
  it("points each <Animate> shot at probe motion", async () => {
    const projectDir = await setup();

    const animated = await run(["probe", "reel-thumbnails", "video:shot.01"], projectDir);
    expect(animated.stdout).toContain("Next steps:");
    expect(animated.stdout).toContain("konte probe motion video:shot.01#composition --at <sec>");

    const still = await run(["probe", "reel-thumbnails", "video:shot.02"], projectDir);
    expect(still.stdout).not.toContain("Next steps:");
  });
});

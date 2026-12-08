import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KonteError } from "../errors.js";
import {
  markToolCacheReady,
  ggenCacheDir,
  moveFoundBinary,
  provisionOnce,
  resetToolCacheDir,
  toolCacheReady,
  withToolCacheLock,
} from "../tool-cache.js";
import { setWorkspaceRoot } from "../workspace-context.js";

let dir: string;

function install(...names: string[]): void {
  fs.mkdirSync(dir, { recursive: true });
  for (const name of names) fs.writeFileSync(path.join(dir, name), "");
}

beforeEach(() => {
  dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "konte-tool-cache-")), "ffmpeg-1.0");
});
afterEach(() => {
  fs.rmSync(path.dirname(dir), { recursive: true, force: true });
});

describe("tool cache readiness", () => {
  it("rejects a directory that was never marked, however complete it looks", () => {
    // What an older konte that verified nothing leaves behind, and what a prepopulated cache is.
    install("ffmpeg", "ffprobe");
    expect(toolCacheReady(dir, "pin-a", ["ffmpeg", "ffprobe"])).toBe(false);
  });

  it("rejects a directory marked for a different pin", async () => {
    install("ffmpeg", "ffprobe");
    await markToolCacheReady(dir, "pin-a");
    expect(toolCacheReady(dir, "pin-a", ["ffmpeg", "ffprobe"])).toBe(true);
    // A tag-only bump leaves the directory name alone; the pin is what moves.
    expect(toolCacheReady(dir, "pin-b", ["ffmpeg", "ffprobe"])).toBe(false);
  });

  it("rejects a marked directory an expected file has gone missing from", async () => {
    // The mark records what was verified into the directory once, not what survives in it now.
    install("ffmpeg", "ffprobe");
    await markToolCacheReady(dir, "pin-a");
    fs.rmSync(path.join(dir, "ffprobe"));
    expect(toolCacheReady(dir, "pin-a", ["ffmpeg", "ffprobe"])).toBe(false);
  });

  it("looks for a file at its path inside the directory, not just its name", async () => {
    fs.mkdirSync(path.join(dir, "nested"), { recursive: true });
    fs.writeFileSync(path.join(dir, "nested", "chrome-headless-shell"), "");
    await markToolCacheReady(dir, "pin-a");
    expect(toolCacheReady(dir, "pin-a", ["nested/chrome-headless-shell"])).toBe(true);
    expect(toolCacheReady(dir, "pin-a", ["chrome-headless-shell"])).toBe(false);
  });

  it("rejects a directory that does not exist", () => {
    expect(toolCacheReady(dir, "pin-a", ["ffmpeg"])).toBe(false);
  });

  it("clears unverified leftovers before a provision runs", () => {
    fs.mkdirSync(path.join(dir, "nested"), { recursive: true });
    fs.writeFileSync(path.join(dir, "half-extracted.zip"), "");
    resetToolCacheDir(dir);
    expect(fs.readdirSync(dir)).toEqual([]);
  });

  it("drops a stale mark along with the install it described", async () => {
    install("ffmpeg");
    await markToolCacheReady(dir, "pin-a");
    resetToolCacheDir(dir);
    expect(toolCacheReady(dir, "pin-a", ["ffmpeg"])).toBe(false);
  });
});

describe("provisioning lock", () => {
  it("serializes provisioners, so a reset never lands on another's half-finished work", async () => {
    const order: string[] = [];
    const provision = (name: string) =>
      withToolCacheLock(dir, async () => {
        order.push(`${name}:enter`);
        resetToolCacheDir(dir);
        await new Promise((resolve) => setTimeout(resolve, 20));
        fs.writeFileSync(path.join(dir, "ffmpeg"), name);
        order.push(`${name}:leave`);
      });

    await Promise.all([provision("a"), provision("b")]);

    // Interleaving would read a:enter, b:enter, … — and b's reset would have deleted a's work.
    expect(order).toEqual(
      order[0] === "a:enter"
        ? ["a:enter", "a:leave", "b:enter", "b:leave"]
        : ["b:enter", "b:leave", "a:enter", "a:leave"],
    );
    expect(fs.readFileSync(path.join(dir, "ffmpeg"), "utf-8")).toBe(order[2]!.split(":")[0]);
  });

  it("keeps its lock file outside the directory a reset empties", async () => {
    await withToolCacheLock(dir, async () => {
      resetToolCacheDir(dir);
      expect(fs.existsSync(`${dir}.lock`)).toBe(true);
    });
  });
});

describe("provisionOnce", () => {
  const spec = (fill: () => Promise<void>) => ({
    dir,
    pin: "pin-a",
    files: ["ffmpeg"],
    label: "ffmpeg 1.0",
    errorCode: "FFMPEG_SETUP_FAILED" as const,
    fill,
  });

  it("fills an emptied directory once for concurrent callers, then marks it ready", async () => {
    install("leftover");
    let fills = 0;
    const fill = async () => {
      fills++;
      expect(fs.readdirSync(dir)).toEqual([]);
      fs.writeFileSync(path.join(dir, "ffmpeg"), "");
    };
    await Promise.all([provisionOnce(spec(fill)), provisionOnce(spec(fill))]);
    expect(fills).toBe(1);
    expect(toolCacheReady(dir, "pin-a", ["ffmpeg"])).toBe(true);
    await provisionOnce(spec(fill));
    expect(fills).toBe(1);
  });

  it("surfaces a failure as its error code and retries on the next call", async () => {
    const failed = provisionOnce(
      spec(async () => {
        throw new Error("offline");
      }),
    );
    await expect(failed).rejects.toBeInstanceOf(KonteError);
    await expect(failed).rejects.toMatchObject({ code: "FFMPEG_SETUP_FAILED" });
    expect(toolCacheReady(dir, "pin-a", ["ffmpeg"])).toBe(false);

    await provisionOnce(spec(async () => fs.writeFileSync(path.join(dir, "ffmpeg"), "")));
    expect(toolCacheReady(dir, "pin-a", ["ffmpeg"])).toBe(true);
  });
});

describe("moveFoundBinary", () => {
  it("moves a binary nested anywhere in an extraction over its destination", () => {
    fs.mkdirSync(path.join(dir, "out", "ffmpeg-1.0", "bin"), { recursive: true });
    fs.writeFileSync(path.join(dir, "out", "ffmpeg-1.0", "bin", "ffmpeg"), "new");
    fs.writeFileSync(path.join(dir, "ffmpeg"), "old");
    moveFoundBinary(
      path.join(dir, "out"),
      "ffmpeg",
      path.join(dir, "ffmpeg"),
      "FFMPEG_SETUP_FAILED",
    );
    expect(fs.readFileSync(path.join(dir, "ffmpeg"), "utf-8")).toBe("new");
    expect(fs.existsSync(path.join(dir, "out", "ffmpeg-1.0", "bin", "ffmpeg"))).toBe(false);
  });

  it("refuses an extraction that holds no such binary", () => {
    install("ffprobe");
    expect(() =>
      moveFoundBinary(dir, "ffmpeg", path.join(dir, "ffmpeg"), "FFMPEG_SETUP_FAILED"),
    ).toThrow(/"ffmpeg"/);
  });
});

describe("ggenCacheDir", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    setWorkspaceRoot(null);
  });

  it("is the workspace's .konte/ggen", () => {
    vi.stubEnv("KONTE_CACHE_DIR", "");
    setWorkspaceRoot("/ws");
    expect(ggenCacheDir()).toBe(path.join("/ws", ".konte", "ggen"));
  });

  it("moves under KONTE_CACHE_DIR with the tools", () => {
    vi.stubEnv("KONTE_CACHE_DIR", "/shared");
    expect(ggenCacheDir()).toBe(path.join("/shared", "ggen"));
  });
});

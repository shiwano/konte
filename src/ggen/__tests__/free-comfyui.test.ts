import * as fs from "node:fs/promises";
import * as http from "node:http";
import type { AddressInfo } from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isLocalComfyUrl } from "../../comfyui/config.js";
import { freeLocalComfyUI } from "../free-comfyui.js";

let root: string;
let server: http.Server | undefined;

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "konte-free-comfyui-"));
});

afterEach(async () => {
  await stop();
  await fs.rm(root, { recursive: true, force: true });
});

async function stop(): Promise<void> {
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = undefined;
}

type Answer = { status: number; body?: unknown; location?: string };

async function comfyUI(
  answer: (path: string) => Answer,
): Promise<{ url: string; requests: string[]; bodies: unknown[] }> {
  const requests: string[] = [];
  const bodies: unknown[] = [];
  server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      requests.push(`${req.method} ${req.url}`);
      if (req.url === "/free") bodies.push(JSON.parse(raw));
      const { status, body, location } = answer(req.url ?? "");
      res.statusCode = status;
      if (location) res.setHeader("Location", location);
      res.end(body === undefined ? "" : JSON.stringify(body));
    });
  });
  await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { url, requests, bodies };
}

const idle = { status: 200, body: { queue_running: [], queue_pending: [] } };

async function configure(url: string): Promise<void> {
  await fs.writeFile(
    path.join(root, "konte.config.json"),
    JSON.stringify({ comfy: { comfyui: { url } } }),
  );
}

async function free(signal = new AbortController().signal): Promise<string[]> {
  const logs: string[] = [];
  await freeLocalComfyUI(root, signal, (line) => logs.push(line), 1);
  return logs;
}

describe("freeLocalComfyUI", () => {
  it("asks an idle ComfyUI on this machine to unload its models", async () => {
    const { url, requests, bodies } = await comfyUI(() => idle);
    await configure(url);
    expect(await free()).toEqual([`Asked the ComfyUI at ${url} to unload its models`]);
    expect(requests).toEqual(["GET /queue", "POST /free"]);
    expect(bodies).toEqual([{ unload_models: true, free_memory: true }]);
  });

  it("waits for the queue to empty before asking", async () => {
    let polls = 0;
    const { url, requests } = await comfyUI((p) => {
      if (p !== "/queue") return { status: 200 };
      polls += 1;
      if (polls === 1) return { status: 200, body: { queue_running: [1], queue_pending: [2] } };
      if (polls === 2) return { status: 200, body: { queue_running: [2], queue_pending: [] } };
      return idle;
    });
    await configure(url);
    expect(await free()).toEqual([
      `Waiting for the ComfyUI at ${url} to empty its queue before ggen takes the GPU`,
      `Asked the ComfyUI at ${url} to unload its models`,
    ]);
    expect(requests).toEqual(["GET /queue", "GET /queue", "GET /queue", "POST /free"]);
  });

  it("stops waiting, saying nothing more, once the job's waiter stops", async () => {
    const stopped = new AbortController();
    const { url, requests } = await comfyUI(() => {
      if (requests.length > 1) stopped.abort();
      return { status: 200, body: { queue_running: [1], queue_pending: [] } };
    });
    await configure(url);
    expect(await free(stopped.signal)).toEqual([
      `Waiting for the ComfyUI at ${url} to empty its queue before ggen takes the GPU`,
    ]);
    expect(requests).not.toContain("POST /free");
  });

  it("asks nothing of a ComfyUI on another machine, of none, or for a waiter already stopped", async () => {
    await configure("http://gpu-host:8188");
    expect(await free()).toEqual([]);
    await fs.rm(path.join(root, "konte.config.json"));
    expect(await free()).toEqual([]);

    const { url, requests } = await comfyUI(() => idle);
    await configure(url);
    expect(await free(AbortSignal.abort())).toEqual([]);
    expect(requests).toEqual([]);
  });

  it("says nothing when no ComfyUI is running", async () => {
    const { url } = await comfyUI(() => idle);
    await stop();
    await configure(url);
    expect(await free()).toEqual([]);
  });

  it("logs a ComfyUI that fails or redirects, follows no redirect, and goes on", async () => {
    const failing = await comfyUI((p) => (p === "/free" ? { status: 500 } : idle));
    await configure(failing.url);
    expect(await free()).toEqual([
      expect.stringContaining(`Could not ask the ComfyUI at ${failing.url} to unload its models`),
    ]);
    await stop();

    const redirecting = await comfyUI((p) =>
      p === "/free" ? { status: 307, location: "/elsewhere" } : idle,
    );
    await configure(redirecting.url);
    expect(await free()).toEqual([expect.stringContaining("Could not ask")]);
    expect(redirecting.requests).toEqual(["GET /queue", "POST /free"]);
  });
});

describe("isLocalComfyUrl", () => {
  it("holds a loopback host alone local", () => {
    expect(isLocalComfyUrl("http://localhost:8188")).toBe(true);
    expect(isLocalComfyUrl("http://127.0.0.1:8188")).toBe(true);
    expect(isLocalComfyUrl("http://127.1.2.3:8188")).toBe(true);
    expect(isLocalComfyUrl("http://[::1]:8188")).toBe(true);
    expect(isLocalComfyUrl("http://127.example.com:8188")).toBe(false);
    expect(isLocalComfyUrl("http://192.168.1.5:8188")).toBe(false);
  });
});

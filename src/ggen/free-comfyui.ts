import { isLocalComfyUrl, resolveComfyUIConfig } from "../comfyui/config.js";
import { ComfyUIHttpClient } from "../comfyui/http-client.js";
import { errorMessage } from "../core/errors.js";
import { sleep } from "../core/sleep.js";

const REQUEST_TIMEOUT_MS = 3000;
const QUEUE_POLL_MS = 2000;

// A ComfyUI on this machine holds the GPU memory a local ggen job needs. It frees it only between
// prompts, so the job waits for its queue to empty; one not running holds none.
export async function freeLocalComfyUI(
  workspaceRoot: string,
  signal: AbortSignal,
  onLog?: (line: string) => void,
  pollMs = QUEUE_POLL_MS,
): Promise<void> {
  const { baseUrl, headers } = await resolveComfyUIConfig(workspaceRoot);
  if (baseUrl === "" || !isLocalComfyUrl(baseUrl)) return;
  const client = new ComfyUIHttpClient(baseUrl, { headers });
  const request = (): AbortSignal =>
    AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]);
  try {
    let announced = false;
    for (;;) {
      const queue = await client.reachQueue(request());
      if (queue === null) return;
      if (queue.queue_running.length === 0 && queue.queue_pending.length === 0) break;
      if (!announced) {
        announced = true;
        onLog?.(
          `Waiting for the ComfyUI at ${baseUrl} to empty its queue before ggen takes the GPU`,
        );
      }
      await sleep(pollMs);
      if (signal.aborted) return;
    }
    if (await client.freeMemory(request())) {
      onLog?.(`Asked the ComfyUI at ${baseUrl} to unload its models`);
    }
  } catch (error) {
    if (signal.aborted) return;
    onLog?.(`Could not ask the ComfyUI at ${baseUrl} to unload its models: ${errorMessage(error)}`);
  }
}

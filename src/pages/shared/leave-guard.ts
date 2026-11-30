import { useEffect } from "react";

let dropped = false;

/** Lets the page go unasked: its work is saved and it is closing itself. */
export function dropLeaveGuards(): void {
  dropped = true;
}

/** Asks before the page unloads while `dirty`. */
export function useLeaveGuard(dirty: boolean): void {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dropped) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);
}

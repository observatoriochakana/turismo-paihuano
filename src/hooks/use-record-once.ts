import { useEffect } from "react";
import { isStaffDevice } from "@/lib/admin-session.ts";

// Runs `record` at most once per browser session for the given key, so reloads
// and React's dev double-mount don't inflate the counters. Admin and entrepreneur devices never count.
export function useRecordOncePerSession(key: string | null, record: () => Promise<unknown>) {
  useEffect(() => {
    if (!key || isStaffDevice()) return;
    const storageKey = `visit:${key}`;
    try {
      if (sessionStorage.getItem(storageKey)) return;
      sessionStorage.setItem(storageKey, "1");
    } catch {
      // Storage unavailable (private mode): still count the visit.
    }
    void record();
    // `record` is a stable Convex mutation; only re-run when the key changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

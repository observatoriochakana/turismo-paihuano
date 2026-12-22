import { useState } from "react";
import { ConvexError } from "convex/values";
import { toast } from "sonner";

export function errorMessage(error: unknown, fallback: string) {
  return error instanceof ConvexError && typeof error.data?.message === "string" ? error.data.message : fallback;
}

// Runs an admin mutation with a pending flag and success/error toasts.
// Resolves to true on success so callers can reset their inputs.
export function useAdminAction() {
  const [pending, setPending] = useState(false);
  const run = async (action: () => Promise<unknown>, success: string, failure = "No se pudo guardar") => {
    setPending(true);
    try {
      await action();
      toast.success(success);
      return true;
    } catch (error) {
      toast.error(errorMessage(error, failure));
      return false;
    } finally {
      setPending(false);
    }
  };
  return { pending, run };
}

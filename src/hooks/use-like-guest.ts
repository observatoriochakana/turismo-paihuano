import { useEffect, useState } from "react";
import { getDeviceId } from "@/lib/device-id.ts";
import { useEntrepreneurEmail, useSubscriberEmail } from "@/lib/access.ts";

export type LikeGuest = { email: string; deviceId: string };

// Computed once per page load and shared by every heart on screen.
let deviceIdPromise: Promise<string> | null = null;
let cachedDeviceId: string | null = null;

function loadDeviceId(): Promise<string> {
  deviceIdPromise ??= getDeviceId().then((id) => (cachedDeviceId = id));
  return deviceIdPromise;
}

// Identity for liking without an account: the email that unlocked the guide on this
// device (paid subscriber first, then released entrepreneur). Undefined = none.
export function useLikeGuest(): LikeGuest | undefined {
  // Both hooks always run (no short-circuit) to keep the hook order stable.
  const subscriberEmail = useSubscriberEmail();
  const entrepreneurEmail = useEntrepreneurEmail();
  const email = subscriberEmail ?? entrepreneurEmail;
  const [deviceId, setDeviceId] = useState<string | null>(cachedDeviceId);

  // Hashing the device traits is async (Web Crypto), so it can't be done during render.
  useEffect(() => {
    if (!email || deviceId) return;
    let alive = true;
    loadDeviceId()
      .then((id) => alive && setDeviceId(id))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [email, deviceId]);

  return email && deviceId ? { email, deviceId } : undefined;
}

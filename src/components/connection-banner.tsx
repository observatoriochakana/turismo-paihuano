import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CloudOff, Wifi } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useOnline } from "@/lib/offline-cache.ts";
import { usePremiumReady } from "@/lib/premium-pack.ts";

// Small floating pill that tells the tourist when the app is using saved data,
// and briefly confirms when the signal comes back.
export default function ConnectionBanner() {
  const online = useOnline();
  const premium = usePremiumReady();
  const { t } = useTranslation();
  const [prevOnline, setPrevOnline] = useState(online);
  const [showBack, setShowBack] = useState(false);

  // Detect the "back online" moment during render instead of in an effect.
  if (online !== prevOnline) {
    setPrevOnline(online);
    setShowBack(online);
  }

  useEffect(() => {
    if (!showBack) return;
    const t = setTimeout(() => setShowBack(false), 3500);
    return () => clearTimeout(t);
  }, [showBack]);

  const visible = !online || showBack;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={online ? "online" : "offline"}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          role="status"
          className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
        >
          <div
            className={
              online
                ? "flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg"
                : "flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-sm font-medium text-secondary-foreground shadow-lg"
            }
          >
            {online ? <Wifi className="size-4 shrink-0" /> : <CloudOff className="size-4 shrink-0" />}
            {t(online ? "connection.back" : premium ? "connection.offlinePremium" : "connection.offline")}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

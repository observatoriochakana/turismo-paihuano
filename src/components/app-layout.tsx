import { Outlet } from "react-router-dom";
import AppHeader from "./app-header.tsx";
import AppFooter from "./app-footer.tsx";
import ConnectionBanner from "./connection-banner.tsx";
import AssistantWidget from "./assistant/assistant-widget.tsx";
import SeoHead from "./seo-head.tsx";
import { useGuideSync } from "@/lib/offline-cache.ts";
import { usePremiumPackSync } from "@/lib/premium-pack.ts";
import { useReviewQueueSync } from "@/lib/review-queue.ts";
import { useCheckoutReturn } from "@/hooks/use-checkout-return.ts";

export default function AppLayout() {
  useGuideSync();
  usePremiumPackSync();
  useReviewQueueSync();
  useCheckoutReturn();
  return (
    <div className="flex min-h-screen flex-col">
      <SeoHead />
      <AppHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <AppFooter />
      <AssistantWidget />
      <ConnectionBanner />
    </div>
  );
}

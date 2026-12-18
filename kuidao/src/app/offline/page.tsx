import { OfflineScreen } from "@/components/pwa/offline-screen";

export const metadata = { title: "Offline" };
export const dynamic = "force-static";

export default function OfflinePage() {
  return <OfflineScreen />;
}

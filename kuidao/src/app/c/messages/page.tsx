import { redirect } from "next/navigation";
import { CaregiverMessagesShell } from "@/components/live/caregiver-messages-shell";
import { LiveMessages } from "@/components/live/live-messages";
import { getSession } from "@/server/auth";
import { messageThreads, threadMessages } from "@/server/message-queries";

export const metadata = { title: "Messages" };

export default async function CaregiverMessagesPage({ searchParams }: { searchParams: Promise<{ with?: string | string[] }> }) {
  const s = await getSession();
  if (!s) redirect("/caregivers/sign-in");
  if (s.user.kind !== "caregiver") redirect("/app/messages");
  const w = (await searchParams).with;
  const openId = typeof w === "string" ? w : null;
  const threads = await messageThreads("caregiver", s.user.id);
  const messages = threads.some((t) => t.id === openId) ? await threadMessages(openId!, s.user.id) : [];
  return (
    <CaregiverMessagesShell>
      <LiveMessages side="caregiver" threads={threads} openId={openId} messages={messages} />
    </CaregiverMessagesShell>
  );
}

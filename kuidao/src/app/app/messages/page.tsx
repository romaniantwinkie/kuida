import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { LiveMessages } from "@/components/live/live-messages";
import { MessagesInbox } from "@/components/messages-inbox";
import { PageHead } from "@/components/page-head";
import { Card } from "@/components/ui/card";
import { getSession } from "@/server/auth";
import { messageThreads, threadMessages } from "@/server/message-queries";

export const metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ with?: string | string[] }> }) {
  const s = await getSession();
  if (!s?.agency) {
    return (
      <Suspense>
        <MessagesInbox />
      </Suspense>
    );
  }
  if (s.agency.status !== "approved") {
    return (
      <Card className="mx-auto max-w-lg p-8 text-center">
        <ShieldCheck className="mx-auto size-8 text-info" />
        <p className="mt-4 text-lg font-semibold">Messages open once your license is verified</p>
        <p className="mt-2 text-sm text-muted">We check every agency&apos;s state license before it can contact caregivers. This usually takes one business day.</p>
      </Card>
    );
  }
  const w = (await searchParams).with;
  const openId = typeof w === "string" ? w : null;
  const threads = await messageThreads("agency", s.agency.id);
  const messages = threads.some((t) => t.id === openId) ? await threadMessages(s.agency.id, openId!) : [];
  return (
    <>
      <PageHead eyebrow="Inbox" title="Messages" sub="Talk with caregivers you're connected with. Phone numbers stay private on both sides." />
      <LiveMessages side="agency" threads={threads} openId={openId} messages={messages} />
    </>
  );
}

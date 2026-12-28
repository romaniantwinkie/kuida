"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Lock, MessageSquare, Send } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useLang } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { markRead, sendMessage } from "@/server/actions/messages";
import type { MessageThread, Side, ThreadMessage } from "@/server/message-queries";

const REFRESH_MS = 15_000;

/**
 * Inbox shared by both sides: conversation list + open thread. The console is in English;
 * the caregiver app follows the language toggle and always shows one pane at a time.
 */
export function LiveMessages({ side, threads, openId, messages }: { side: Side; threads: MessageThread[]; openId: string | null; messages: ThreadMessage[] }) {
  const [caregiverLang] = useLang();
  const es = side === "caregiver" && caregiverLang === "es";
  const t = (c: { en: string; es: string }) => (es ? c.es : c.en);
  const router = useRouter();
  const base = side === "agency" ? "/app/messages" : "/c/messages";
  const open = threads.find((x) => x.id === openId);
  const split = side === "agency";
  // Spaces are normalized because Node and browsers use different ones around "AM".
  const when = (d: Date, tz: string) =>
    new Intl.DateTimeFormat(es ? "es-US" : "en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: tz }).format(new Date(d)).replace(/\s/g, " ");

  // New messages show up without a reload while the page is on screen.
  useEffect(() => {
    const check = () => document.visibilityState === "visible" && router.refresh();
    const id = setInterval(check, REFRESH_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router]);

  const unread = open?.unread ?? 0;
  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => {
    if (openId && unread > 0 && lastId) void markRead(openId, lastId);
  }, [openId, unread, lastId]);

  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [openId, lastId]);

  if (threads.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={MessageSquare}
          title={t({ en: "No conversations yet", es: "Aún no hay conversaciones" })}
          body={
            side === "agency"
              ? "Once a caregiver accepts your request to connect, you can message them here."
              : t({ en: "When you connect with an agency, you can message each other here.", es: "Cuando conectes con una agencia, podrán escribirse aquí." })
          }
        />
      </Card>
    );
  }

  return (
    <>
      {openId && !open && (
        <p role="status" className="mb-4 rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm">
          {t({ en: "That conversation isn't available. You can message the people you're connected with.", es: "Esa conversación no está disponible. Puedes escribir a las agencias con las que conectaste." })}
        </p>
      )}
      <Card className={cn("grid h-[calc(100dvh-13rem)] min-h-[480px] grid-rows-1 overflow-hidden", split && "md:grid-cols-[320px_1fr]")}>
        <ul className={cn("divide-y divide-line overflow-y-auto border-line", split && "md:border-r", open && (split ? "hidden md:block" : "hidden"))} aria-label={t({ en: "Conversations", es: "Conversaciones" })}>
          {threads.map((x) => (
            <li key={x.id}>
              <Link
                href={`${base}?with=${x.id}`}
                aria-current={x.id === openId ? "true" : undefined}
                className={cn("flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2", x.id === openId && "bg-brand-soft/50")}
              >
                <Face thread={x} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{x.name}</span>
                    {x.lastAt && <span className="shrink-0 text-xs text-muted">{when(x.lastAt, x.timezone)}</span>}
                  </span>
                  <span className="block truncate text-sm text-muted">
                    {x.lastBody ? `${x.lastSender === side ? t({ en: "You: ", es: "Tú: " }) : ""}${x.lastBody}` : t({ en: "Start the conversation", es: "Empieza la conversación" })}
                  </span>
                </span>
                {x.unread > 0 && (
                  <span className="min-w-6 rounded-full bg-brand px-2 py-0.5 text-center text-xs font-semibold text-brand-ink">
                    {x.unread} <span className="sr-only">{t({ en: "unread", es: "sin leer" })}</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>

        {open ? (
          <section className="flex min-h-0 min-w-0 flex-col" aria-label={t({ en: `Conversation with ${open.name}`, es: `Conversación con ${open.name}` })}>
            <div className="flex items-center gap-2 border-b border-line px-2 py-2 md:px-4">
              <Link
                href={base}
                aria-label={t({ en: "Back to conversations", es: "Volver a las conversaciones" })}
                className={cn("grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink", split && "md:hidden")}
              >
                <ArrowLeft className="size-5" />
              </Link>
              <Face thread={open} />
              {open.hasProfile ? (
                <Link href={`/app/caregivers/${open.id}`} className="inline-flex min-h-11 min-w-0 items-center font-semibold hover:underline">
                  <span className="truncate">{open.name}</span>
                </Link>
              ) : (
                <span className="min-w-0 truncate font-semibold">{open.name}</span>
              )}
            </div>
            {/* Focusable so the history can be scrolled from the keyboard. */}
            <ol ref={list} tabIndex={0} aria-label={t({ en: "Messages", es: "Mensajes" })} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 md:p-6">
              {messages.length === 0 && <li className="text-center text-sm text-muted">{t({ en: `Say hello to ${open.name}`, es: `Saluda a ${open.name}` })}</li>}
              {messages.map((m) => {
                const mine = m.sender === side;
                return (
                  <li key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                    <div className={cn("max-w-[80%] rounded-2xl px-4 py-2", mine ? "rounded-br-md bg-brand text-brand-ink" : "rounded-bl-md bg-surface-2")}>
                      <span className="sr-only">{mine ? t({ en: "You:", es: "Tú:" }) : `${open.name}:`}</span>
                      <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
                      <p className={cn("mt-1 text-xs", mine ? "text-brand-ink/80" : "text-muted")}>{when(m.at, open.timezone)}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
            {open.canSend ? (
              <Composer key={open.id} to={open} es={es} t={t} />
            ) : (
              <p className="border-t border-line p-4 text-sm text-muted">
                {t({ en: "You can't send messages right now because this agency's license isn't verified.", es: "Ahora no puedes escribir porque la licencia de esta agencia no está verificada." })}
              </p>
            )}
          </section>
        ) : (
          split && (
            <div className="hidden md:block">
              <EmptyState icon={MessageSquare} title="Pick a conversation" body="Everyone in your office shares this inbox." className="h-full justify-center" />
            </div>
          )
        )}
      </Card>
    </>
  );
}

function Face({ thread: x }: { thread: MessageThread }) {
  return x.photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={x.photo} alt="" className="size-10 shrink-0 rounded-full object-cover ring-1 ring-line" />
  ) : (
    <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
      {x.name.charAt(0)}
    </span>
  );
}

function Composer({ to, es, t }: { to: MessageThread; es: boolean; t: (c: { en: string; es: string }) => string }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const failed = t({ en: "Your message wasn't sent. Check your connection and try again.", es: "Tu mensaje no se envió. Revisa tu conexión e inténtalo otra vez." });

  function send(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    start(async () => {
      const r = await sendMessage(to.id, draft, es).catch(() => ({ ok: false as const, error: failed }));
      if (!r.ok) return setError(r.error);
      setDraft("");
    });
  }

  return (
    <form onSubmit={send} className="border-t border-line p-4">
      <label htmlFor="msg" className="text-xs font-medium text-muted">
        {t({ en: `Message ${to.name}`, es: `Mensaje para ${to.name}` })}
      </label>
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-danger">
          {error}
        </p>
      )}
      <div className="mt-1 flex items-end gap-2">
        <textarea
          id="msg"
          rows={2}
          maxLength={2000}
          value={draft}
          readOnly={pending}
          enterKeyHint="send"
          aria-describedby="msg-privacy"
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }}
          className="field mt-0 h-auto min-w-0 flex-1 resize-none py-2"
          autoComplete="off"
        />
        <button
          type="submit"
          aria-disabled={pending}
          className={cn("grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-ink hover:bg-brand/90", pending && "opacity-50")}
          aria-label={t({ en: "Send message", es: "Enviar mensaje" })}
        >
          <Send className="size-4" />
        </button>
      </div>
      <p id="msg-privacy" className="mt-2 flex items-start gap-2 text-xs text-muted">
        <Lock className="mt-0.5 size-3.5 shrink-0" />
        {t({ en: "Don't include client names, addresses or health details.", es: "No escribas nombres, direcciones ni datos de salud de los clientes." })}
      </p>
    </form>
  );
}

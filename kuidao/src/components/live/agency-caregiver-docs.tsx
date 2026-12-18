"use client";

import { useState, useTransition } from "react";
import { Eye, FileCheck2, Lock, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { docByKey, type Requirement } from "@/lib/documents";
import { requestConnection } from "@/server/actions/connect";
import { requestDocuments } from "@/server/actions/vault";
import { useLang } from "@/lib/i18n";
import { serverMsg } from "@/lib/server-errors-es";

type Shared = { docKey: string; label: string; expiresOn: string | null; shareEnds: Date };

/** What this office can see of a caregiver's documents, checked against its own required list. */
export function AgencyCaregiverDocs({
  caregiverId,
  firstName,
  checklist,
  shared,
  inVault,
  requested,
  connection,
}: {
  caregiverId: string;
  firstName: string;
  checklist: Requirement[];
  shared: Shared[];
  inVault: string[];
  requested: string[];
  connection: "requested" | "connected" | "declined" | null;
}) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [lang] = useLang();
  const t = (c: { en: string; es: string }) => c[lang];
  const day = (d: Date | string) => new Date(d).toLocaleDateString(lang === "es" ? "es-US" : "en-US", { month: "short", day: "numeric" });
  const [asked, setAsked] = useState<string[]>(requested);
  const [conn, setConn] = useState(connection);
  const byKey = new Map(shared.map((s) => [s.docKey, s]));
  const required = checklist.filter((d) => d.status === "required");
  const have = required.filter((d) => byKey.has(d.key)).length;
  const missing = checklist.filter((d) => !byKey.has(d.key) && !asked.includes(d.key) && (!docByKey(d.key)?.sensitive || conn === "connected"));

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <FileCheck2 className="size-4" /> {t({ en: "Documents", es: "Documentos" })}
          </span>
        }
        subtitle={t({ en: `${have} of your ${required.length} required documents shared with you`, es: `${have} de sus ${required.length} documentos requeridos compartidos con usted` })}
        action={
          conn === "connected" ? (
            <Badge tone="ok">{t({ en: "Connected", es: "Conectado" })}</Badge>
          ) : conn === "requested" ? (
            <Badge tone="info">{t({ en: "Request sent", es: "Solicitud enviada" })}</Badge>
          ) : (
            <Button
              size="sm"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await requestConnection(caregiverId);
                  if (!r.ok) return toast(serverMsg(r.error, lang));
                  setConn("requested");
                  toast(t({ en: `Request sent to ${firstName}`, es: `Solicitud enviada a ${firstName}` }));
                })
              }
            >
              {t({ en: "Connect", es: "Conectar" })}
            </Button>
          )
        }
      />
      <ul className="divide-y divide-line">
        {checklist.map((d) => {
          const s = byKey.get(d.key);
          const sensitive = docByKey(d.key)?.sensitive;
          const expired = s?.expiresOn && Date.parse(s.expiresOn) < Date.now();
          return (
            <li key={d.key} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{lang === "es" && d.es ? d.es : d.en}</span>
                {d.status === "optional" && <span className="text-muted">{t({ en: " · optional", es: " · opcional" })}</span>}
                <span className="block text-xs text-muted">
                  {s
                    ? `${s.expiresOn ? `${expired ? t({ en: "Expired", es: "Venció" }) : t({ en: "Valid until", es: "Válido hasta" })} ${s.expiresOn} · ` : ""}${t({ en: "shared until", es: "compartido hasta" })} ${day(s.shareEnds)}`
                    : asked.includes(d.key)
                      ? t({ en: "You asked for this", es: "Usted lo pidió" })
                      : inVault.includes(d.key)
                        ? sensitive && conn !== "connected"
                          ? t({ en: "In their vault · shared only after you connect", es: "En su archivo · se comparte solo al conectarse" })
                          : t({ en: "In their vault, not shared with you yet", es: "En su archivo, aún no compartido con usted" })
                        : t({ en: "Not in their vault yet", es: "Aún no está en su archivo" })}
                </span>
              </span>
              {sensitive && !s && <Lock className="size-4 text-muted" aria-label={t({ en: "Sensitive document", es: "Documento sensible" })} />}
              {s ? (
                <a
                  href={`/api/vault/${caregiverId}/${d.key}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-4 font-medium hover:bg-surface-2"
                >
                  <Eye className="size-4" /> {t({ en: "View", es: "Ver" })}
                </a>
              ) : (
                <Badge tone={asked.includes(d.key) ? "info" : "muted"}>{asked.includes(d.key) ? t({ en: "Requested", es: "Pedido" }) : t({ en: "Not shared", es: "No compartido" })}</Badge>
              )}
            </li>
          );
        })}
      </ul>
      {missing.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
          <p className="text-sm text-muted">
            {t({ en: `${firstName} chooses what to share. Every view is logged and shown to them.`, es: `${firstName} decide qué compartir. Cada vista queda registrada y se le muestra.` })}
          </p>
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const keys = missing.map((d) => d.key);
                const r = await requestDocuments(caregiverId, keys);
                if (!r.ok) return toast(serverMsg(r.error, lang));
                setAsked((a) => [...a, ...keys]);
                toast(t({ en: `Asked ${firstName} for ${keys.length} documents`, es: `Le pidió ${keys.length} documentos a ${firstName}` }));
              })
            }
          >
            <Send className="size-4" /> {t({ en: `Request the ${missing.length} missing`, es: `Pedir los ${missing.length} que faltan` })}
          </Button>
        </div>
      )}
    </Card>
  );
}

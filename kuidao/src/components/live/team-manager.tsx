"use client";

import { FormEvent, useState, useTransition } from "react";
import { UserMinus, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { useToast } from "@/components/ui/toast";
import { inviteTeammate, removeTeammate } from "@/server/actions/agency";
import { useLang } from "@/lib/i18n";
import { serverMsg } from "@/lib/server-errors-es";

type Member = { userId: string; email: string; name: string | null; role: "owner" | "scheduler"; lastLogin: string | null };

export function TeamManager({ members, isOwner, me }: { members: Member[]; isOwner: boolean; me: string }) {
  const [email, setEmail] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const [lang] = useLang();
  const t = (c: { en: string; es: string }) => c[lang];

  function invite(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await inviteTeammate({ email });
      if (!r.ok) return setErr(serverMsg(r.error, lang));
      toast(t({ en: `Invite sent to ${email.trim()}`, es: `Invitación enviada a ${email.trim()}` }));
      setEmail("");
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <Card className="divide-y divide-line">
        {members.map((m) => (
          <div key={m.userId} className="flex items-center gap-4 px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{m.name ?? m.email}</p>
              <p className="truncate text-sm text-muted">
                {m.name ? `${m.email} · ` : ""}
                {m.lastLogin ? t({ en: `Last login ${m.lastLogin}`, es: `Última entrada ${m.lastLogin}` }) : t({ en: "Hasn't logged in yet", es: "Aún no ha entrado" })}
              </p>
            </div>
            <Badge tone={m.role === "owner" ? "brand" : "muted"}>{m.role === "owner" ? t({ en: "Owner", es: "Dueño" }) : t({ en: "Scheduler", es: "Coordinador" })}</Badge>
            {isOwner && m.userId !== me && (
              <IconButton label={t({ en: `Remove ${m.email}`, es: `Quitar a ${m.email}` })} tooltipSide="left" onClick={() => setRemoving(m)}>
                <UserMinus className="size-4" />
              </IconButton>
            )}
          </div>
        ))}
      </Card>

      {isOwner ? (
        <Card className="p-5">
          <h2 className="font-semibold">{t({ en: "Invite a teammate", es: "Invitar a un compañero" })}</h2>
          <p className="mt-1 text-sm text-muted">{t({ en: "Schedulers can add and edit shifts. They log in with an emailed code.", es: "Los coordinadores pueden agregar y editar turnos. Entran con un código por correo." })}</p>
          <form onSubmit={invite} className="mt-4 space-y-3" noValidate>
            <Field
              label={t({ en: "Work email", es: "Correo de trabajo" })}
              type="email"
              value={email}
              onValue={(v) => {
                setEmail(v);
                setErr(null);
              }}
              serverError={err}
            />
            <Button type="submit" className="w-full" disabled={pending || !email.trim()}>
              <UserPlus className="size-4" /> {pending ? t({ en: "Sending…", es: "Enviando…" }) : t({ en: "Send invite", es: "Enviar invitación" })}
            </Button>
          </form>
        </Card>
      ) : (
        <Card className="p-5 text-sm text-muted">{t({ en: "Only the office owner can invite or remove teammates.", es: "Solo el dueño de la oficina puede invitar o quitar compañeros." })}</Card>
      )}

      <Dialog open={Boolean(removing)} onClose={() => setRemoving(null)} label={t({ en: "Remove teammate", es: "Quitar compañero" })}>
        {removing && (
          <div className="p-6">
            <h2 className="text-lg font-semibold">{t({ en: `Remove ${removing.email}?`, es: `¿Quitar a ${removing.email}?` })}</h2>
            <p className="mt-2 text-sm text-muted">{t({ en: "They're logged out right away and lose access to this office. You can invite them again later.", es: "Se cierra su sesión de inmediato y pierde el acceso a esta oficina. Puede invitarlo de nuevo más adelante." })}</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setRemoving(null)} data-autofocus>
                {t({ en: "Keep teammate", es: "Mantener compañero" })}
              </Button>
              <Button
                className="bg-danger text-white hover:bg-danger/90"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await removeTeammate(removing.userId);
                    toast(r.ok ? t({ en: `${removing.email} removed`, es: `${removing.email} fue quitado` }) : serverMsg(r.error, lang));
                    setRemoving(null);
                  })
                }
              >
                {t({ en: `Remove ${removing.email}`, es: `Quitar a ${removing.email}` })}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

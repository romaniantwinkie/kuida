"use client";

import { FormEvent, useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, CheckCircle2, Gift, Save } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, firstInvalid, required } from "@/components/ui/field";
import { useDraft } from "@/lib/drafts";
import { lookupZip } from "@/lib/geocode";
import { FOUNDING_OFFER, PLANS } from "@/lib/product";
import { useLang } from "@/lib/i18n";
import { CodeStep } from "@/components/auth/code-step";
import { signupAgency } from "@/server/actions/auth";
import { AGENCY_TYPES } from "@/lib/catalog";

const TYPE_ES: Record<(typeof AGENCY_TYPES)[number], string> = {
  "Home health agency": "Agencia de salud en el hogar",
  "Home care (non-medical) agency": "Agencia de cuidado en casa (no médico)",
  "Nurse registry": "Registro de enfermería",
};

/** One page: the office, its license and a work email. Every office gets the same plan, so there's no plan step. */
export function AgencySignupForm({ initialPlan, live }: { initialPlan: string; live: boolean }) {
  const [lang] = useLang();
  const es = lang === "es";
  const t = <T,>(p: { en: T; es: T }) => p[lang];
  const [serverError, setServerError] = useState<{ field?: string; error: string } | null>(null);
  const [pending, start] = useTransition();
  const [codeFor, setCodeFor] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const draft = useDraft("cercana-draft-agency", {
    name: "",
    zip: "",
    city: "",
    state: "",
    type: "Home health agency",
    license: "",
    email: "",
    plan: initialPlan,
  });
  const d = draft.value;
  const form = useRef<HTMLFormElement>(null);
  const [zipNote, setZipNote] = useState<"none" | "down" | null>(null);
  const group = d.plan === "network";
  const plan = PLANS.find((p) => p.id === d.plan) ?? PLANS[0];

  const email = (v: string) =>
    !v.trim()
      ? t({ en: "Enter your work email so we can send your login code.", es: "Escriba su correo del trabajo para enviarle el código de acceso." })
      : /^\S+@\S+\.\S+$/.test(v)
        ? null
        : t({ en: "Enter an email like name@agency.com.", es: "Escriba un correo como nombre@agencia.com." });

  // ZIP → city/state (no separate city and state fields).
  useEffect(() => {
    if (!/^\d{5}$/.test(d.zip)) return;
    let on = true;
    lookupZip(d.zip)
      .then((r) => {
        if (!on) return;
        if (r) {
          draft.patch({ city: r.city, state: r.stateAbbr });
          setZipNote(null);
        } else setZipNote("none");
      })
      .catch(() => on && setZipNote("down"));
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.zip]);

  /** The server answers in English; say the same thing in Spanish for the answers people actually hit. */
  const serverMsg = (r: { field?: string; error: string }) => {
    if (!es) return r.error;
    if (r.field === "email" && /already/.test(r.error)) return "Este correo ya tiene una cuenta en Cercana. Entre con él.";
    if (/highlighted/.test(r.error)) return "Revise el campo marcado e inténtelo de nuevo.";
    return r.error;
  };

  function submit(e: FormEvent) {
    e.preventDefault();
    if (form.current && firstInvalid(form.current)) return;
    if (!live) {
      setDone(true);
      draft.clear();
      return;
    }
    start(async () => {
      const r = await signupAgency({ name: d.name, zip: d.zip, type: d.type as (typeof AGENCY_TYPES)[number], license: d.license, email: d.email, plan: d.plan });
      if (r.ok) {
        setCodeFor(d.email.trim().toLowerCase());
        draft.clear();
      } else setServerError(r);
    });
  }
  const fe = (f: string) => (serverError?.field === f ? serverMsg(serverError) : null);

  return (
    <main className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <p className="eyebrow">{t({ en: "Agency", es: "Agencia" })}</p>
      <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">{t({ en: "Create your office", es: "Cree su oficina" })}</h1>
      <p className="mt-2 text-sm text-muted">
        {t({
          en: "For licensed home health agencies, home care agencies and nurse registries, in any state.",
          es: "Para agencias de salud en el hogar, agencias de cuidado en casa y registros de enfermería con licencia, en cualquier estado.",
        })}
      </p>

      <div className="mt-8 rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
        {codeFor ? (
          <div>
            <h2 className="text-2xl font-semibold">{t({ en: "Confirm your email", es: "Confirme su correo" })}</h2>
            <p className="mb-5 mt-2 text-sm text-muted">
              {t({
                en: "Your office is created. Enter the code to log in. We check your license within one business day; you can add shifts meanwhile.",
                es: "Su oficina está creada. Escriba el código para entrar. Verificamos su licencia en un día hábil; mientras tanto puede agregar turnos.",
              })}
            </p>
            <CodeStep email={codeFor} es={es} />
          </div>
        ) : done ? (
          <div className="text-center">
            <CheckCircle2 aria-hidden="true" className="mx-auto size-12 text-brand" />
            <h2 className="mt-4 text-2xl font-semibold">{t({ en: "This preview doesn't save offices", es: "Esta vista previa no guarda oficinas" })}</h2>
            <p className="mt-2 text-sm text-muted">{t({ en: "The demo office works with sample data.", es: "La oficina de prueba funciona con datos de ejemplo." })}</p>
            <ButtonLink href="/app" className="mt-6">
              {t({ en: "Open the demo office", es: "Abrir la oficina de prueba" })} <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </div>
        ) : (
          <form ref={form} onSubmit={submit} noValidate>
            {draft.restored && (
              <p className="mb-6 flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-4 py-2 text-sm">
                {t({ en: "We kept what you typed last time.", es: "Guardamos lo que escribió la última vez." })}
                <button type="button" onClick={draft.clear} className="min-h-11 font-medium text-brand hover:underline">
                  {t({ en: "Start over", es: "Empezar de nuevo" })}
                </button>
              </p>
            )}
            <div className="space-y-4">
              <Field
                label={t({ en: "Agency legal name", es: "Nombre legal de la agencia" })}
                data-required
                value={d.name}
                onValue={(v) => draft.patch({ name: v })}
                validate={required(t({ en: "Enter your agency's legal name as it appears on your license.", es: "Escriba el nombre legal de su agencia tal como aparece en la licencia." }))}
                serverError={fe("name")}
                autoComplete="organization"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label={t({ en: "Office ZIP code", es: "Código postal de la oficina" })}
                  data-required
                  inputMode="numeric"
                  maxLength={5}
                  value={d.zip}
                  onValue={(v) => draft.patch({ zip: v.replace(/\D/g, "") })}
                  validate={(v) => (/^\d{5}$/.test(v) ? null : t({ en: "Enter the 5-digit ZIP code of your office.", es: "Escriba el código postal de 5 dígitos de su oficina." }))}
                  hint={
                    zipNote === "none"
                      ? t({ en: "We couldn't match that ZIP code. Check the 5 digits.", es: "No encontramos ese código postal. Revise los 5 dígitos." })
                      : zipNote === "down"
                        ? t({ en: "We'll confirm your city later.", es: "Confirmaremos su ciudad más tarde." })
                        : d.city
                          ? `${d.city}, ${d.state}`
                          : t({ en: "We'll fill in your city and state.", es: "Completamos la ciudad y el estado." })
                  }
                  serverError={fe("zip")}
                  autoComplete="postal-code"
                />
                <label className="block text-sm font-medium">
                  {t({ en: "Agency type", es: "Tipo de agencia" })}
                  <select className="field" value={d.type} onChange={(e) => draft.patch({ type: e.target.value })}>
                    {AGENCY_TYPES.map((x) => (
                      <option key={x} value={x}>
                        {es ? TYPE_ES[x] : x}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <Field
                label={d.state ? t({ en: `${d.state} license number`, es: `Número de licencia de ${d.state}` }) : t({ en: "State license number", es: "Número de licencia estatal" })}
                data-required
                value={d.license}
                onValue={(v) => draft.patch({ license: v })}
                validate={required(t({ en: "Enter your state license number so we can verify your agency.", es: "Escriba su número de licencia estatal para verificar su agencia." }))}
                hint={t({ en: "Example: HHA299991234", es: "Ejemplo: HHA299991234" })}
                serverError={fe("license")}
              />
              <Field
                label={t({ en: "Work email", es: "Correo del trabajo" })}
                data-required
                type="email"
                value={d.email}
                onValue={(v) => {
                  draft.patch({ email: v });
                  if (serverError?.field === "email") setServerError(null);
                }}
                validate={email}
                autoComplete="email"
                hint={t({ en: "We email your login code here. No password.", es: "Aquí le enviamos el código para entrar. Sin contraseña." })}
                serverError={fe("email")}
              />
            </div>
            <div className="mt-6 flex items-start gap-3 rounded-2xl bg-brand-soft px-4 py-3 text-sm text-brand">
              <Gift aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <p>
                {group
                  ? t({
                      en: `Group plan: we'll call you to set up each location. The first ${FOUNDING_OFFER.freeMonths} months are free.`,
                      es: `Plan Grupo: le llamamos para preparar cada oficina. Los primeros ${FOUNDING_OFFER.freeMonths} meses son gratis.`,
                    })
                  : t({
                      en: `${plan.name.en} plan: free for ${FOUNDING_OFFER.freeMonths} months for the first ${FOUNDING_OFFER.agencies} agencies, then $${plan.monthly} a month. No card needed.`,
                      es: `Plan ${plan.name.es}: gratis por ${FOUNDING_OFFER.freeMonths} meses para las primeras ${FOUNDING_OFFER.agencies} agencias, después $${plan.monthly} al mes. Sin tarjeta.`,
                    })}
              </p>
            </div>
            {serverError && !["name", "email", "zip", "license"].includes(serverError.field ?? "") && (
              <p role="alert" className="mt-6 rounded-xl bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
                {serverMsg(serverError)}
              </p>
            )}
            <Button type="submit" className="mt-6 w-full" disabled={pending}>
              {pending ? t({ en: "Creating your office…", es: "Creando su oficina…" }) : t({ en: "Create office", es: "Crear oficina" })} <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
            <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted">
              <Save className="size-3.5" aria-hidden="true" /> {t({ en: "Saved on this device as you type.", es: "Se guarda en este dispositivo mientras escribe." })}
            </p>
          </form>
        )}
      </div>
    </main>
  );
}

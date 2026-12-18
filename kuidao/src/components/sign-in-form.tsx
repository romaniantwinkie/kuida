"use client";

import Link from "next/link";
import { FormEvent, useState, useTransition } from "react";
import { CodeStep } from "@/components/auth/code-step";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import type { Audience } from "@/lib/audience";
import { useLang } from "@/lib/i18n";
import { requestCode, requestPhoneCode } from "@/server/actions/auth";

const ES = {
  agency: {
    title: "Entrar a su oficina",
    sub: "Para coordinadores y personal de oficina. Le enviamos un código por correo; no hay contraseña.",
    id: "Correo del trabajo",
    send: "Enviarme un código",
    newHere: {
      text: "¿Agencia nueva?",
      href: "/signup/agency",
      label: "Cree su oficina, gratis por 6 meses",
    },
  },
  caregiver: {
    title: "Entrar",
    sub: "Te enviamos un código por texto o por correo. Sin contraseña.",
    id: "Correo electrónico",
    send: "Enviarme un código",
    newHere: {
      text: "¿Nuevo aquí?",
      href: "/caregivers/signup",
      label: "Crea tu perfil gratis",
    },
  },
};

const COPY = {
  agency: {
    title: "Agency log in",
    sub: "For coordinators and office staff. We email you a one-time code; there's no password.",
    id: "Work email",
    send: "Email me a code",
    newHere: {
      text: "New agency?",
      href: "/signup/agency",
      label: "Create your office, free for 6 months",
    },
  },
  caregiver: {
    title: "Caregiver log in",
    sub: "We text or email you a one-time code. No password needed.",
    id: "Email",
    send: "Email me a code",
    newHere: {
      text: "New here?",
      href: "/caregivers/signup",
      label: "Create a free profile",
    },
  },
} as const;

export function SignInForm({
  audience,
  live,
}: {
  audience: Audience;
  live: boolean;
}) {
  const [lang] = useLang();
  const es = lang === "es";
  const c = es ? ES[audience] : COPY[audience];
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  // Caregivers are on their phone, so a texted code comes first. Agencies sign in by work email.
  const [byText, setByText] = useState(audience === "caregiver");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = byText
        ? await requestPhoneCode({ mobile, es })
        : await requestCode({ email, es });
      if (r.ok) setSent(true);
      else setError(r.error);
    });
  }

  return (
    <main className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-semibold tracking-tight">{c.title}</h1>
      <p className="mt-2 text-sm text-muted">{c.sub}</p>
      <div className="mt-8 rounded-3xl border border-line bg-surface p-6 shadow-card">
        {!live ? (
          <p className="text-sm text-muted">
            {es
              ? "Las cuentas no están activas en esta vista previa. "
              : "Accounts aren't switched on in this preview. "}
            <Link
              href={audience === "caregiver" ? "/c" : "/app"}
              className="font-semibold text-brand hover:underline"
            >
              {es ? "Ver la demo" : "Open the demo"}
            </Link>
          </p>
        ) : sent ? (
          <CodeStep
            email={email.trim().toLowerCase()}
            mobile={byText ? mobile.trim() : undefined}
            es={es}
            onBack={() => setSent(false)}
          />
        ) : (
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            {byText ? (
              <Field
                label={es ? "Número de celular" : "Mobile number"}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="(305) 555-0134"
                value={mobile}
                onValue={(v) => {
                  setMobile(v);
                  setError(null);
                }}
                serverError={error}
              />
            ) : (
              <Field
                label={c.id}
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onValue={(v) => {
                  setEmail(v);
                  setError(null);
                }}
                serverError={error}
              />
            )}
            <Button
              type="submit"
              className="w-full"
              disabled={pending || !(byText ? mobile.trim() : email.trim())}
            >
              {pending
                ? es
                  ? "Enviando…"
                  : "Sending…"
                : byText
                  ? es
                    ? "Enviarme un código por texto"
                    : "Text me a code"
                  : c.send}
            </Button>
            <p className="text-xs text-muted">
              {byText
                ? es
                  ? "Si hay una cuenta con este número, el texto llega en menos de un minuto."
                  : "If there's an account for this number, the text arrives within a minute."
                : es
                  ? "Si hay una cuenta con este correo, el código llega en menos de un minuto."
                  : "If there's an account for this email, the code arrives within a minute."}
            </p>
            {audience === "caregiver" && (
              <button
                type="button"
                onClick={() => {
                  setByText(!byText);
                  setError(null);
                }}
                className="min-h-11 text-sm font-medium text-brand hover:underline"
              >
                {byText
                  ? es
                    ? "Entrar con mi correo"
                    : "Use my email instead"
                  : es
                    ? "Entrar con mi celular"
                    : "Use my mobile number instead"}
              </button>
            )}
          </form>
        )}
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        {c.newHere.text}{" "}
        <Link
          href={c.newHere.href}
          className="font-semibold text-brand hover:underline"
        >
          {c.newHere.label}
        </Link>
      </p>
    </main>
  );
}

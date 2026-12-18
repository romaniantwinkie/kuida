"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLang } from "@/lib/i18n";
import { isInstalledApp } from "@/lib/standalone";
import { pushConfig, removePushSubscription, savePushSubscription, sendTestPush } from "@/server/actions/push";

type Copy = { en: string; es: string };
type State = "loading" | "unsupported" | "ios-browser" | "not-live" | "denied" | "off" | "on";

const isIOS = () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);

/** VAPID keys arrive base64url; pushManager.subscribe wants bytes. */
function keyBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function currentSub() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

/** Turns offer alerts on for this phone, so a new shift shows up like any app notification. Texts keep working either way. */
/** Stops alerts on this phone before signing out, so the next person on it doesn't get them. */
export async function forgetThisPhone() {
  try {
    if (!("serviceWorker" in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await removePushSubscription({ endpoint: sub.endpoint }).catch(() => null);
    await sub.unsubscribe().catch(() => false);
  } catch {
    // Signing out goes ahead either way.
  }
}

export function AppAlerts() {
  const [lang] = useLang();
  const t = (c: Copy) => c[lang];
  const [state, setState] = useState<State>("loading");
  const [key, setKey] = useState<string | null>(null);
  const [note, setNote] = useState<Copy | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      if (!supported) return setState(isIOS() && !isInstalledApp() ? "ios-browser" : "unsupported");
      const cfg = await pushConfig();
      setKey(cfg.publicKey);
      if (!cfg.publicKey) return setState("not-live");
      if (Notification.permission === "denied") return setState("denied");
      setState((await currentSub()) ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  const turnOn = () =>
    start(async () => {
      setNote(null);
      if (!key) return;
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setState(perm === "denied" ? "denied" : "off");
      const reg = (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
      const r = await savePushSubscription({ subscription: sub.toJSON(), userAgent: navigator.userAgent });
      if (!r.ok) {
        await sub.unsubscribe();
        setNote({ en: "Alerts didn't turn on. Try again.", es: "Las alertas no se activaron. Inténtalo otra vez." });
        return;
      }
      setState("on");
    });

  const turnOff = () =>
    start(async () => {
      setNote(null);
      const sub = await currentSub();
      if (sub) {
        await removePushSubscription({ endpoint: sub.endpoint });
        await sub.unsubscribe();
      }
      setState("off");
    });

  const test = () =>
    start(async () => {
      const r = await sendTestPush();
      setNote(r.ok ? { en: "Test alert sent. It should show up in a few seconds.", es: "Enviamos una alerta de prueba. Debe llegar en unos segundos." } : { en: "This phone isn't set up for alerts yet. Turn them off and on again.", es: "Este teléfono aún no tiene las alertas listas. Apágalas y vuelve a activarlas." });
    });

  if (state === "loading") return null;

  const body: Record<Exclude<State, "loading">, Copy> = {
    on: { en: "New shift offers show up on this phone like any app notification. Tap one to take or pass.", es: "Las ofertas nuevas llegan a este teléfono como cualquier notificación. Tócala para tomarla o pasar." },
    off: { en: "Get new shift offers as a notification on this phone. The first person to take a shift gets it, so alerts help.", es: "Recibe las ofertas nuevas como notificación en este teléfono. La primera persona que toma el turno se lo queda, así que las alertas ayudan." },
    "ios-browser": { en: "On iPhone, alerts work once Cercana is on your home screen (iOS 16.4 or newer). Add it with Share, then “Add to Home Screen”, and open it from there.", es: "En iPhone, las alertas funcionan cuando Cercana está en tu pantalla de inicio (iOS 16.4 o más nuevo). Agrégala con Compartir y “Agregar a inicio”, y ábrela desde ahí." },
    unsupported: { en: "This browser can't show alerts. Offers still come by text and show up here.", es: "Este navegador no puede mostrar alertas. Las ofertas siguen llegando por texto y aparecen aquí." },
    "not-live": { en: "App alerts aren't switched on for Cercana yet. Offers still come by text and show up here.", es: "Las alertas de la app aún no están activas en Cercana. Las ofertas siguen llegando por texto y aparecen aquí." },
    denied: { en: "Notifications are blocked for Cercana on this phone. Allow them in your phone's settings for this app, then come back.", es: "Las notificaciones están bloqueadas para Cercana en este teléfono. Permítelas en los ajustes del teléfono y vuelve." },
  };

  return (
    <section className="rounded-3xl border border-line bg-surface p-5" aria-labelledby="app-alerts">
      <div className="flex items-start gap-4">
        {state === "on" ? <Bell aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand" /> : <BellOff aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted" />}
        <div className="flex-1">
          <h2 id="app-alerts" className="font-semibold">
            {state === "on" ? t({ en: "Offer alerts are on", es: "Las alertas de ofertas están activas" }) : t({ en: "Offer alerts on this phone", es: "Alertas de ofertas en este teléfono" })}
          </h2>
          <p className="mt-1 text-sm text-muted">{t(body[state])}</p>
        </div>
      </div>
      {state === "off" && (
        <Button className="mt-4 w-full" onClick={turnOn} disabled={pending}>
          {t({ en: "Turn on alerts", es: "Activar alertas" })}
        </Button>
      )}
      {state === "on" && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={test} disabled={pending}>
            {t({ en: "Send a test", es: "Enviar prueba" })}
          </Button>
          <Button variant="ghost" onClick={turnOff} disabled={pending}>
            {t({ en: "Turn off", es: "Apagar" })}
          </Button>
        </div>
      )}
      <p aria-live="polite" className="mt-2 text-sm empty:hidden">
        {note ? t(note) : ""}
      </p>
    </section>
  );
}

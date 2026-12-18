"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, CalendarClock, Lock, Pencil, Plus, RotateCcw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { useToast } from "@/components/ui/toast";
import { ALL_DOCUMENTS, DEFAULT_REQUIREMENTS, docByKey, type Requirement } from "@/lib/documents";
import { cn } from "@/lib/cn";
import { useLang } from "@/lib/i18n";
import { serverMsg } from "@/lib/server-errors-es";
import { resetRequirements, saveRequirements } from "@/server/actions/documents";

/**
 * The documents an agency asks caregivers for. Required vs optional, add, remove, rename, reorder.
 * Caregivers see this list as a checklist when they share their vault with the agency.
 */
export function DocumentRequirements({ initial, customized, canEdit, live }: { initial: Requirement[]; customized: boolean; canEdit: boolean; live: boolean }) {
  const [list, setList] = useState<Requirement[]>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [editing, setEditing] = useState<string | null>(null);
  const [custom, setCustom] = useState({ en: "", es: "" });
  const [err, setErr] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  const [lang] = useLang();
  const t = (c: { en: string; es: string }) => c[lang];
  const nm = (d: { en: string; es: string }) => (lang === "es" && d.es ? d.es : d.en);
  const dirty = JSON.stringify(list) !== saved;
  const required = list.filter((d) => d.status === "required").length;

  const addable = useMemo(() => ALL_DOCUMENTS.filter((d) => !list.some((x) => x.key === d.key)), [list]);
  const patch = (key: string, p: Partial<Requirement>) => setList((l) => l.map((d) => (d.key === key ? { ...d, ...p } : d)));
  const move = (i: number, dir: -1 | 1) =>
    setList((l) => {
      const j = i + dir;
      if (j < 0 || j >= l.length) return l;
      const n = [...l];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  function addCustom(e: FormEvent) {
    e.preventDefault();
    const en = custom.en.trim();
    if (en.length < 2) return setErr(t({ en: "Enter the document's name.", es: "Escriba el nombre del documento." }));
    if (list.some((d) => d.en.toLowerCase() === en.toLowerCase())) return setErr(t({ en: "That document is already on the list.", es: "Ese documento ya está en la lista." }));
    const key = `custom_${Date.now().toString(36)}`;
    setList((l) => [...l, { key, en, es: custom.es.trim() || en, status: "required", custom: true }]);
    setCustom({ en: "", es: "" });
    setErr(null);
  }

  function save() {
    if (!live) {
      setSaved(JSON.stringify(list));
      toast(t({ en: "Demo office: changes aren't saved. Log in to keep them.", es: "Oficina de prueba: los cambios no se guardan. Entre para conservarlos." }));
      return;
    }
    start(async () => {
      const r = await saveRequirements(list);
      if (!r.ok) return toast(serverMsg(r.error, lang));
      setSaved(JSON.stringify(list));
      toast(t({ en: "Document list saved", es: "Lista de documentos guardada" }));
    });
  }

  function reset() {
    setConfirmReset(false);
    if (!live) {
      setList(DEFAULT_REQUIREMENTS);
      setSaved(JSON.stringify(DEFAULT_REQUIREMENTS));
      return;
    }
    start(async () => {
      const r = await resetRequirements();
      if (!r.ok) return toast(serverMsg(r.error, lang));
      setList(DEFAULT_REQUIREMENTS);
      setSaved(JSON.stringify(DEFAULT_REQUIREMENTS));
      toast(t({ en: "Back to the standard list", es: "Volvió a la lista estándar" }));
    });
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
      <Card>
        <CardHeader
          title={t({ en: "Documents you require", es: "Documentos que usted pide" })}
          subtitle={t({
            en: `${required} required · ${list.length - required} optional${customized || dirty ? "" : " · Cercana's standard list"}`,
            es: `${required} obligatorios · ${list.length - required} opcionales${customized || dirty ? "" : " · lista estándar de Cercana"}`,
          })}
          action={
            canEdit && (
              <Button variant="ghost" size="sm" onClick={() => setConfirmReset(true)} disabled={pending}>
                <RotateCcw className="size-4" /> {t({ en: "Standard list", es: "Lista estándar" })}
              </Button>
            )
          }
        />
        <ol className="divide-y divide-line">
          {list.map((d, i) => {
            const def = docByKey(d.key);
            return (
              <li key={d.key} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="w-6 shrink-0 text-right text-sm tabular-nums text-muted">{i + 1}.</span>
                <div className="min-w-0 flex-1 basis-56">
                  {editing === d.key ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Field label={t({ en: "Name (English)", es: "Nombre (inglés)" })} value={d.en} onValue={(v) => patch(d.key, { en: v })} autoFocus />
                      <Field label={t({ en: "Name (Spanish)", es: "Nombre (español)" })} value={d.es} onValue={(v) => patch(d.key, { es: v })} />
                      <Button size="sm" variant="secondary" className="sm:col-span-2 sm:justify-self-start" onClick={() => setEditing(null)}>
                        {t({ en: "Done", es: "Listo" })}
                      </Button>
                    </div>
                  ) : (
                    <>
                      <p className="font-medium">{nm(d)}</p>
                      <p className="text-sm text-muted">{lang === "es" ? d.en : d.es}</p>
                      <p className="mt-1 flex flex-wrap gap-1.5">
                        {def?.sensitive && (
                          <Badge tone="warn">
                            <Lock className="size-3" /> {t({ en: "Shared after you connect", es: "Se comparte al conectarse" })}
                          </Badge>
                        )}
                        {def?.expires && (
                          <Badge tone="muted">
                            <CalendarClock className="size-3" /> {t({ en: "Expiry tracked", es: "Con vencimiento" })}
                          </Badge>
                        )}
                        {d.custom && <Badge tone="info">{t({ en: "Your document", es: "Su documento" })}</Badge>}
                      </p>
                    </>
                  )}
                </div>
                <div role="group" aria-label={t({ en: `${d.en}: required or optional`, es: `${nm(d)}: obligatorio u opcional` })} className={cn("inline-flex rounded-full border border-line bg-surface-2 p-0.5", !canEdit && "opacity-60")}>
                  {(["required", "optional"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={!canEdit}
                      aria-pressed={d.status === st}
                      onClick={() => patch(d.key, { status: st })}
                      className={cn("min-h-11 rounded-full px-4 text-sm font-medium capitalize transition-colors", d.status === st ? (st === "required" ? "bg-brand text-brand-ink" : "bg-surface text-ink shadow-card") : "text-muted hover:text-ink")}
                    >
                      {st === "required" ? t({ en: "Required", es: "Obligatorio" }) : t({ en: "Optional", es: "Opcional" })}
                    </button>
                  ))}
                </div>
                {canEdit && (
                  <span className="inline-flex">
                    <IconButton label={t({ en: `Rename ${d.en}`, es: `Cambiar nombre de ${nm(d)}` })} onClick={() => setEditing(editing === d.key ? null : d.key)}>
                      <Pencil className="size-4" />
                    </IconButton>
                    <IconButton label={t({ en: `Move ${d.en} up`, es: `Subir ${nm(d)}` })} disabled={i === 0} onClick={() => move(i, -1)}>
                      <ArrowUp className="size-4" />
                    </IconButton>
                    <IconButton label={t({ en: `Move ${d.en} down`, es: `Bajar ${nm(d)}` })} disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                      <ArrowDown className="size-4" />
                    </IconButton>
                    <IconButton label={t({ en: `Remove ${d.en}`, es: `Quitar ${nm(d)}` })} tooltipSide="left" onClick={() => setList((l) => l.filter((x) => x.key !== d.key))}>
                      <X className="size-4" />
                    </IconButton>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {canEdit && (
          <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-5 py-3">
            <p className="text-sm text-muted">{dirty ? t({ en: "You have unsaved changes.", es: "Tiene cambios sin guardar." }) : t({ en: "Caregivers see this list when they share documents with you.", es: "Los cuidadores ven esta lista cuando le comparten documentos." })}</p>
            <span className="flex gap-2">
              {dirty && (
                <Button variant="secondary" onClick={() => setList(JSON.parse(saved))}>
                  {t({ en: "Discard", es: "Descartar" })}
                </Button>
              )}
              <Button onClick={save} disabled={!dirty || pending}>
                {pending ? t({ en: "Saving…", es: "Guardando…" }) : t({ en: "Save document list", es: "Guardar lista de documentos" })}
              </Button>
            </span>
          </div>
        )}
      </Card>

      <div className="space-y-4">
        {canEdit ? (
          <>
            <Card className="p-5">
              <p className="font-semibold">{t({ en: "Add a common document", es: "Agregar un documento común" })}</p>
              {addable.length === 0 ? (
                <p className="mt-2 text-sm text-muted">{t({ en: "Every common document is already on your list.", es: "Todos los documentos comunes ya están en su lista." })}</p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {addable.map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => setList((l) => [...l, { key: d.key, en: d.en, es: d.es, status: "required", custom: false }])}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line px-4 text-left text-sm font-medium hover:border-brand hover:text-brand"
                    >
                      <Plus className="size-4 shrink-0" /> {nm(d)}
                    </button>
                  ))}
                </div>
              )}
            </Card>
            <Card className="p-5">
              <p className="font-semibold">{t({ en: "Add your own", es: "Agregar uno propio" })}</p>
              <p className="mt-1 text-sm text-muted">{t({ en: "For anything specific to your office, like a signed policy.", es: "Para algo propio de su oficina, como una política firmada." })}</p>
              <form onSubmit={addCustom} className="mt-3 space-y-3" noValidate>
                <Field
                  label={t({ en: "Name (English)", es: "Nombre (inglés)" })}
                  value={custom.en}
                  onValue={(v) => {
                    setCustom((c) => ({ ...c, en: v }));
                    setErr(null);
                  }}
                  serverError={err}
                  placeholder={t({ en: "e.g. Signed handbook acknowledgment", es: "p. ej., Signed handbook acknowledgment" })}
                />
                <Field label={t({ en: "Name (Spanish, optional)", es: "Nombre (español, opcional)" })} value={custom.es} onValue={(v) => setCustom((c) => ({ ...c, es: v }))} />
                <Button type="submit" variant="secondary" className="w-full">
                  <Plus className="size-4" /> {t({ en: "Add to list", es: "Agregar a la lista" })}
                </Button>
              </form>
            </Card>
          </>
        ) : (
          <Card className="p-5 text-sm text-muted">{t({ en: "Only the office owner can change this list.", es: "Solo el dueño de la oficina puede cambiar esta lista." })}</Card>
        )}
        <Card className="p-5 text-sm text-muted">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Lock className="size-4" /> {t({ en: "What Cercana never holds", es: "Lo que Cercana nunca guarda" })}
          </p>
          <p className="mt-2">
            {t({
              en: "Social Security cards and numbers, bank details, immigration papers and W-9s. Collect those in your payroll or HR system when you onboard the caregiver. Everything else is shared only when the caregiver chooses, view-only and logged.",
              es: "Tarjetas y números de Seguro Social, datos bancarios, papeles de inmigración y formularios W-9. Pídalos en su sistema de nómina o de personal cuando contrate al cuidador. Todo lo demás se comparte solo cuando el cuidador lo decide, en modo de solo lectura y con registro.",
            })}
          </p>
        </Card>
      </div>

      <Dialog open={confirmReset} onClose={() => setConfirmReset(false)} label={t({ en: "Use the standard list", es: "Usar la lista estándar" })}>
        <div className="p-6">
          <h2 className="text-lg font-semibold">{t({ en: "Go back to Cercana's standard list?", es: "¿Volver a la lista estándar de Cercana?" })}</h2>
          <p className="mt-2 text-sm text-muted">{t({ en: `Your custom documents and changes are removed. The standard list has the ${DEFAULT_REQUIREMENTS.length} documents most agencies ask for.`, es: `Se quitan sus documentos propios y sus cambios. La lista estándar tiene los ${DEFAULT_REQUIREMENTS.length} documentos que piden la mayoría de las agencias.` })}</p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmReset(false)} data-autofocus>
              {t({ en: "Keep my list", es: "Mantener mi lista" })}
            </Button>
            <Button onClick={reset}>{t({ en: "Use the standard list", es: "Usar la lista estándar" })}</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

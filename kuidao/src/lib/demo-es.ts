import { LANGUAGE_ES, ROLE_ES, SKILL_ES } from "./catalog";
import { DAYS, fmtHour, type Shift } from "./data";

/** Spanish (usted) for the sample office's made-up data and the sample matcher's English text. */
type Lang = "en" | "es";
const L = (v: string) => LANGUAGE_ES[v] ?? v;
const Ro = (v: string) => ROLE_ES[v] ?? v;
const CRED: Record<string, string> = {
  CPR: "RCP",
  "Background check": "Verificación de antecedentes",
  "CNA license": "Licencia CNA",
  "HHA cert": "Certificado HHA",
  "LPN license": "Licencia LPN",
};
const Cr = (v: string) => CRED[v] ?? v;

export const DAYS_ES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;

const REASON: Record<string, string> = {
  "Call-out · aide sick": "Ausencia · cuidadora enferma",
  "New referral": "Nuevo referido",
  "New start": "Nuevo inicio",
  "Recurring · uncovered": "Recurrente · sin cubrir",
  Recurring: "Recurrente",
  "Spanish-speaking, same aide when possible": "Que hable español, la misma cuidadora cuando sea posible",
  "Spanish only": "Solo español",
};

const FACTOR: Record<string, string> = {
  availability: "Disponibilidad",
  distance: "Distancia",
  language: "Idioma",
  skills: "Habilidades y rol",
  role: "Habilidades y rol",
  continuity: "Continuidad",
  responsiveness: "Respuesta",
};

const TEXT: [RegExp, (...m: string[]) => string][] = [
  [/^Not available in this window$/, () => "No está disponible en este horario"],
  [/^Covers the full window$/, () => "Cubre todo el horario"],
  [/^Covers (\d+)% of the window$/, (p) => `Cubre el ${p}% del horario`],
  [/^Off that day\/time$/, () => "No trabaja ese día u hora"],
  [/^([\d.]+) mi from client$/, (m) => `A ${m} mi del cliente`],
  [/^Long commute$/, () => "Trayecto largo"],
  [/^No language preference$/, () => "Sin preferencia de idioma"],
  [/^Speaks (.+)$/, (l) => `Habla ${L(l)}`],
  [/^Doesn't list (.+)$/, (l) => `No indica ${L(l)}`],
  [/^(.+) required$/, (l) => `${L(l)} obligatorio`],
  [/^Needs (.+) or higher$/, (r) => `Requiere ${Ro(r)} o más`],
  [/^(.+) expired$/, (c) => `${Cr(c)} vencido`],
  [/^(.+) expires in (\d+)d$/, (c, d) => `${Cr(c)} vence en ${d} d`],
  [/^(\w+) · (\d+)\/(\d+) required skills$/, (r, a, b) => `${Ro(r)} · ${a}/${b} habilidades requeridas`],
  [/^(\d+) prior visits with (.+)$/, (n, c) => `${n} visitas previas con ${c}`],
  [/^New to this client$/, () => "Nuevo para este cliente"],
  [/^replies to (\d+)% of offers$/, (p) => `responde al ${p}% de las ofertas`],
];

export function demoText(en: string, lang: Lang) {
  if (lang === "en") return en;
  if (REASON[en]) return REASON[en];
  if (SKILL_ES[en]) return SKILL_ES[en];
  if (CRED[en]) return CRED[en];
  for (const [re, f] of TEXT) {
    const m = en.match(re);
    if (m) return f(...m.slice(1));
  }
  return en;
}

export const demoRole = (r: string, lang: Lang) => (lang === "es" ? Ro(r) : r);
export const demoLang = (l: string, lang: Lang) => (lang === "es" ? L(l) : l);
export const demoFactor = (key: string, en: string, lang: Lang) => (lang === "es" ? (FACTOR[key] ?? en) : en);
export const demoDay = (i: number, lang: Lang) => (lang === "es" ? DAYS_ES[i] : DAYS[i]);
export const demoShiftLabel = (s: Pick<Shift, "day" | "start" | "end">, lang: Lang) => `${demoDay(s.day, lang)} ${fmtHour(s.start)}–${fmtHour(s.end)}`;
export const demoLevel = (level: string, lang: Lang) => (lang === "es" ? ({ High: "Alta", Medium: "Media", Low: "Baja" } as Record<string, string>)[level] ?? level : level);

import { LANGUAGE_ES, ROLE_ES } from "./catalog";

/** Spanish (usted) for the score factors and screen-out reasons that lib/live-match builds in English. */
const L = (v: string) => LANGUAGE_ES[v] ?? v;
const R = (v: string) => ROLE_ES[v] ?? v;

const LABEL: Record<string, string> = {
  availability: "Disponibilidad",
  distance: "Distancia",
  language: "Idioma",
  role: "Rol",
  relationship: "Trabaja con usted",
  documents: "Documentos listos",
};

const DETAIL: [RegExp, (...m: string[]) => string][] = [
  [/^Works that day · usual hours cover (\d+)% of the shift$/, (p) => `Trabaja ese día · su horario cubre el ${p}% del turno`],
  [/^Doesn't usually work that day · usual hours cover (\d+)% of the shift$/, (p) => `No suele trabajar ese día · su horario cubre el ${p}% del turno`],
  [/^([\d.]+) mi · travels up to (\d+) mi$/, (a, b) => `${a} mi · viaja hasta ${b} mi`],
  [/^Speaks (.+)$/, (l) => `Habla ${L(l)}`],
  [/^No (.+)$/, (l) => `No habla ${L(l)}`],
  [/^Any language$/, () => "Cualquier idioma"],
  [/^(.+), as needed$/, (r) => `${R(r)}, como se necesita`],
  [/^(.+) for a (.+) shift$/, (a, b) => `${R(a)} para un turno de ${R(b)}`],
  [/^On your roster$/, () => "En su personal"],
  [/^Connected with your office$/, () => "Conectado con su oficina"],
  [/^New to your office$/, () => "Nuevo para su oficina"],
  [/^(\d+) of your (\d+) required documents in their vault$/, (a, b) => `${a} de sus ${b} documentos requeridos en su archivo`],
  [/^Outside their (\d+) mi travel area$/, (n) => `Fuera de su área de ${n} mi`],
  [/^Doesn't speak (.+)$/, (l) => `No habla ${L(l)}`],
  [/^Needs (.+) or higher$/, (r) => `Requiere ${R(r)} o más`],
];

export function factorLabel(key: string, en: string, lang: "en" | "es") {
  return lang === "es" ? (LABEL[key] ?? en) : en;
}

export function matchText(en: string, lang: "en" | "es") {
  if (lang === "en") return en;
  for (const [re, f] of DETAIL) {
    const m = en.match(re);
    if (m) return f(...m.slice(1));
  }
  return en;
}

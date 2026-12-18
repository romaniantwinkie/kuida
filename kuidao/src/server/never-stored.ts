// Documents Cercana never holds: Social Security cards, bank details, proof of residency or work permit, and W-9s.
// They identify a person or move money, and an agency collects them directly once it hires someone.
// Same keys as NEVER_STORED in src/lib/documents.ts on the design branch; keep the two lists equal.
export const NEVER_STORED_KEYS = ["ssn_card", "bank_info", "work_authorization", "w9"] as const;

const SET = new Set<string>(NEVER_STORED_KEYS);
export const isNeverStored = (key: string) => SET.has(key);

export const NEVER_STORED_ERROR = {
  en: "Cercana doesn't keep Social Security cards, bank details, work permits or W-9s. The agency collects those directly once you're hired.",
  es: "Cercana no guarda tarjetas del Seguro Social, datos bancarios, permisos de trabajo ni W-9. La agencia los pide directamente cuando lo contrata.",
};

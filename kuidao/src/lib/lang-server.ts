import "server-only";
import { cookies } from "next/headers";
import type { Lang } from "./i18n";

/** The language the visitor picked (cookie set by the EN/ES switch). English when they haven't picked. */
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get("cercana-lang")?.value;
  return v === "es" ? "es" : "en";
}

/** Server-side picker: const t = await serverT(); t({ en, es }). */
export async function serverT() {
  const lang = await getLang();
  return Object.assign(<T,>(pair: { en: T; es: T }) => pair[lang], { lang });
}

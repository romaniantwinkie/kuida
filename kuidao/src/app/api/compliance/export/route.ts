import { getSession } from "@/server/auth";
import { complianceCsv, complianceLog } from "@/server/compliance";
import { getLang } from "@/lib/lang-server";

export const dynamic = "force-dynamic";

/** The signed-in agency's compliance log as CSV (last 1,000 entries). */
export async function GET() {
  const s = await getSession();
  if (!s?.agency) return new Response("Sign in as an agency first. / Primero entre como agencia.", { status: 401 });
  const lang = await getLang();
  const csv = complianceCsv(await complianceLog(s.agency.id, { limit: 1000, lang }), s.agency.timezone, lang);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="cercana-${lang === "es" ? "registro" : "compliance"}-${day}.csv"`, "cache-control": "no-store" },
  });
}

import { getSession } from "@/server/auth";
import { complianceCsv, complianceLog } from "@/server/compliance";

export const dynamic = "force-dynamic";

/** The signed-in agency's compliance log as CSV (last 1,000 entries). */
export async function GET() {
  const s = await getSession();
  if (!s?.agency) return new Response("Sign in as an agency first.", { status: 401 });
  const csv = complianceCsv(await complianceLog(s.agency.id, { limit: 1000 }), s.agency.timezone);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="cercana-compliance-${day}.csv"`, "cache-control": "no-store" },
  });
}

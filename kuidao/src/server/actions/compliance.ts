"use server";

import { requireAgency } from "../auth";
import { complianceLog, type ComplianceEvent, type ComplianceKind } from "../compliance";

/** One page of the signed-in agency's compliance log, newest first. Pass the last `at` as `before` for the next page. */
export async function getComplianceLog(input: { kind?: ComplianceKind; before?: string } = {}): Promise<ComplianceEvent[]> {
  const s = await requireAgency();
  const before = input.before ? new Date(input.before) : undefined;
  return complianceLog(s.agency.id, { kind: input.kind, before: before && !Number.isNaN(before.getTime()) ? before : undefined, limit: 50 });
}

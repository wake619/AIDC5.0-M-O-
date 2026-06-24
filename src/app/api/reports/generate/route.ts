import { NextResponse } from "next/server";
import { generateReportSchema } from "@/lib/api-contracts";
import { apiError, zodDetails } from "@/lib/api-errors";
import { requireWriteAccess, resolveApiRequestContext } from "@/lib/api-security";
import { generateReport, renderReportMarkdown } from "@/lib/reports";
import { auditFromContext } from "@/lib/store";

export async function POST(request: Request) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireWriteAccess(requestContext, "report.generate");
  if (securityError) return securityError;

  const payload = generateReportSchema.safeParse(await request.json().catch(() => ({})));
  if (!payload.success) {
    return apiError("报告生成参数非法", "INVALID_REPORT_GENERATE", 400, zodDetails(payload.error));
  }

  const report = generateReport(payload.data.type);
  auditFromContext(requestContext, "report.generate", report.id, { type: payload.data.type });
  return NextResponse.json({ report, markdown: renderReportMarkdown(report) }, { status: 201 });
}

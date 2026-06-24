import { apiError } from "@/lib/api-errors";
import { requireRole, resolveApiRequestContext } from "@/lib/api-security";
import { renderReportMarkdown } from "@/lib/reports";
import { auditFromContext, getState } from "@/lib/store";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireRole(requestContext, ["viewer", "engineer", "manager"], "report.download");
  if (securityError) return securityError;

  const { id } = await context.params;
  const report = getState().reports.find((item) => item.id === id);
  if (!report) {
    return apiError("报告不存在或尚未生成", "REPORT_NOT_FOUND", 404, { id });
  }

  auditFromContext(requestContext, "report.download", report.id, { format: "markdown" });

  return new Response(renderReportMarkdown(report), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${reportFilename(report.id)}"`
    }
  });
}

function reportFilename(id: string) {
  return `${id.replace(/[^a-zA-Z0-9._-]/g, "-")}.md`;
}

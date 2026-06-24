import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-errors";
import { requireRole, resolveApiRequestContext } from "@/lib/api-security";
import { renderReportMarkdown } from "@/lib/reports";
import { auditFromContext, getState } from "@/lib/store";

export async function POST(request: Request) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireRole(requestContext, ["manager"], "archive.sync.local");
  if (securityError) return securityError;

  const payload = await request.json().catch(() => ({}));
  const state = getState();
  const report = payload.reportId
    ? state.reports.find((item) => item.id === payload.reportId)
    : state.reports[0];

  if (!report) return apiError("Report not found", "REPORT_NOT_FOUND", 404);

  const markdown = [
    `# ${report.title}`,
    "",
    `- 类型：${report.type}`,
    `- 创建时间：${new Date(report.createdAt).toLocaleString("zh-CN")}`,
    `- 报告ID：${report.id}`,
    "",
    "---",
    "",
    renderReportMarkdown(report)
  ].join("\n");
  const archiveUrl = `/api/delivery/package?format=json&sourceReportId=${encodeURIComponent(report.id)}`;

  report.archiveSyncStatus = "synced";
  report.archiveUrl = archiveUrl;

  auditFromContext(requestContext, "archive.sync.local", report.id, {
    archiveUrl,
    markdownLength: markdown.length,
    source: "delivery-package"
  });

  return NextResponse.json({
    status: "synced",
    mode: "local-delivery-package",
    archiveUrl,
    message: "已生成本地交付归档索引，可随 GitHub 发布包一起交付。"
  });
}

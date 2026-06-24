import { deliveryPackageQuerySchema } from "@/lib/api-contracts";
import { apiError, zodDetails } from "@/lib/api-errors";
import { requireRole, resolveApiRequestContext } from "@/lib/api-security";
import { buildDeliveryArtifacts } from "@/lib/delivery-artifacts";
import { createDeliveryPackageResponse } from "@/lib/delivery-package-response";
import { computeReleaseReadiness } from "@/lib/release-readiness";
import { getInfrastructureTopology, getState, syncDashboardData } from "@/lib/store";

export async function GET(request: Request) {
  const requestContext = resolveApiRequestContext(request);
  const securityError = requireRole(requestContext, ["viewer", "engineer", "manager"], "delivery.package.download");
  if (securityError) return securityError;

  const url = new URL(request.url);
  const parsed = deliveryPackageQuerySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return apiError("Invalid delivery package query", "INVALID_DELIVERY_PACKAGE_QUERY", 400, zodDetails(parsed.error));

  const state = getState();
  const { summary: syncSummary, overview } = syncDashboardData();
  const releaseReadiness = computeReleaseReadiness();
  const topology = getInfrastructureTopology();
  const artifacts = buildDeliveryArtifacts({
    overview,
    releaseReadiness,
    latestReport: state.reports[0] ?? null,
    auditLogs: state.auditLogs,
    lastSyncedAt: syncSummary.generatedAt,
    computeModuleCount: topology.summary.computeModules
  });

  return createDeliveryPackageResponse(artifacts, parsed.data);
}

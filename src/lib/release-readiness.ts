import { apiSecurityReady, getApiSecurityStatus } from "./api-security";
import { persistenceRuntimeReady } from "./persistence-runtime";
import { requiredPersistenceModels } from "./persistence-readiness";
import { getPersistenceStatus, getState } from "./store";
import { evaluateReleaseReadiness } from "./release-readiness-policy";
export type { ReleaseGateStatus, ReleaseReadinessGate, ReleaseReadinessSummary } from "./release-readiness-policy";

export function computeReleaseReadiness() {
  const persistenceStatus = getPersistenceStatus();
  const apiSecurity = getApiSecurityStatus();
  return evaluateReleaseReadiness(getState(), {
    archiveReady: true,
    persistenceSchemaModels: requiredPersistenceModels.length,
    persistenceMode: persistenceStatus.mode,
    persistenceRuntimeReady: persistenceRuntimeReady(persistenceStatus),
    apiSecurityMode: apiSecurity.mode,
    apiSecurityReady: apiSecurityReady(apiSecurity)
  });
}

import { findDeliveryScenarioBySection, getDeliveryScenarioById, opsDeliveryScenarios, type OpsDeliveryScenarioId } from "./ops-delivery-scenarios.ts";
import { flattenNavigationSections } from "./ops-navigation.ts";
import { findWorkspaceBySection, getWorkspaceById, opsWorkspaces, type OpsWorkspaceId } from "./ops-workspace.ts";

export interface OpsNavigationState {
  workspace: OpsWorkspaceId;
  section: string;
  scenario: OpsDeliveryScenarioId;
}

export const defaultOpsNavigationState: OpsNavigationState = {
  workspace: "command",
  section: "overview",
  scenario: "executive-briefing"
};

const workspaceIds = new Set(opsWorkspaces.map((workspace) => workspace.id));
const scenarioIds = new Set(opsDeliveryScenarios.map((scenario) => scenario.id));
const sectionIds = new Set(flattenNavigationSections().map((section) => section.sectionId));

type SearchParamSource = URLSearchParams | ReadonlyURLSearchParamsLike | string;

interface ReadonlyURLSearchParamsLike {
  get(name: string): string | null;
}

function toSearchParams(source: SearchParamSource): ReadonlyURLSearchParamsLike {
  if (typeof source === "string") {
    return new URLSearchParams(source.startsWith("?") ? source.slice(1) : source);
  }
  return source;
}

export function normalizeOpsNavigationState(state: Partial<OpsNavigationState>): OpsNavigationState {
  const requestedSection = state.section && sectionIds.has(state.section)
    ? state.section
    : state.workspace && workspaceIds.has(state.workspace)
      ? getWorkspaceById(state.workspace).defaultSection
      : defaultOpsNavigationState.section;
  const workspace = findWorkspaceBySection(requestedSection).id;
  const requestedScenario = state.scenario && scenarioIds.has(state.scenario)
    ? getDeliveryScenarioById(state.scenario)
    : findDeliveryScenarioBySection(requestedSection);
  const scenario = requestedScenario.steps.some((step) => step.sectionId === requestedSection)
    ? requestedScenario.id
    : findDeliveryScenarioBySection(requestedSection).id;

  return { workspace, section: requestedSection, scenario };
}

export function parseOpsNavigationState(searchParams: SearchParamSource): OpsNavigationState {
  const params = toSearchParams(searchParams);
  return normalizeOpsNavigationState({
    workspace: params.get("workspace") as OpsWorkspaceId | null ?? undefined,
    section: params.get("section") ?? undefined,
    scenario: params.get("scenario") as OpsDeliveryScenarioId | null ?? undefined
  });
}

export function buildOpsNavigationUrl(state: Partial<OpsNavigationState>, pathname = "/"): string {
  const normalized = normalizeOpsNavigationState(state);
  const params = new URLSearchParams({
    workspace: normalized.workspace,
    section: normalized.section,
    scenario: normalized.scenario
  });
  return `${pathname}?${params.toString()}`;
}

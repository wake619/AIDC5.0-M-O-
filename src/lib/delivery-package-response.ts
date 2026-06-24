import type { DeliveryPackageQuery } from "./api-contracts";
import type { ApiErrorPayload } from "./api-errors";
import type { DeliveryArtifacts } from "./delivery-artifacts";

function jsonResponse(payload: unknown, filename?: string, status = 200) {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8" });
  if (filename) headers.set("Content-Disposition", `attachment; filename="${filename}"`);
  return new Response(JSON.stringify(payload), { status, headers });
}

function markdownResponse(markdown: string, filename: string) {
  return new Response(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`
    }
  });
}

function errorResponse(error: string, code: string, status: number, details?: unknown) {
  const payload: ApiErrorPayload = { error, code };
  if (details !== undefined) payload.details = details;
  return jsonResponse(payload, undefined, status);
}

export function createDeliveryPackageResponse(artifacts: DeliveryArtifacts, query: DeliveryPackageQuery) {
  const { artifact, format } = query;

  if (format === "markdown" && (artifact === "all" || artifact === "manifest")) {
    return errorResponse("Markdown export supports only acceptance, action-plan, sop or rollback-sop artifacts", "UNSUPPORTED_DELIVERY_FORMAT", 400, {
      artifact,
      format
    });
  }

  if (format === "markdown" && artifact === "acceptance") {
    return markdownResponse(artifacts.markdown.acceptance, `${artifacts.acceptanceChecklist.checklistId}.md`);
  }
  if (format === "markdown" && artifact === "action-plan") {
    return markdownResponse(artifacts.markdown.actionPlan, `${artifacts.manifest.packageId}-action-plan.md`);
  }
  if (format === "markdown" && artifact === "sop") {
    return markdownResponse(artifacts.markdown.sop, `${artifacts.operationsSop.sopId}.md`);
  }
  if (format === "markdown" && artifact === "rollback-sop") {
    return markdownResponse(artifacts.markdown.rollbackSop, `${artifacts.controlRollbackSop.sopId}.md`);
  }

  if (artifact === "manifest") {
    return jsonResponse({ manifest: artifacts.manifest }, `${artifacts.manifest.packageId}.json`);
  }
  if (artifact === "acceptance") {
    return jsonResponse({ acceptanceChecklist: artifacts.acceptanceChecklist, markdown: artifacts.markdown.acceptance });
  }
  if (artifact === "action-plan") {
    return jsonResponse({ actionPlan: artifacts.actionPlan, markdown: artifacts.markdown.actionPlan });
  }
  if (artifact === "sop") {
    return jsonResponse({ operationsSop: artifacts.operationsSop, markdown: artifacts.markdown.sop });
  }
  if (artifact === "rollback-sop") {
    return jsonResponse({ controlRollbackSop: artifacts.controlRollbackSop, markdown: artifacts.markdown.rollbackSop });
  }

  return jsonResponse(artifacts);
}

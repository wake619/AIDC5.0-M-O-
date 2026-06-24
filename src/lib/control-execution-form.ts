import type { ControlRecommendation } from "./types";

export interface ControlExecutionFormValues {
  ticketId: string;
  secondApprover: string;
  actor: string;
}

export interface ControlExecutionFormState {
  ready: boolean;
  missing: string[];
  normalized: {
    ticketId: string;
    secondApprover: string;
  };
}

export function defaultControlTicketId(recommendation: ControlRecommendation, now = new Date()) {
  const date = now.toISOString().slice(0, 10).replaceAll("-", "");
  const suffix = recommendation.id.replace(/[^a-z0-9]/gi, "").slice(-4).toUpperCase().padStart(4, "0");
  return `TKT-${date}-${suffix}`;
}

export function evaluateControlExecutionForm(values: ControlExecutionFormValues): ControlExecutionFormState {
  const ticketId = values.ticketId.trim();
  const secondApprover = values.secondApprover.trim();
  const actor = values.actor.trim();
  const missing: string[] = [];

  if (!/^TKT-[0-9A-Z-]{6,}$/i.test(ticketId)) missing.push("有效控制票据");
  if (!secondApprover) {
    missing.push("第二复核人");
  } else if (actor && secondApprover === actor) {
    missing.push("不同于执行人的第二复核人");
  }

  return {
    ready: missing.length === 0,
    missing,
    normalized: {
      ticketId,
      secondApprover
    }
  };
}

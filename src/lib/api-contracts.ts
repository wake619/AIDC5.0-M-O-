import { z } from "zod";

export const domainSchema = z.enum(["PWR", "STR", "LC", "BMS", "SAF", "COOLING"]);
export const severitySchema = z.enum(["P0", "P1", "P2", "P3"]);
export const workOrderStatusSchema = z.enum(["open", "in_progress", "pending_review", "closed"]);
export const reportTypeSchema = z.enum(["daily", "weekly", "risk", "capacity", "postmortem"]);
export const userRoleSchema = z.enum(["viewer", "engineer", "manager"]);
export const deliveryArtifactSchema = z.enum(["all", "manifest", "acceptance", "action-plan", "sop", "rollback-sop"]);
export const deliveryFormatSchema = z.enum(["json", "markdown"]);

const optionalTextQuery = z.string().trim().min(1).max(120).optional();
const optionalDateTimeQuery = z.string().datetime().optional();
const integerQuery = (defaultValue: number, min: number, max: number) =>
  z.preprocess(
    (value) => (value === undefined || value === "" ? undefined : Number(value)),
    z.number().int().min(min).max(max).default(defaultValue)
  );

export const workOrderQuerySchema = z.object({
  status: workOrderStatusSchema.optional(),
  domain: domainSchema.optional(),
  severity: severitySchema.optional()
});

export const createWorkOrderSchema = z.object({
  alarmId: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  domain: domainSchema.optional(),
  severity: severitySchema.optional(),
  assignee: z.string().trim().min(1).max(80).optional(),
  dueAt: z.string().datetime().optional(),
  closeCondition: z.string().trim().min(1).max(300).optional(),
  evidenceRequired: z.array(z.string().trim().min(1).max(80)).min(1).max(20).optional()
});

export const generateReportSchema = z.object({
  type: reportTypeSchema.default("daily")
});

export const deliveryPackageQuerySchema = z.object({
  artifact: deliveryArtifactSchema.default("all"),
  format: deliveryFormatSchema.default("json")
});
export type DeliveryPackageQuery = z.infer<typeof deliveryPackageQuerySchema>;

export const createRecommendationSchema = z.object({
  alarmId: z.string().trim().min(1).optional()
});

export const auditQuerySchema = z
  .object({
    offset: integerQuery(0, 0, 10_000),
    limit: integerQuery(100, 1, 5_000),
    actor: optionalTextQuery,
    role: userRoleSchema.optional(),
    action: optionalTextQuery,
    targetId: optionalTextQuery,
    requestId: optionalTextQuery,
    tenantId: optionalTextQuery,
    since: optionalDateTimeQuery,
    until: optionalDateTimeQuery
  })
  .refine(
    (query) => {
      if (!query.since || !query.until) return true;
      return Date.parse(query.since) <= Date.parse(query.until);
    },
    { message: "since must be earlier than or equal to until", path: ["since"] }
  );

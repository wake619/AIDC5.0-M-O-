import { OpsConsoleController } from "./ops-console/ops-console-controller";
import type { DashboardOverview } from "@/lib/types";

export function OpsConsole({ initialOverview }: { initialOverview: DashboardOverview }) {
  return <OpsConsoleController initialOverview={initialOverview} />;
}

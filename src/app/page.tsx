import { getApiSecurityStatus } from "@/lib/api-security";
import { getDashboardOverview, getPublicDashboardOverview } from "@/lib/store";
import { OpsConsole } from "@/components/ops-console";

export default function Home() {
  const initialOverview = getApiSecurityStatus().mode === "api-token"
    ? getPublicDashboardOverview()
    : getDashboardOverview();
  return <OpsConsole initialOverview={initialOverview} />;
}

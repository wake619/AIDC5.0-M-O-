import { NextResponse } from "next/server";
import { computeHealthReport } from "@/lib/health-readiness";

export async function GET() {
  const report = computeHealthReport();
  return NextResponse.json(report, { status: report.status === "fail" ? 503 : 200 });
}

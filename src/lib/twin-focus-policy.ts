import type { HologramDeviceNode } from "@/lib/hologram-scene";
import type { AlarmEvent, Domain, WorkOrder } from "@/lib/types";

export interface TwinFocusContext {
  alarmIds: string[];
  domains: Domain[];
  matchedAlarmIds: string[];
  matchedWorkOrderIds: string[];
  primaryWorkOrderId: string | null;
  primaryDomain: Domain | "";
}

export function buildTwinFocusContext(
  device: Pick<HologramDeviceNode, "linkedAlarmIds" | "domains">,
  alarms: AlarmEvent[],
  workOrders: WorkOrder[]
): TwinFocusContext {
  const alarmIds = [...new Set(device.linkedAlarmIds)];
  const domains = [...new Set(device.domains)];
  const matchedAlarmIds = alarms
    .filter((alarm) => alarmIds.includes(alarm.id) || domains.includes(alarm.domain))
    .map((alarm) => alarm.id);
  const matchedWorkOrderIds = workOrders
    .filter((order) => (order.alarmId ? alarmIds.includes(order.alarmId) : false) || domains.includes(order.domain))
    .map((order) => order.id);
  const primaryWorkOrder =
    workOrders.find((order) => matchedWorkOrderIds.includes(order.id) && order.status !== "closed") ??
    workOrders.find((order) => matchedWorkOrderIds.includes(order.id)) ??
    null;

  return {
    alarmIds,
    domains,
    matchedAlarmIds,
    matchedWorkOrderIds,
    primaryWorkOrderId: primaryWorkOrder?.id ?? null,
    primaryDomain: domains[0] ?? ""
  };
}

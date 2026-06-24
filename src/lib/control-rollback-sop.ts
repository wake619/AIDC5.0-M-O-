import type { DeliveryPackageManifest } from "./delivery-package";

export interface ControlRollbackSopSection {
  id: string;
  title: string;
  owner: string;
  checks: string[];
  evidence: string;
}

export interface ControlRollbackSop {
  sopId: string;
  generatedAt: string;
  trigger: string;
  sections: ControlRollbackSopSection[];
}

export function buildControlRollbackSop(manifest: DeliveryPackageManifest): ControlRollbackSop {
  const controlArtifact = manifest.artifacts.find((artifact) => artifact.id === "control-execution-evidence");
  return {
    sopId: `${manifest.packageId}-control-rollback-sop`,
    generatedAt: manifest.generatedAt,
    trigger: "外部 BMS/DCIM Adapter 返回 rejected、failed、timeout，或回执缺少明确 accepted 状态。",
    sections: [
      {
        id: "rollback-freeze",
        title: "冻结控制窗口 / Freeze Control Window",
        owner: "运维负责人 / Operations Manager",
        evidence: controlArtifact?.evidence ?? "尚无控制执行证据。",
        checks: [
          "立即停止同一资产、同一机柜、同一供电/液冷链路上的后续控制动作。",
          "在审计日志中标记 adapterStatus、adapterRequestId、ticketId 和 secondApprover。",
          "通知值班工程师保留现场 BMS/DCIM 原始回执和告警截图。"
        ]
      },
      {
        id: "rollback-restore",
        title: "恢复安全状态 / Restore Safe State",
        owner: "值班工程师 / Shift Engineer",
        evidence: "以控制建议 rollbackPlan 和现场设备当前值为准。",
        checks: [
          "按原控制建议 rollbackPlan 恢复任务调度、泵组频率或负载策略。",
          "复核机柜功率、资产负载、CDU/UPS/配电链路遥测是否回到设计边界。",
          "若 5 分钟内仍存在 S1/P0 风险，升级到项目负责人并暂停对外交付演示。"
        ]
      },
      {
        id: "rollback-closeout",
        title: "复核归档 / Review And Archive",
        owner: "安全与审计 / Security & Audit",
        evidence: "交付包需包含控制网关证据、审计 CSV、回滚记录和后续预防动作。",
        checks: [
          "复核 HMAC 签名、时间戳、防重放窗口和 Adapter 健康检查结果。",
          "生成复盘报告，说明失败原因、影响范围、恢复时间和后续预防动作。",
          "未完成复核前，不允许将外部 Adapter 状态标记为 ready。"
        ]
      }
    ]
  };
}

export function renderControlRollbackSopMarkdown(sop: ControlRollbackSop) {
  const lines = [
    "# AIDC Ops SaaS 外部控制失败/超时回滚 SOP",
    "",
    `SOP ID：${sop.sopId}`,
    `生成时间：${sop.generatedAt}`,
    `触发条件：${sop.trigger}`,
    ""
  ];

  sop.sections.forEach((section) => {
    lines.push(`## ${section.title}`);
    lines.push(`- 负责人：${section.owner}`);
    lines.push(`- 证据：${section.evidence}`);
    section.checks.forEach((check) => {
      lines.push(`- [ ] ${check}`);
    });
    lines.push("");
  });

  return lines.join("\n");
}

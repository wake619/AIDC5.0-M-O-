export type KnowledgeChapterId = "A" | "B" | "C" | "D" | "E" | "F";
export type KnowledgeAssetStatus = "generated" | "pending";

export interface KnowledgeChapter {
  id: KnowledgeChapterId;
  title: string;
  titleEn: string;
  range: string;
  theme: string;
}

export interface KnowledgeTopic {
  id: string;
  sequence: number;
  slug: string;
  zhTitle: string;
  enTitle: string;
  chapterId: KnowledgeChapterId;
  domain: string;
  description: string;
  tags: string[];
  linkedSections: string[];
  visualStyle: string;
  imagePrompt: string;
  assetPath: string;
  sourceLabel: string;
  status: KnowledgeAssetStatus;
}

export interface KnowledgeSystemSummary {
  total: number;
  generated: number;
  pending: number;
  generatedPercent: number;
  chapterCoverage: Array<{
    chapterId: KnowledgeChapterId;
    title: string;
    total: number;
    generated: number;
    pending: number;
  }>;
}

const defaultVisualStyle = "专业数据中心工程培训信息图，白色画布，深海军蓝标题，中英文标注，设备实景与流程图结合，信息分区清晰，16:9 高清交付。";

export const knowledgeChapters: KnowledgeChapter[] = [
  { id: "A", title: "规划、空间与IT基础", titleEn: "Planning, Space & IT", range: "01–08", theme: "从园区规划、机房空间到机柜、服务器与存储的基础认知。" },
  { id: "B", title: "网络与综合布线", titleEn: "Network & Cabling", range: "09–13", theme: "网络分层、高可用拓扑、光铜布线、标签与路径追溯。" },
  { id: "C", title: "供配电与高可用", titleEn: "Power & Availability", range: "14–23", theme: "供电链路、变压器、配电柜、UPS、电池、油机和末端配电。" },
  { id: "D", title: "制冷、气流与热管理", titleEn: "Cooling & Thermal", range: "24–30", theme: "冷源、冷冻水、末端空调、气流组织、液冷与热点治理。" },
  { id: "E", title: "消防、安防与监控平台", titleEn: "Safety, Security & Monitoring", range: "31–38", theme: "消防、烟雾探测、门禁视频、环境监控、DCIM、BMS和动环监控。" },
  { id: "F", title: "运营治理与持续改进", titleEn: "Operations Governance", range: "39–50", theme: "告警、事件、变更、巡检、容量、能效、韧性、交付与安全闭环。" }
];

export const knowledgeTopics: KnowledgeTopic[] = [
  topic(1, "data-center-overview", "数据中心总体架构", "Data Center Overview", "A", "总体架构", "建立电力、制冷、网络、监控与运维流程之间的全局认知。", ["全景架构", "业务连续性", "DCIM"], ["overview", "infrastructure", "digital-twin"]),
  topic(2, "site-selection-campus-planning", "选址与园区规划", "Site Selection & Campus Planning", "A", "园区规划", "覆盖自然灾害、电力接入、网络路由、水资源、交通和扩展空间等选址因素。", ["选址", "园区", "扩展规划"], ["risks", "capacity-management", "infrastructure"]),
  topic(3, "white-space-gray-space", "白空间与灰空间分区", "White Space / Gray Space", "A", "空间规划", "说明IT设备区与动力保障区的边界、访问控制、气流路径和运维通道。", ["白空间", "灰空间", "安全边界"], ["infrastructure", "digital-twin", "risks"]),
  topic(4, "floor-layout", "机房平面布局", "Floor Layout", "A", "机房布局", "呈现机柜列、冷热通道、母线、桥架、维护通道和监控点位的规划原则。", ["平面布局", "冷热通道", "维护通道"], ["digital-twin", "capacity-management", "monitoring"]),
  topic(5, "hot-aisle-cold-aisle", "机柜冷热通道", "Hot Aisle / Cold Aisle", "A", "气流基础", "解释冷热气流隔离、通道封闭、盲板和送回风路径。", ["冷通道", "热通道", "气流隔离"], ["energy-efficiency", "digital-twin", "monitoring"]),
  topic(6, "rack-anatomy", "机柜结构与设备安装", "Rack Anatomy", "A", "机柜管理", "覆盖42U机柜、U位、设备安装、PDU、理线、接地和承重要求。", ["机柜", "U位", "设备安装"], ["capacity-management", "infrastructure", "ppm"]),
  topic(7, "server-hardware", "服务器硬件组成", "Server Hardware", "A", "服务器", "识别服务器机箱、CPU、内存、存储、网卡、冗余电源和散热组件。", ["服务器", "硬件", "热插拔"], ["infrastructure", "ppm", "capacity-management"]),
  topic(8, "storage-systems", "存储系统架构", "Storage Systems", "A", "存储", "说明SAN、NAS、对象存储、冗余网络、备份保护和灾备复制。", ["SAN", "NAS", "数据保护"], ["infrastructure", "capacity-management", "risks"]),
  topic(9, "network-topology", "网络拓扑", "Network Topology", "B", "网络架构", "展示边界、安全、负载均衡、Spine-Leaf、ToR和带外管理网络。", ["Spine-Leaf", "网络分区", "高可用"], ["infrastructure", "monitoring", "risks"]),
  topic(10, "core-aggregation-access", "核心、汇聚、接入网络", "Core / Aggregation / Access Network", "B", "网络分层", "解释三层网络架构、冗余上联、故障域和管理网络。", ["核心层", "汇聚层", "接入层"], ["infrastructure", "risks", "monitoring"]),
  topic(11, "fiber-cabling", "光纤布线系统", "Fiber Cabling System", "B", "光纤布线", "覆盖运营商入口、MMR、MDA、主干与水平光纤、连接器及链路损耗。", ["光纤", "MDA", "损耗预算"], ["infrastructure", "ppm", "workorders"]),
  topic(12, "copper-cabling-patch-panels", "铜缆与配线架", "Copper Cabling & Patch Panels", "B", "铜缆布线", "说明铜缆、配线架、跳线、理线、端口编号、测试认证和变更记录。", ["铜缆", "配线架", "端口编号"], ["infrastructure", "changes", "workorders"]),
  topic(13, "cable-labeling-routing", "布线标签与路径管理", "Cable Labeling & Routing", "B", "布线治理", "建立源端、目标端、物理路径、标签、资产数据库和误拔防控的一致管理。", ["标签", "路径", "防误拔"], ["changes", "audit", "workorders"]),
  topic(14, "electrical-power-chain", "供电系统总览", "Electrical Power Chain", "C", "供电链路", "从市电、变压器、配电、UPS、油机到PDU和IT负载展示双路供电链。", ["供电链", "双路冗余", "计量"], ["infrastructure", "digital-twin", "capacity-management"]),
  topic(15, "utility-transformer", "市电与变压器", "Utility & Transformer", "C", "变配电", "说明市电进线、高压开关柜、变压器、继电保护、计量、接地和油池。", ["变压器", "继电保护", "接地"], ["infrastructure", "monitoring", "ppm"]),
  topic(16, "lv-switchgear", "低压配电柜", "LV Switchgear", "C", "低压配电", "识别母排、主断路器、保护继电器、计量、馈线柜和电弧风险。", ["低压柜", "电弧风险", "保护"], ["infrastructure", "risks", "ppm"]),
  topic(17, "ups-system", "UPS系统", "UPS System", "C", "不间断电源", "展示在线双变换UPS、静态旁路、维修旁路、电池和运行模式。", ["UPS", "旁路", "运行模式"], ["digital-twin", "monitoring", "capacity-management"]),
  topic(18, "battery-system", "电池系统", "Battery System", "C", "蓄电池", "覆盖电池柜、BMS、温度通风、绝缘监测、续航和热失控安全。", ["电池", "BMS", "热失控"], ["monitoring", "ppm", "risks"]),
  topic(19, "diesel-generator", "柴油发电机系统", "Diesel Generator System", "C", "备用电源", "识别柴油机、发电机、燃油、排烟、控制、启动电池和带载测试要求。", ["柴油发电机", "燃油", "带载测试"], ["ppm", "events", "workorders"]),
  topic(20, "transfer-switching", "ATS/STS切换系统", "Transfer Switching Systems", "C", "电源切换", "比较ATS和STS的切换原理、时间、适用场景、联锁和安全要求。", ["ATS", "STS", "电源切换"], ["events", "control", "risks"]),
  topic(21, "pdu-rpp-distribution", "PDU与RPP配电", "PDU & RPP Power Distribution", "C", "末端配电", "展示UPS输出、PDU、RPP、机柜A/B路配电、支路监测与负载平衡。", ["PDU", "RPP", "负载平衡"], ["capacity-management", "monitoring", "alarms"]),
  topic(22, "rack-power", "机柜级供电", "Rack Power", "C", "机柜供电", "说明机柜双路PDU、双电源设备、STS、插座、电源线、相位与支路容量。", ["机柜PDU", "双电源", "相位平衡"], ["capacity-management", "monitoring", "risks"]),
  topic(23, "grounding-lightning", "接地与防雷", "Grounding & Lightning Protection", "C", "接地防雷", "覆盖防雷、SPD、等电位连接、接地网、机柜接地和接地电阻要求。", ["接地", "SPD", "等电位"], ["risks", "ppm", "audit"]),
  topic(24, "cooling-overview", "制冷系统总览", "Cooling System Overview", "D", "制冷架构", "从冷却塔、冷机、泵组到CRAH和数据大厅展示完整冷量路径。", ["冷站", "CRAH", "冷量路径"], ["infrastructure", "digital-twin", "energy-efficiency"]),
  topic(25, "crac-crah", "精密空调", "CRAC / CRAH", "D", "末端空调", "识别风机、盘管、过滤器、加湿器、传感器、阀门和排水部件。", ["CRAC", "CRAH", "温湿度"], ["monitoring", "ppm", "alarms"]),
  topic(26, "chilled-water-system", "冷冻水系统", "Chilled Water System", "D", "冷冻水", "展示一次侧、二次侧、供回水、压差、流量、旁通、水处理和BMS控制。", ["冷冻水", "压差", "水处理"], ["monitoring", "energy-efficiency", "control"]),
  topic(27, "cooling-tower-dry-cooler", "冷却塔与干冷器", "Cooling Tower / Dry Cooler", "D", "散热设备", "比较蒸发式冷却塔和显热式干冷器的结构、效率、水耗和维护。", ["冷却塔", "干冷器", "水质"], ["energy-efficiency", "ppm", "capacity-management"]),
  topic(28, "airflow-management", "风道与气流组织", "Airflow Management", "D", "气流组织", "说明送风、回风、旁通、回流、压差、封堵和气流平衡方法。", ["气流", "压差", "封堵"], ["energy-efficiency", "digital-twin", "workorders"]),
  topic(29, "liquid-cooling", "液冷系统", "Liquid Cooling System", "D", "液冷", "展示设施水环、IT冷却液环、CDU、冷板、快接、传感器和漏液检测。", ["液冷", "CDU", "漏液检测"], ["digital-twin", "monitoring", "risks"]),
  topic(30, "hotspot-detection", "热点识别与治理", "Hotspot Detection & Mitigation", "D", "热管理", "通过热力图、热成像和机柜进风温度识别热点并验证治理效果。", ["热点", "热成像", "整改验证"], ["monitoring", "alarms", "workorders"]),
  topic(31, "fire-suppression", "消防系统", "Fire Suppression System", "E", "消防灭火", "展示烟雾探测、预作用喷淋、气体灭火、联动控制、释放和疏散。", ["消防", "气体灭火", "联动"], ["risks", "events", "control"]),
  topic(32, "vesda-smoke-detection", "早期烟雾探测", "VESDA / Early Smoke Detection", "E", "极早期探测", "说明VESDA探测器、采样管网、分区、阈值、消防主机联动和测试点。", ["VESDA", "采样管", "早期预警"], ["monitoring", "alarms", "ppm"]),
  topic(33, "access-control-security", "门禁与安防", "Access Control & Security", "E", "物理安全", "覆盖安防分区、访问流程、身份认证、访客、机柜保护、审计和SOC。", ["门禁", "安防分区", "审计"], ["risks", "audit", "monitoring"]),
  topic(34, "cctv-patrol", "视频监控与巡检", "CCTV & Patrol", "E", "视频巡检", "展示摄像机覆盖、巡检路线、盲区分析、录像存储和事件联动。", ["CCTV", "巡检", "盲区"], ["monitoring", "ppm", "events"]),
  topic(35, "environmental-monitoring", "环境监控", "Environmental Monitoring", "E", "环境感知", "覆盖温湿度、压差、水浸、颗粒、振动传感器及趋势和阈值管理。", ["温湿度", "水浸", "传感器"], ["monitoring", "alarms", "digital-twin"]),
  topic(36, "dcim-platform", "DCIM管理平台", "DCIM Platform", "E", "DCIM", "说明DCIM分层架构、资产、容量、能耗、监控、工单和系统集成能力。", ["DCIM", "资产", "容量"], ["overview", "capacity-management", "reports"]),
  topic(37, "bms-ba", "BMS/BA楼宇自控系统", "Building Management System", "E", "楼宇自控", "展示应用、管理、控制和现场设备层，以及BACnet、Modbus和OPC UA集成。", ["BMS", "BA", "控制策略"], ["monitoring", "control", "energy-efficiency"]),
  topic(38, "power-environment-monitoring", "动环监控系统", "Power & Environment Monitoring", "E", "动环监控", "展示电力与环境设备、采集网关、网络、监控平台、告警通知和报表。", ["动环", "采集网关", "告警"], ["monitoring", "alarms", "reports"]),
  topic(39, "alarm-severity-response", "告警分级与响应", "Alarm Severity & Response", "F", "告警治理", "建立告警来源、分级、关联、通知、SLA、升级、派单、关闭与复盘流程。", ["告警分级", "SLA", "升级"], ["alarms", "events", "workorders"]),
  topic(40, "change-management", "变更管理", "Change Management", "F", "变更治理", "覆盖申请、风险评估、方案、审批、窗口、实施、回退、复核、记录和审计。", ["变更", "回退", "审批"], ["changes", "control", "audit"]),
  topic(41, "incident-response", "故障处理流程", "Incident Response Process", "F", "事件管理", "建立发现、分诊、定级、安全确认、隔离、排障、恢复、沟通和复盘闭环。", ["事件", "故障处理", "复盘"], ["events", "alarms", "workorders"]),
  topic(42, "routine-inspection", "巡检作业流程", "Routine Inspection", "F", "巡检管理", "展示巡检路线、扫码点检、测量记录、异常取证、派单整改和闭环验证。", ["巡检", "点检", "取证"], ["ppm", "workorders", "audit"]),
  topic(43, "capacity-management", "容量管理", "Capacity Management", "F", "容量治理", "覆盖空间、机柜、电力、制冷、端口和存储容量的监测、预测、预留与瓶颈治理。", ["容量", "预测", "瓶颈"], ["capacity-management", "capacity", "reports"]),
  topic(44, "pue-energy-efficiency", "PUE与能效指标", "PUE & Energy Efficiency", "F", "能效管理", "说明能量流、PUE公式、趋势、基准、WUE、CUE、ERE和优化措施。", ["PUE", "WUE", "CUE"], ["energy-efficiency", "monitoring", "reports"]),
  topic(45, "green-data-center", "绿色节能技术", "Green Data Center", "F", "绿色低碳", "汇总自然冷却、高效UPS、变频、AI调优、余热回收、绿电和节水路径。", ["绿色数据中心", "低碳", "节能"], ["energy-efficiency", "capacity-management", "reports"]),
  topic(46, "redundancy-n1-2n", "高可用架构N+1/2N", "N+1 / 2N Redundancy", "F", "高可用架构", "比较N、N+1、2N、2N+1在电力和制冷系统中的可用性、容错与成本。", ["N+1", "2N", "容错"], ["risks", "capacity-management", "delivery"]),
  topic(47, "disaster-recovery", "灾备与业务连续性", "Disaster Recovery & Business Continuity", "F", "业务连续性", "覆盖主备站点、复制、备份、流量切换、RTO/RPO、演练和指挥体系。", ["灾备", "RTO", "RPO"], ["risks", "events", "delivery"]),
  topic(48, "construction-commissioning", "施工交付与验收", "Construction & Commissioning", "F", "交付验收", "建立图纸评审、施工安装、质量检查、单机与联调测试、资料移交、培训和验收流程。", ["施工", "调试", "验收"], ["delivery", "reports", "audit"]),
  topic(49, "operations-safety-ppe", "运维安全与PPE", "Operations Safety & PPE", "F", "作业安全", "覆盖PPE、上锁挂牌、双人作业、作业许可、JSA、安全执行和应急停止。", ["PPE", "LOTO", "JSA"], ["risks", "control", "audit"]),
  topic(50, "integrated-operations-map", "数据中心综合运行地图", "Integrated Operations Map", "F", "综合运营", "将供电、制冷、网络、安防、消防、平台、工单、容量能效和持续改进统一关联。", ["综合运行", "统一监控", "持续改进"], ["overview", "digital-twin", "delivery", "knowledge"])
];

export function buildKnowledgeSystemSummary(topics: KnowledgeTopic[] = knowledgeTopics): KnowledgeSystemSummary {
  const generated = topics.filter((topicItem) => topicItem.status === "generated").length;
  return {
    total: topics.length,
    generated,
    pending: topics.length - generated,
    generatedPercent: topics.length ? Math.round((generated / topics.length) * 100) : 0,
    chapterCoverage: knowledgeChapters.map((chapter) => {
      const chapterTopics = topics.filter((topicItem) => topicItem.chapterId === chapter.id);
      const chapterGenerated = chapterTopics.filter((topicItem) => topicItem.status === "generated").length;
      return {
        chapterId: chapter.id,
        title: chapter.title,
        total: chapterTopics.length,
        generated: chapterGenerated,
        pending: chapterTopics.length - chapterGenerated
      };
    })
  };
}

function topic(
  sequence: number,
  slug: string,
  zhTitle: string,
  enTitle: string,
  chapterId: KnowledgeChapterId,
  domain: string,
  description: string,
  tags: string[],
  linkedSections: string[],
  status: KnowledgeAssetStatus = "generated"
): KnowledgeTopic {
  const sequenceLabel = sequence.toString().padStart(2, "0");
  return {
    id: `knowledge-${sequenceLabel}`,
    sequence,
    slug,
    zhTitle,
    enTitle,
    chapterId,
    domain,
    description,
    tags,
    linkedSections,
    visualStyle: defaultVisualStyle,
    imagePrompt: `${zhTitle} / ${enTitle}。${description} ${defaultVisualStyle}`,
    assetPath: `/datacenter-training-images/${sequenceLabel}-${slug}.webp`,
    sourceLabel: "数据中心基础设施高效高质量运维管理培训图谱",
    status
  };
}

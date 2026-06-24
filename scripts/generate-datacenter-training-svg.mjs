import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "datacenter-training-images-svg");
mkdirSync(outDir, { recursive: true });

const palette = {
  power: ["#1d4ed8", "#f97316"],
  cooling: ["#0f766e", "#38bdf8"],
  network: ["#4338ca", "#06b6d4"],
  safety: ["#b91c1c", "#f59e0b"],
  ops: ["#374151", "#22c55e"],
  facility: ["#0f766e", "#6366f1"],
};

const slides = [
  ["01-data-center-overview.svg", "数据中心总体架构", "Data Center Overview", "facility", "overview", ["园区接入 Campus Utility", "供配电 Power Chain", "制冷 Cooling Plant", "网络核心 Network Core", "运维监控 DCIM"], ["市电→变压器→UPS→PDU→IT负载", "冷站→空调→冷热通道→回风", "网络、安防、消防、动环统一监控"]],
  ["02-site-selection-campus-planning.svg", "选址与园区规划", "Site Selection & Campus Planning", "facility", "campus", ["电力可用性 Utility Capacity", "光纤路由 Fiber Diversity", "防洪 Flood Buffer", "交通物流 Logistics", "扩展预留 Expansion"], ["靠近可靠电源与多运营商光纤", "规划安全周界、噪声边界和分期扩容", "避开洪水、地震、污染和高风险邻近设施"]],
  ["03-white-space-gray-space.svg", "白空间与灰空间分区", "White Space / Gray Space", "facility", "zones", ["白空间 White Space", "灰空间 Gray Space", "机电区 MEP", "网络间 Network Room", "安防边界 Security Boundary"], ["白空间承载 IT 设备和机柜", "灰空间承载供电、制冷、消防等支撑系统", "不同区域采用不同权限和巡检策略"]],
  ["04-floor-layout.svg", "机房平面布局", "Floor Layout", "facility", "floor", ["机柜列 Rack Rows", "冷通道 Cold Aisle", "热通道 Hot Aisle", "维护通道 Service Aisle", "消防疏散 Egress"], ["按机柜列、空调覆盖和维护动线组织布局", "桥架、母线槽、传感器保持可维护", "安全出口和设备搬运路径不得被占用"]],
  ["05-hot-aisle-cold-aisle.svg", "机柜冷热通道", "Hot Aisle / Cold Aisle", "cooling", "aisle", ["冷通道 Cold Aisle", "热通道 Hot Aisle", "封闭通道 Containment", "盲板 Blanking Panel", "温度传感器 Sensor"], ["冷空气进入服务器前端", "热空气从服务器后端集中回收", "盲板和封闭通道减少冷热混风"]],
  ["06-rack-anatomy.svg", "机柜结构与设备安装", "Rack Anatomy", "facility", "rack", ["42U机柜 42U Rack", "ToR交换机 ToR Switch", "配线架 Patch Panel", "垂直PDU Vertical PDU", "接地点 Ground"], ["按 U 位规划设备高度与重量", "前进后出气流保持一致", "电源线和数据线分区理线"]],
  ["07-server-hardware.svg", "服务器硬件组成", "Server Hardware", "facility", "server", ["CPU", "内存 Memory", "硬盘 Drive Bay", "网卡 NIC", "冗余电源 PSU"], ["服务器由计算、内存、存储、网络和电源组成", "关键部件支持热插拔和冗余", "气流路径通常为前进后出"]],
  ["08-storage-systems.svg", "存储系统架构", "Storage Systems", "network", "storage", ["SAN", "NAS", "对象存储 Object", "RAID/Erasure", "备份 Backup"], ["块、文件、对象存储服务不同业务场景", "控制器、磁盘柜和网络路径需冗余", "容量、性能、保护级别需要共同设计"]],
  ["09-network-topology.svg", "网络拓扑", "Network Topology", "network", "topology", ["核心 Core", "汇聚 Aggregation", "接入 Access", "边界 Border", "带外 OOB"], ["清晰区分生产、管理和带外网络", "核心与汇聚设备采用双归冗余", "网络拓扑要标注链路速率和故障域"]],
  ["10-core-aggregation-access.svg", "核心、汇聚、接入网络", "Core / Aggregation / Access", "network", "layers", ["核心层 Core", "汇聚层 Aggregation", "接入层 Access", "防火墙 Firewall", "负载均衡 Load Balancer"], ["核心层负责高速转发", "汇聚层承载策略和东西向流量", "接入层连接服务器和机柜交换机"]],
  ["11-fiber-cabling.svg", "光纤布线系统", "Fiber Cabling", "network", "fiber", ["MDF主配线 Main Distribution", "ODF光纤配线 Optical Distribution", "干线 Trunk", "跳纤 Patch Cord", "冗余路径 Diverse Path"], ["光纤链路应有 A/B 路由", "端口、芯数、极性和损耗需记录", "弯曲半径和清洁度直接影响稳定性"]],
  ["12-copper-cabling-patch-panels.svg", "铜缆与配线架", "Copper Cabling & Patch Panels", "network", "copper", ["Cat6A铜缆 Copper", "配线架 Patch Panel", "理线器 Manager", "端口编号 Port ID", "测试认证 Certification"], ["铜缆适合短距管理和接入连接", "配线架统一端接和跳接", "链路需做通断、串扰和带宽认证"]],
  ["13-cable-labeling-routing.svg", "布线标签与路径管理", "Cable Labeling & Routing", "network", "labeling", ["源端 Source", "目标端 Destination", "路径 Route", "标签 Label", "变更记录 Change Record"], ["每根线缆应有唯一编号", "标签关联机柜、端口和业务", "路径管理降低误拔和故障定位时间"]],
  ["14-electrical-power-chain.svg", "供电系统总览", "Electrical Power Chain", "power", "powerchain", ["市电 Utility", "变压器 Transformer", "UPS", "PDU", "IT负载 IT Load"], ["供电链路从市电进入到机柜负载", "关键节点采用冗余和旁路设计", "容量、选择性保护和维护隔离要同步考虑"]],
  ["15-utility-transformer.svg", "市电与变压器", "Utility & Transformer", "power", "substation", ["市电进线 Utility Feed", "高压柜 MV Switchgear", "变压器 Transformer", "低压母线 LV Bus", "计量 Metering"], ["市电接入决定容量上限和可靠性", "变压器完成电压等级转换", "保护、计量和接地需符合电气规范"]],
  ["16-lv-switchgear.svg", "低压配电柜", "LV Switchgear", "power", "switchgear", ["进线柜 Incomer", "母联 Bus Coupler", "馈线柜 Feeder", "断路器 Breaker", "保护继电器 Relay"], ["低压柜负责分配和保护", "断路器整定影响选择性跳闸", "母联和分段支持检修及故障隔离"]],
  ["17-ups-system.svg", "UPS 系统", "UPS System", "power", "ups", ["整流器 Rectifier", "逆变器 Inverter", "静态旁路 Static Bypass", "维修旁路 Maintenance Bypass", "电池 Battery"], ["UPS 在市电异常时维持连续供电", "在线双变换隔离输入扰动", "旁路路径用于故障和检修切换"]],
  ["18-battery-system.svg", "电池系统", "Battery System", "power", "battery", ["电池柜 Battery Cabinet", "BMS", "熔断器 Fuse", "温度监测 Temp Sensor", "续航时间 Runtime"], ["电池提供 UPS 后备能量", "温度和内阻监测决定健康状态", "维护需关注绝缘、连接和热失控风险"]],
  ["19-diesel-generator.svg", "柴油发电机", "Diesel Generator", "power", "generator", ["发动机 Engine", "发电机 Alternator", "油箱 Fuel Tank", "散热 Radiator", "排烟 Exhaust"], ["柴发承担长时间后备供电", "启动、并机和带载测试需定期验证", "燃油、通风、排烟和噪声必须纳入设计"]],
  ["20-transfer-switching.svg", "ATS/STS 切换系统", "Transfer Switching", "power", "transfer", ["ATS自动转换 Automatic Transfer", "STS静态切换 Static Transfer", "A路 Source A", "B路 Source B", "负载 Load"], ["ATS 常用于电源源侧切换", "STS 面向敏感负载快速切换", "切换逻辑必须防止反送电和误动作"]],
  ["21-pdu-rpp-distribution.svg", "PDU 与 RPP 配电", "Power Distribution Units", "power", "pdu", ["PDU配电柜 PDU", "RPP远程配电 Remote Power Panel", "支路 Branch Circuit", "监测 Metering", "机柜输出 Rack Feed"], ["PDU/RPP 将 UPS 输出分配到机柜", "支路监测用于容量和故障定位", "A/B 路供电保持路径独立"]],
  ["22-rack-power.svg", "机柜级供电", "Rack Power", "power", "rackpower", ["A路 PDU A", "B路 PDU B", "双电源设备 Dual PSU", "单电源设备 Single PSU", "负载率 Load"], ["双电源设备分别接入 A/B 路", "单电源设备需使用 STS 或转接策略", "机柜功率、相位和平衡需持续监控"]],
  ["23-grounding-lightning.svg", "接地与防雷", "Grounding & Lightning Protection", "power", "grounding", ["保护接地 PE", "等电位 Bonding", "防雷 SPD", "接地母排 Ground Bar", "机柜接地 Rack Bond"], ["接地保障人身和设备安全", "等电位连接降低电位差", "SPD 分级泄放雷击和浪涌能量"]],
  ["24-cooling-overview.svg", "制冷系统总览", "Cooling System Overview", "cooling", "coolingchain", ["冷站 Chiller Plant", "冷冻水 Chilled Water", "CRAH", "机柜负载 IT Load", "热回水 Return"], ["制冷链路从冷站到机房末端", "供回水、风量和负载要匹配", "监控温湿度、压差和能效指标"]],
  ["25-crac-crah.svg", "精密空调", "CRAC / CRAH", "cooling", "crah", ["风机 Fan", "盘管 Coil", "过滤器 Filter", "加湿 Humidifier", "控制器 Controller"], ["CRAC/CRAH 调节机房温湿度", "风量和盘管能力决定制冷输出", "过滤、加湿和告警需纳入维护"]],
  ["26-chilled-water-system.svg", "冷冻水系统", "Chilled Water System", "cooling", "chilledwater", ["冷水机组 Chiller", "冷冻泵 CHW Pump", "供水 Supply", "回水 Return", "阀门 Valve"], ["冷冻水系统通过水循环传递冷量", "泵、阀、传感器影响流量和压差", "供回水温差用于判断系统效率"]],
  ["27-cooling-tower-dry-cooler.svg", "冷却塔与干冷器", "Cooling Tower / Dry Cooler", "cooling", "tower", ["冷却塔 Cooling Tower", "干冷器 Dry Cooler", "冷却水泵 CW Pump", "补水 Make-up Water", "排污 Blowdown"], ["冷却塔通过蒸发带走热量", "干冷器适合节水或低湿度场景", "水质、结垢、漂水和冬季防冻需管理"]],
  ["28-airflow-management.svg", "风道与气流组织", "Airflow Management", "cooling", "airflow", ["架空地板 Raised Floor", "穿孔板 Perforated Tile", "回风 Return Air", "压差 Pressure", "气流短路 Bypass"], ["气流组织决定冷量是否到达设备", "堵漏、盲板和封闭通道降低旁通风", "压差和温度场用于优化布局"]],
  ["29-liquid-cooling.svg", "液冷系统", "Liquid Cooling", "cooling", "liquid", ["CDU冷量分配 Cooling Distribution Unit", "冷板 Cold Plate", "歧管 Manifold", "快接头 Quick Coupler", "漏液检测 Leak Detection"], ["液冷适合高密度 AI/HPC 负载", "CDU 隔离设施侧和 IT 侧循环", "漏液检测、接头可靠性和水质是关键"]],
  ["30-hotspot-detection.svg", "热点识别与治理", "Hotspot Detection", "cooling", "hotspot", ["热成像 Thermal", "温度传感器 Sensor", "过载机柜 Overloaded Rack", "气流阻塞 Air Blockage", "整改 Action"], ["热点来自负载集中、气流不足或混风", "通过热图和传感器定位问题", "治理包括封堵、调风、迁移负载和扩容"]],
  ["31-fire-suppression.svg", "消防系统", "Fire Suppression", "safety", "fire", ["探测 Detection", "报警 Alarm", "气体灭火 Gas Suppression", "预作用 Sprinkler", "联动 Interlock"], ["消防系统覆盖探测、报警、联动和灭火", "数据机房常用洁净气体或预作用系统", "放气前需声光警报和人员撤离"]],
  ["32-vesda-smoke-detection.svg", "早期烟雾探测", "VESDA / Early Smoke Detection", "safety", "vesda", ["采样管 Sampling Pipe", "探测主机 Detector", "过滤器 Filter", "报警级别 Alarm Level", "联动输出 Relay"], ["极早期探测通过主动采样发现微烟", "报警分级用于预警、行动和联动", "采样孔布置和气流路径影响灵敏度"]],
  ["33-access-control-security.svg", "门禁与安防", "Access Control & Security", "safety", "security", ["围界 Perimeter", "门禁 Access Control", "双门互锁 Mantrap", "访客 Visitor", "审计 Audit"], ["安防采用分区分级授权", "机房入口常用双门互锁和身份核验", "访客、工单和录像需可审计追踪"]],
  ["34-cctv-patrol.svg", "视频监控与巡检", "CCTV & Patrol", "safety", "cctv", ["摄像机 CCTV", "巡检路线 Patrol Route", "盲区 Blind Spot", "录像存储 Recording", "异常事件 Event"], ["摄像机覆盖出入口、通道和关键设备", "巡检路线应覆盖安全和设施风险点", "录像与门禁、告警、工单联动"]],
  ["35-environmental-monitoring.svg", "环境监控", "Environmental Monitoring", "ops", "envmon", ["温度 Temperature", "湿度 Humidity", "漏水 Water Leak", "压差 Pressure", "颗粒 Particle"], ["环境监测保障 IT 运行边界", "传感器布点覆盖机柜前后和关键区域", "趋势分析比单点告警更能发现隐患"]],
  ["36-dcim-platform.svg", "DCIM 管理平台", "DCIM Platform", "ops", "dcim", ["资产 Asset", "容量 Capacity", "能耗 Energy", "告警 Alarm", "工单 Work Order"], ["DCIM 连接资产、容量、能耗和运维流程", "与动环、BMS、ITSM 数据集成", "看板应支持定位、追踪和趋势分析"]],
  ["37-bms-ba.svg", "BMS/BA 楼宇自控", "Building Management System", "ops", "bms", ["PLC/DDC", "冷站控制 Chiller Control", "阀门 Valve", "泵 Pump", "趋势 Trend"], ["BMS/BA 控制楼宇机电设备", "自动化策略影响能效和稳定性", "点表、联锁和趋势需在交付时核验"]],
  ["38-power-environment-monitoring.svg", "动环监控", "Power & Environment Monitoring", "ops", "pem", ["UPS监控 UPS", "配电 Meter", "空调 CRAH", "漏水 Leak", "短信/通知 Notification"], ["动环监控聚合供电、制冷和环境告警", "告警需分级、定位、派单和闭环", "关键测点要有通信和电源冗余"]],
  ["39-alarm-severity-response.svg", "告警分级与响应", "Alarm Severity & Response", "ops", "alarm", ["信息 Info", "预警 Warning", "严重 Major", "紧急 Critical", "升级 Escalation"], ["按影响范围和时间敏感度分级", "每级告警对应响应时限和升级路径", "避免告警风暴并保留根因关联"]],
  ["40-change-management.svg", "变更管理", "Change Management", "ops", "change", ["申请 Request", "评审 Review", "审批 Approval", "实施 Execution", "回退 Rollback"], ["所有高风险操作必须纳入变更", "变更前确认影响、窗口、回退和通信", "变更后复核监控、日志和业务状态"]],
  ["41-incident-response.svg", "故障处理流程", "Incident Response", "ops", "incident", ["发现 Detect", "定级 Classify", "隔离 Isolate", "恢复 Recover", "复盘 Review"], ["故障处理先保障人员与业务安全", "按影响面、根因和恢复路径组织响应", "复盘形成整改项和知识库"]],
  ["42-routine-inspection.svg", "巡检作业流程", "Routine Inspection", "ops", "inspection", ["计划 Plan", "路线 Route", "点检 Checkpoint", "记录 Record", "整改 Action"], ["巡检覆盖设备状态、环境、安全和隐患", "使用标准点检项降低遗漏", "异常必须记录、派单、复核闭环"]],
  ["43-capacity-management.svg", "容量管理", "Capacity Management", "ops", "capacity", ["空间 Space", "电力 Power", "制冷 Cooling", "网络 Network", "增长预测 Forecast"], ["容量管理同时看空间、电力、制冷和网络", "用趋势预测扩容窗口", "避免单一资源提前触顶造成瓶颈"]],
  ["44-pue-energy-efficiency.svg", "PUE 与能效指标", "PUE & Energy Efficiency", "cooling", "pue", ["总能耗 Total Facility Energy", "IT能耗 IT Energy", "PUE", "WUE", "CUE"], ["PUE = 总设施能耗 / IT 能耗", "指标需结合气候、负载率和可靠性理解", "持续计量比单次测试更有价值"]],
  ["45-green-data-center.svg", "绿色节能技术", "Green Data Center", "cooling", "green", ["自然冷却 Free Cooling", "高效UPS Efficient UPS", "变频 VFD", "余热回收 Heat Reuse", "可再生能源 Renewable"], ["绿色数据中心综合降低能耗和碳排", "节能措施需不降低可靠性", "通过计量、控制和优化持续改进"]],
  ["46-redundancy-n1-2n.svg", "高可用架构", "N+1 / 2N Redundancy", "facility", "redundancy", ["N容量 Required Capacity", "N+1冗余 N+1", "2N双系统 2N", "故障域 Fault Domain", "维护并发 Concurrent Maintainability"], ["冗余设计提升故障和维护承受能力", "N+1 提供单点备用容量", "2N 通过双独立系统降低共同故障风险"]],
  ["47-disaster-recovery.svg", "灾备与业务连续性", "Disaster Recovery", "ops", "dr", ["主站 Primary", "灾备站 DR Site", "RTO", "RPO", "演练 Drill"], ["灾备关注业务恢复时间和数据恢复点", "跨地域设计降低区域性风险", "定期演练验证流程、权限和数据一致性"]],
  ["48-construction-commissioning.svg", "施工交付与验收", "Construction & Commissioning", "facility", "commissioning", ["施工 Construction", "单机测试 Component Test", "系统联调 Integrated Test", "负载测试 Load Bank", "移交 Handover"], ["交付从施工质量走向系统能力验证", "联调验证电力、制冷、消防和监控联动", "资料、点表、图纸和培训必须同步移交"]],
  ["49-operations-safety-ppe.svg", "运维安全与 PPE", "Operations Safety & PPE", "safety", "ppe", ["PPE个人防护 Personal Protective Equipment", "LOTO上锁挂牌", "电气安全 Electrical Safety", "高温/噪声 Heat/Noise", "作业许可 Work Permit"], ["作业前识别能量源和环境风险", "电气、动火、高处和受限空间需许可", "PPE 是最后防线，不能替代隔离措施"]],
  ["50-integrated-operations-map.svg", "数据中心综合运行地图", "Integrated Operations Map", "ops", "integrated", ["资产 Asset", "电力 Power", "制冷 Cooling", "网络 Network", "流程 Process"], ["将设施、IT、安防和运维流程统一成运行地图", "告警、工单、容量、能效形成闭环", "用于培训、值班交接和应急指挥"]],
];

function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
}

function text(x, y, content, cls = "label", extra = "") {
  return `<text x="${x}" y="${y}" class="${cls}" ${extra}>${esc(content)}</text>`;
}

function visualUnits(value) {
  return Array.from(value).reduce((sum, ch) => sum + (/[^\x00-\xff]/.test(ch) ? 2 : 1), 0);
}

function wrapText(value, maxUnits) {
  const out = [];
  let line = "";
  for (const ch of Array.from(value)) {
    if (visualUnits(line + ch) > maxUnits && line.trim()) {
      out.push(line.trim());
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line.trim()) out.push(line.trim());
  return out;
}

function textBlock(x, y, content, cls = "small", maxUnits = 32, lineGap = 25, extra = "") {
  const lines = wrapText(content, maxUnits);
  const tspans = lines
    .map((line, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : lineGap}">${esc(line)}</tspan>`)
    .join("");
  return `<text x="${x}" y="${y}" class="${cls}" ${extra}>${tspans}</text>`;
}

function box(x, y, w, h, label, color = "#ffffff", cls = "box") {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" class="${cls}" fill="${color}"/>${text(x + w / 2, y + h / 2 + 8, label, "boxText", 'text-anchor="middle"')}`;
}

function arrow(x1, y1, x2, y2, color = "var(--accent)", width = 5, dashed = false) {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" marker-end="url(#arrow)" ${dashed ? 'stroke-dasharray="14 12"' : ""}/>`;
}

function badge(x, y, label, color) {
  return `<rect x="${x}" y="${y}" width="210" height="42" rx="21" fill="${color}" opacity=".14"/><circle cx="${x + 24}" cy="${y + 21}" r="8" fill="${color}"/>${text(x + 44, y + 27, label, "tiny")}`;
}

function rack(x, y, label, color = "#94a3b8") {
  const units = Array.from({ length: 8 }, (_, i) => `<rect x="${x + 18}" y="${y + 22 + i * 22}" width="104" height="16" rx="3" fill="${i % 2 ? "#dbeafe" : "#e2e8f0"}" stroke="#94a3b8"/>`).join("");
  return `<g><rect x="${x}" y="${y}" width="140" height="230" rx="10" fill="#f8fafc" stroke="#475569" stroke-width="3"/>${units}<rect x="${x + 132}" y="${y + 18}" width="7" height="190" fill="${color}"/>${text(x + 70, y + 258, label, "tiny", 'text-anchor="middle"')}</g>`;
}

function device(x, y, w, h, label, color) {
  return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#f8fafc" stroke="${color}" stroke-width="3"/><rect x="${x + 16}" y="${y + 16}" width="${w - 32}" height="16" rx="4" fill="${color}" opacity=".22"/><circle cx="${x + w - 28}" cy="${y + h - 24}" r="7" fill="#22c55e"/>${text(x + w / 2, y + h / 2 + 12, label, "boxText", 'text-anchor="middle"')}</g>`;
}

function processDiagram(items, color, accent) {
  const startX = 350;
  const y = 410;
  const w = 190;
  const gap = 48;
  return items.map((item, i) => {
    const x = startX + i * (w + gap);
    return `<g>${box(x, y, w, 92, item, i % 2 ? "#eef2ff" : "#ecfeff")}${i < items.length - 1 ? arrow(x + w + 8, y + 46, x + w + gap - 8, y + 46, accent, 4) : ""}</g>`;
  }).join("") + `<path d="M460 560 C690 680 1080 680 1310 560" fill="none" stroke="${color}" stroke-width="5" stroke-dasharray="12 14"/><text x="885" y="680" class="small" text-anchor="middle">闭环优化 Continuous Improvement</text>`;
}

function topologyDiagram(color, accent, points) {
  const labels = [...points, "冗余链路 Redundant Link", "带外管理 OOB"].slice(0, 7);
  const core = box(805, 275, 310, 70, labels[0] ?? "核心 Core", "#eef2ff");
  const agg = [box(520, 445, 260, 68, labels[1] ?? "汇聚 A Aggregation", "#ecfeff"), box(1140, 445, 260, 68, labels[2] ?? "汇聚 B Aggregation", "#ecfeff")].join("");
  const access = [360, 610, 860, 1110, 1360].map((x, i) => device(x, 625, 180, 86, labels[i + 3] ?? `接入${i + 1} Access`, accent)).join("");
  const links = [arrow(880, 350, 650, 445, color, 4), arrow(1040, 350, 1270, 445, color, 4), arrow(650, 515, 450, 625, accent, 4), arrow(650, 515, 700, 625, accent, 4), arrow(1270, 515, 950, 625, accent, 4), arrow(1270, 515, 1200, 625, accent, 4), arrow(1270, 515, 1450, 625, accent, 4)].join("");
  return `${links}${core}${agg}${access}`;
}

function powerDiagram(color, accent, points) {
  const labels = [...points, "负载 Load"].slice(0, 6);
  return labels.map((label, i) => {
    const x = 255 + i * 250;
    return `<g>${device(x, 430, 185, 92, label, i % 2 ? accent : color)}${i < labels.length - 1 ? arrow(x + 188, 476, x + 247, 476, accent, 5) : ""}</g>`;
  }).join("") + `<path d="M725 610 L725 700 L1225 700 L1225 610" fill="none" stroke="${color}" stroke-width="5" stroke-dasharray="14 10"/><text x="975" y="740" class="small" text-anchor="middle">旁路/冗余路径 Bypass & Redundancy</text>`;
}

function coolingDiagram(color, accent, points) {
  const labels = [...points, "热回路 Return"].slice(0, 5);
  return [
    device(290, 410, 220, 105, labels[0] ?? "冷站 Chiller Plant", color),
    device(645, 410, 220, 105, labels[1] ?? "泵组 Pumps", accent),
    device(1000, 410, 220, 105, labels[2] ?? "CRAH/CRAC", color),
    rack(1385, 345, labels[3] ?? "IT负载 IT Load", accent),
    arrow(512, 460, 642, 460, "#0284c7", 6),
    arrow(868, 460, 997, 460, "#0284c7", 6),
    arrow(1222, 460, 1384, 430, "#0284c7", 6),
    arrow(1390, 545, 1225, 555, "#ef4444", 6),
    arrow(1000, 555, 650, 555, "#ef4444", 6),
    arrow(645, 555, 400, 555, "#ef4444", 6),
    text(895, 365, "蓝色供冷 Supply / 红色回热 Return", "small", 'text-anchor="middle"'),
  ].join("");
}

function floorDiagram(color, accent, points) {
  const racks = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 8; c++) {
      racks.push(`<rect x="${430 + c * 95}" y="${275 + r * 118}" width="62" height="88" rx="6" fill="${r % 2 ? "#e0f2fe" : "#e2e8f0"}" stroke="#475569"/>`);
    }
  }
  const aisles = [text(820, 385, "冷通道 Cold Aisle", "small", 'text-anchor="middle"'), text(820, 505, "热通道 Hot Aisle", "small", 'text-anchor="middle"')].join("");
  return `<rect x="360" y="230" width="920" height="540" rx="18" fill="#f8fafc" stroke="#94a3b8" stroke-width="3"/>${racks.join("")}${aisles}${device(1330, 285, 185, 82, points[0] ?? "CRAH", color)}${device(1330, 430, 185, 82, points[1] ?? "配电 PDU", accent)}${device(1330, 575, 185, 82, points[2] ?? "消防 Fire", "#dc2626")}${arrow(1328, 325, 1260, 370, "#38bdf8", 5)}${arrow(1260, 560, 1328, 615, "#ef4444", 5)}`;
}

function rackDiagram(color, accent, points) {
  return `${rack(525, 280, points[0] ?? "前视图 Front", color)}${rack(825, 280, points[1] ?? "后视图 Rear", accent)}${device(1125, 310, 245, 76, points[2] ?? "ToR交换机 ToR Switch", color)}${device(1125, 420, 245, 76, points[3] ?? "配线架 Patch Panel", accent)}${device(1125, 530, 245, 76, points[4] ?? "垂直PDU Vertical PDU", "#f97316")}${arrow(665, 394, 825, 394, "#38bdf8", 5)}${arrow(965, 505, 1120, 568, "#f97316", 5)}${text(746, 360, "前进后出气流", "small", 'text-anchor="middle"')}${text(746, 390, "Front-to-Back Airflow", "small", 'text-anchor="middle"')}`;
}

function campusDiagram(color, accent, points) {
  return `<rect x="350" y="240" width="1060" height="540" rx="20" fill="#ecfdf5" stroke="#64748b" stroke-width="3"/><path d="M360 700 C620 590 780 730 1030 600 C1180 525 1260 570 1400 500" fill="none" stroke="#94a3b8" stroke-width="18" opacity=".45"/><rect x="535" y="345" width="420" height="230" rx="16" fill="#dbeafe" stroke="${color}" stroke-width="4"/><rect x="1005" y="335" width="230" height="120" rx="14" fill="#fef3c7" stroke="${accent}" stroke-width="4"/><rect x="1010" y="535" width="240" height="100" rx="14" fill="#e0f2fe" stroke="#0284c7" stroke-width="4"/><rect x="395" y="300" width="110" height="110" rx="12" fill="#fee2e2" stroke="#dc2626" stroke-width="3"/><rect x="1255" y="255" width="110" height="100" rx="12" fill="#f1f5f9" stroke="#475569" stroke-width="3"/>${textBlock(745, 448, points[0] ?? "数据中心楼 Data Hall", "boxText", 18, 22, 'text-anchor="middle"')}${textBlock(1120, 395, points[1] ?? "柴发区 Generator Yard", "tiny", 18, 20, 'text-anchor="middle"')}${textBlock(1130, 585, points[2] ?? "冷站 Cooling Plant", "tiny", 18, 20, 'text-anchor="middle"')}${textBlock(450, 350, points[3] ?? "变电站 Substation", "tiny", 16, 18, 'text-anchor="middle"')}${textBlock(1310, 305, points[4] ?? "门卫 Gate", "tiny", 16, 18, 'text-anchor="middle"')}${arrow(505, 355, 535, 425, "#f97316", 5)}${arrow(745, 345, 745, 260, "#6366f1", 5, true)}${text(745, 235, "双路由 / 双系统 Diversity", "small", 'text-anchor="middle"')}`;
}

function serverDiagram(color, accent) {
  return `<rect x="430" y="340" width="770" height="260" rx="20" fill="#f8fafc" stroke="#334155" stroke-width="5"/><rect x="455" y="385" width="180" height="145" rx="10" fill="#dbeafe" stroke="${color}" stroke-width="3"/>${text(545, 462, "CPU", "boxText", 'text-anchor="middle"')}<rect x="670" y="385" width="210" height="62" rx="8" fill="#ecfeff" stroke="${accent}" stroke-width="3"/>${text(775, 425, "内存 Memory", "boxText", 'text-anchor="middle"')}<rect x="670" y="470" width="210" height="62" rx="8" fill="#ecfeff" stroke="${accent}" stroke-width="3"/>${text(775, 510, "网卡 NIC", "boxText", 'text-anchor="middle"')}<g>${[0,1,2,3,4,5].map(i=>`<rect x="${920+i*42}" y="390" width="32" height="128" rx="6" fill="#fef3c7" stroke="#f59e0b"/>`).join("")}</g>${text(1045, 550, "硬盘 Drive Bay", "boxText", 'text-anchor="middle"')}<rect x="1220" y="370" width="160" height="80" rx="8" fill="#fee2e2" stroke="#dc2626" stroke-width="3"/>${text(1300, 420, "电源 PSU A/B", "boxText", 'text-anchor="middle"')}${arrow(415, 470, 335, 470, "#38bdf8", 5)}${arrow(1390, 470, 1480, 470, "#ef4444", 5)}${text(330, 520, "冷风 Cold", "small", 'text-anchor="middle"')}${text(1485, 520, "热风 Hot", "small", 'text-anchor="middle"')}`;
}

function securityDiagram(color, accent, points) {
  return `<rect x="385" y="260" width="1010" height="470" rx="22" fill="#f8fafc" stroke="#334155" stroke-width="4"/><rect x="485" y="345" width="230" height="230" rx="18" fill="#e0f2fe" stroke="${color}" stroke-width="4"/>${textBlock(600, 455, points[0] ?? "受控区 Controlled Area", "boxText", 18, 22, 'text-anchor="middle"')}<rect x="780" y="345" width="190" height="230" rx="18" fill="#fef3c7" stroke="${accent}" stroke-width="4"/>${textBlock(875, 455, points[1] ?? "双门互锁 Mantrap", "boxText", 15, 22, 'text-anchor="middle"')}<rect x="1035" y="345" width="250" height="230" rx="18" fill="#fee2e2" stroke="#dc2626" stroke-width="4"/>${textBlock(1160, 455, points[2] ?? "核心机房 Data Hall", "boxText", 18, 22, 'text-anchor="middle"')}${arrow(715, 460, 780, 460, accent, 5)}${arrow(970, 460, 1035, 460, "#dc2626", 5)}${badge(470, 625, points[3] ?? "门禁 Access", color)}${badge(750, 625, points[4] ?? "视频 CCTV", accent)}${badge(1030, 625, "审计 Audit", "#dc2626")}`;
}

function genericDiagram(type, points, color, accent) {
  if (["topology", "layers", "storage", "fiber", "copper", "labeling"].includes(type)) return topologyDiagram(color, accent, points);
  if (["powerchain", "substation", "switchgear", "ups", "battery", "generator", "transfer", "pdu", "rackpower", "grounding"].includes(type)) return powerDiagram(color, accent, points);
  if (["coolingchain", "crah", "chilledwater", "tower", "airflow", "liquid", "hotspot", "pue", "green"].includes(type)) return coolingDiagram(color, accent, points);
  if (["floor", "zones", "aisle"].includes(type)) return floorDiagram(color, accent, points);
  if (type === "rack") return rackDiagram(color, accent, points);
  if (type === "server") return serverDiagram(color, accent);
  if (["campus", "overview", "commissioning", "redundancy", "integrated"].includes(type)) return campusDiagram(color, accent, points);
  if (["security", "cctv", "fire", "vesda", "ppe"].includes(type)) return securityDiagram(color, accent, points);
  return processDiagram(points.slice(0, 5), color, accent);
}

function slideSvg(slide, index) {
  const [file, zh, en, group, type, points, notes] = slide;
  const [color, accent] = palette[group];
  const diagram = genericDiagram(type, points, color, accent);
  const pointList = points.map((p, i) => `<g><circle cx="118" cy="${245 + i * 68}" r="13" fill="${i % 2 ? accent : color}"/>${textBlock(145, 254 + i * 68, p, "sideText", 25, 24)}</g>`).join("");
  const noteList = notes.map((p, i) => `<g><rect x="1275" y="${235 + i * 128}" width="450" height="96" rx="14" fill="${i % 2 ? "#f8fafc" : "#ffffff"}" stroke="#cbd5e1"/>${textBlock(1300, 270 + i * 128, p, "note", 38, 26)}</g>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" role="img" aria-label="${esc(zh)} ${esc(en)}">
  <defs>
    <marker id="arrow" markerWidth="14" markerHeight="14" refX="11" refY="5" orient="auto" markerUnits="strokeWidth">
      <path d="M0,0 L12,5 L0,10 z" fill="${accent}"/>
    </marker>
    <linearGradient id="header" x1="0" x2="1">
      <stop offset="0" stop-color="${color}"/>
      <stop offset="1" stop-color="${accent}"/>
    </linearGradient>
    <style>
      :root { --main: ${color}; --accent: ${accent}; }
      .bg { fill: #f8fafc; }
      .panel { fill: #ffffff; stroke: #d7dee8; stroke-width: 2; }
      .grid { stroke: #e2e8f0; stroke-width: 1; }
      .title { font: 700 48px "Noto Sans SC", "Microsoft YaHei", Arial, sans-serif; fill: #0f172a; }
      .subtitle { font: 500 26px Arial, "Noto Sans SC", sans-serif; fill: #475569; }
      .section { font: 700 24px "Noto Sans SC", Arial, sans-serif; fill: #0f172a; }
      .label { font: 600 22px "Noto Sans SC", Arial, sans-serif; fill: #0f172a; }
      .boxText { font: 700 20px "Noto Sans SC", Arial, sans-serif; fill: #0f172a; }
      .sideText { font: 600 21px "Noto Sans SC", Arial, sans-serif; fill: #243041; }
      .note { font: 600 20px "Noto Sans SC", Arial, sans-serif; fill: #334155; }
      .small { font: 600 18px "Noto Sans SC", Arial, sans-serif; fill: #475569; }
      .tiny { font: 600 16px "Noto Sans SC", Arial, sans-serif; fill: #475569; }
      .box { stroke: #94a3b8; stroke-width: 2.5; }
    </style>
    <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" class="grid"/>
    </pattern>
  </defs>
  <rect width="1920" height="1080" class="bg"/>
  <rect x="0" y="0" width="1920" height="132" fill="url(#header)" opacity=".12"/>
  <rect x="0" y="0" width="1920" height="8" fill="url(#header)"/>
  <text x="70" y="72" class="title">${String(index).padStart(2, "0")} ${esc(zh)}</text>
  <text x="72" y="112" class="subtitle">${esc(en)}</text>
  <text x="1770" y="74" class="subtitle" text-anchor="end">Data Center Training SVG</text>
  <rect x="70" y="178" width="360" height="760" rx="22" class="panel"/>
  <text x="105" y="220" class="section">关键知识点 Key Points</text>
  ${pointList}
  <rect x="470" y="178" width="760" height="760" rx="22" class="panel"/>
  <rect x="495" y="205" width="710" height="705" rx="18" fill="url(#grid)" opacity=".7"/>
  <text x="505" y="225" class="section">系统图解 System Diagram</text>
  <g transform="translate(-115, -55) scale(.78)">
    ${diagram}
  </g>
  <rect x="1260" y="178" width="590" height="760" rx="22" class="panel"/>
  <text x="1295" y="220" class="section">培训提示 Training Notes</text>
  ${noteList}
  <line x1="1295" y1="642" x2="1810" y2="642" stroke="#e2e8f0" stroke-width="2"/>
  ${badge(1300, 675, "工程准确 Engineering", color)}
  ${badge(1300, 735, "可维护 Maintainable", accent)}
  ${badge(1300, 795, "可审计 Auditable", "#64748b")}
  <text x="70" y="1008" class="small">矢量格式 SVG：可无损缩放，适合 PPT、网页课件与印刷。Vector SVG: lossless scaling for slides, web training, and print.</text>
  <text x="1850" y="1008" class="small" text-anchor="end">No logo · No watermark · Bilingual labels</text>
</svg>
`;
}

for (const [i, slide] of slides.entries()) {
  writeFileSync(join(outDir, slide[0]), slideSvg(slide, i + 1), "utf8");
}

const index = `<!doctype html>
<html lang="zh-CN">
<meta charset="utf-8">
<title>数据中心全专业培训 SVG 图片集</title>
<style>
body{margin:0;background:#f8fafc;color:#0f172a;font-family:"Noto Sans SC","Microsoft YaHei",Arial,sans-serif}
header{padding:32px 40px;background:#fff;border-bottom:1px solid #e2e8f0;position:sticky;top:0;z-index:2}
h1{margin:0 0 8px;font-size:28px}p{margin:0;color:#475569}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:24px;padding:32px}
.card{background:#fff;border:1px solid #dbe3ef;border-radius:10px;padding:14px;box-shadow:0 1px 2px #0000000d}
img{width:100%;aspect-ratio:16/9;display:block;border:1px solid #e2e8f0;border-radius:6px;background:white}
a{color:#1d4ed8;text-decoration:none;font-weight:700}
.name{margin-top:10px;font-size:14px}
</style>
<header><h1>数据中心全专业培训 SVG 图片集</h1><p>50 张 16:9 中英双语矢量课件图，可无损放大。点击文件名可打开单张 SVG。</p></header>
<main class="grid">
${slides.map(([file, zh, en], i) => `<section class="card"><img src="./${file}" alt="${esc(zh)} ${esc(en)}"><div class="name">${String(i + 1).padStart(2, "0")} <a href="./${file}">${esc(zh)} / ${esc(en)}</a></div></section>`).join("\n")}
</main>
</html>`;
writeFileSync(join(outDir, "index.html"), index, "utf8");

const manifest = slides.map(([file, zh, en, group, type, points, notes], i) => ({
  number: i + 1,
  file,
  title: `${zh} ${en}`,
  group,
  diagramType: type,
  keyPoints: points,
  trainingNotes: notes,
}));
writeFileSync(join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");

console.log(`Generated ${slides.length} SVG files in ${outDir}`);

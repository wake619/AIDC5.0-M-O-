"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildHologramSceneModel, type HologramDeviceNode, type HologramMode, type HologramRack } from "@/lib/hologram-scene";
import { buildTwinFocusContext } from "@/lib/twin-focus-policy";
import type { DashboardOverview } from "@/lib/types";
import type { CatmullRomCurve3, Material, Mesh } from "three";

interface HolographicSimulationProps {
  overview: DashboardOverview;
  onFocusAlarms?: (device: HologramDeviceNode) => void;
  onFocusWorkOrders?: (device: HologramDeviceNode) => void;
}

const modeLabels: Array<{ mode: HologramMode; label: string; zh: string }> = [
  { mode: "overview", label: "Overview", zh: "总览" },
  { mode: "thermal", label: "Thermal", zh: "热力" },
  { mode: "power", label: "Power", zh: "供电" }
];

const riskFilters = [
  { value: "all", label: "全部", en: "All" },
  { value: "critical", label: "严重", en: "Critical" },
  { value: "warning", label: "关注", en: "Warning" },
  { value: "normal", label: "正常", en: "Normal" }
] as const;

type RiskFilter = typeof riskFilters[number]["value"];

const floorViews = [
  { id: "3F", label: "3F", zh: "屋面冷源", status: "standby", zones: ["冷却塔", "冷机群", "补水系统"] },
  { id: "2F", label: "2F", zh: "配电与控制", status: "normal", zones: ["UPS母线", "配电室", "ECC控制"] },
  { id: "1F", label: "1F", zh: "智算机房", status: "active", zones: ["GPU机柜", "液冷环路", "网络脊叶"] },
  { id: "B1", label: "B1", zh: "管廊与蓄冷", status: "normal", zones: ["蓄冷罐", "供回水管", "消防泵房"] }
];

function colorForRisk(risk: string) {
  if (risk === "critical") return 0xff4d5e;
  if (risk === "warning") return 0xffc857;
  return 0x66d9ff;
}

function linkColor(kind: string, mode: HologramMode, status: string) {
  if (status === "critical") return 0xff4d5e;
  if (mode === "thermal" && kind === "cooling") return 0x22e6a8;
  if (mode === "power" && kind === "power") return 0xfff1a8;
  if (kind === "fabric") return 0x8be9ff;
  if (kind === "telemetry") return 0xffffff;
  return 0x66d9ff;
}

function riskLabel(risk: string) {
  if (risk === "critical") return "严重 / Critical";
  if (risk === "warning") return "关注 / Warning";
  return "正常 / Normal";
}

export function HolographicSimulation({ overview, onFocusAlarms, onFocusWorkOrders }: HolographicSimulationProps) {
  const [mode, setMode] = useState<HologramMode>("overview");
  const [floor, setFloor] = useState("1F");
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("all");
  const [selectedRack, setSelectedRack] = useState<HologramRack | null>(null);
  const [selectedDevice, setSelectedDevice] = useState<HologramDeviceNode | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const canvasHost = useRef<HTMLDivElement | null>(null);
  const model = useMemo(() => buildHologramSceneModel(overview), [overview]);
  const activeFloor = floorViews.find((item) => item.id === floor) ?? floorViews[2];
  const visibleDevices = useMemo(
    () => model.deviceNodes.filter((device) => riskFilter === "all" || device.status === riskFilter),
    [model.deviceNodes, riskFilter]
  );
  const riskQueue = useMemo(
    () =>
      [...model.racks]
        .filter((rack) => riskFilter === "all" ? rack.risk !== "normal" : rack.risk === riskFilter)
        .sort((rackA, rackB) => riskSortValue(rackB.risk) - riskSortValue(rackA.risk) || rackB.alarmCount - rackA.alarmCount)
        .slice(0, 4),
    [model.racks, riskFilter]
  );

  useEffect(() => {
    if (!canvasHost.current || webglFailed) return;
    let disposed = false;
    let cleanup = () => {};

    void import("three")
      .then((THREE) => {
        if (!canvasHost.current || disposed) return;

        const host = canvasHost.current;
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x030405);

        const camera = new THREE.PerspectiveCamera(48, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 100);
        camera.position.set(5.4, 4.2, 6.3);
        camera.lookAt(0, 0.4, 0);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(host.clientWidth, host.clientHeight);
        host.replaceChildren(renderer.domElement);

        const ambient = new THREE.AmbientLight(0x9fdcff, 0.65);
        scene.add(ambient);
        const directional = new THREE.DirectionalLight(0xffffff, 0.75);
        directional.position.set(4, 6, 3);
        scene.add(directional);

        const grid = new THREE.GridHelper(9, 18, 0x66d9ff, 0x162431);
        const gridMaterial = grid.material as Material;
        gridMaterial.transparent = true;
        gridMaterial.opacity = 0.38;
        scene.add(grid);

        const platform = new THREE.Mesh(
          new THREE.BoxGeometry(8.8, 0.04, 5.8),
          new THREE.MeshBasicMaterial({ color: 0x071019, transparent: true, opacity: 0.38 })
        );
        platform.position.y = -0.04;
        scene.add(platform);

        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const rackMeshes: Array<Mesh & { userData: { rack: HologramRack } }> = [];
        const deviceMeshes: Array<Mesh & { userData: { device: HologramDeviceNode } }> = [];

        model.racks.forEach((rack) => {
          const material = new THREE.MeshStandardMaterial({
            color: colorForRisk(rack.risk),
            emissive: colorForRisk(rack.risk),
            emissiveIntensity: rack.risk === "critical" ? 0.42 : 0.2,
            roughness: 0.35,
            metalness: 0.55,
            transparent: true,
            opacity: 0.82
          });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.72, rack.height, 0.72), material) as unknown as Mesh & {
            userData: { rack: HologramRack };
          };
          mesh.position.set(rack.x, rack.height / 2, rack.z);
          mesh.userData = { rack };
          rackMeshes.push(mesh);
          scene.add(mesh);

          const wire = new THREE.LineSegments(
            new THREE.EdgesGeometry(mesh.geometry),
            new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32 })
          );
          mesh.add(wire);
        });

        model.links.forEach((link) => {
          const points = [
            new THREE.Vector3(...link.from),
            new THREE.Vector3((link.from[0] + link.to[0]) / 2, Math.max(link.from[1], link.to[1]) + 0.38, (link.from[2] + link.to[2]) / 2),
            new THREE.Vector3(...link.to)
          ];
          const curve = new THREE.CatmullRomCurve3(points);
          const geometry = new THREE.TubeGeometry(curve, 40, link.kind === "fabric" ? 0.018 : 0.026, 8, false);
          const material = new THREE.MeshBasicMaterial({
            color: linkColor(link.kind, mode, link.status),
            transparent: true,
            opacity: mode === "overview" || link.kind === mode || (mode === "thermal" && link.kind === "cooling") ? 0.82 : 0.28
          });
          scene.add(new THREE.Mesh(geometry, material));

          const pulse = new THREE.Mesh(
            new THREE.SphereGeometry(0.07, 12, 12),
            new THREE.MeshBasicMaterial({ color: linkColor(link.kind, mode, link.status), transparent: true, opacity: 0.95 })
          );
          pulse.userData = { curve, offset: Math.random() };
          scene.add(pulse);
        });

        model.deviceNodes.forEach((device) => {
          const node = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.22, 0.18, 6),
            new THREE.MeshStandardMaterial({
              color: linkColor(device.layer === "fabric" ? "fabric" : device.layer === "control" ? "telemetry" : device.layer, mode, device.status),
              emissive: colorForRisk(device.status),
              emissiveIntensity: device.status === "critical" ? 0.48 : 0.18,
              roughness: 0.28,
              metalness: 0.62,
              transparent: true,
              opacity: 0.9
            })
          ) as unknown as Mesh & { userData: { device: HologramDeviceNode } };
          node.position.set(device.x, 0.25, device.z);
          node.userData = { device };
          deviceMeshes.push(node);
          scene.add(node);

          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.3, 0.012, 8, 32),
            new THREE.MeshBasicMaterial({ color: colorForRisk(device.status), transparent: true, opacity: device.status === "normal" ? 0.32 : 0.78 })
          );
          ring.rotation.x = Math.PI / 2;
          node.add(ring);
        });

        model.hotspots.forEach((hotspot) => {
          const beacon = new THREE.Mesh(
            new THREE.SphereGeometry(0.13, 18, 18),
            new THREE.MeshBasicMaterial({ color: colorForRisk("critical"), transparent: true, opacity: 0.82 })
          );
          beacon.position.set(hotspot.x, 1.8, hotspot.z);
          scene.add(beacon);
        });

        const resize = () => {
          if (!host.clientWidth || !host.clientHeight) return;
          camera.aspect = host.clientWidth / host.clientHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(host.clientWidth, host.clientHeight);
        };

        const onPointerMove = (event: PointerEvent) => {
          const rect = renderer.domElement.getBoundingClientRect();
          pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
          pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointer, camera);
          const hit = raycaster.intersectObjects(rackMeshes, false)[0];
          const deviceHit = raycaster.intersectObjects(deviceMeshes, false)[0];
          setSelectedRack(hit ? hit.object.userData.rack : null);
          setSelectedDevice(deviceHit ? deviceHit.object.userData.device : null);
        };

        renderer.domElement.addEventListener("pointermove", onPointerMove);
        window.addEventListener("resize", resize);

        const startedAt = performance.now();
        let animationFrame = 0;
        const animate = (timestamp: number) => {
          if (disposed) return;
          const elapsed = (timestamp - startedAt) / 1000;
          scene.rotation.y = Math.sin(elapsed * 0.18) * 0.08;
          rackMeshes.forEach((mesh, index) => {
            mesh.position.y = mesh.userData.rack.height / 2 + Math.sin(elapsed * 1.8 + index) * 0.025;
          });
          deviceMeshes.forEach((mesh, index) => {
            mesh.rotation.y = elapsed * 0.55 + index * 0.4;
            mesh.position.y = 0.25 + Math.sin(elapsed * 2.1 + index) * 0.02;
          });
          scene.traverse((object) => {
            const curve = object.userData?.curve as CatmullRomCurve3 | undefined;
            if (curve) {
              const offset = Number(object.userData.offset ?? 0);
              object.position.copy(curve.getPoint((elapsed * 0.16 + offset) % 1));
            }
          });
          renderer.render(scene, camera);
          animationFrame = requestAnimationFrame(animate);
        };
        animationFrame = requestAnimationFrame(animate);

        cleanup = () => {
          disposed = true;
          cancelAnimationFrame(animationFrame);
          renderer.domElement.removeEventListener("pointermove", onPointerMove);
          window.removeEventListener("resize", resize);
          renderer.dispose();
          scene.traverse((object) => {
            if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
              object.geometry?.dispose();
              const material = object.material;
              if (Array.isArray(material)) material.forEach((item) => item.dispose());
              else material?.dispose();
            }
          });
          host.replaceChildren();
        };
      })
      .catch(() => setWebglFailed(true));

    return () => cleanup();
  }, [mode, model, webglFailed]);

  const activeRack = selectedRack ?? riskQueue[0] ?? model.racks.find((rack) => rack.risk === "critical") ?? model.racks[0] ?? null;
  const activeDevice = selectedDevice ?? visibleDevices.find((device) => device.status === "critical") ?? visibleDevices.find((device) => device.status === "warning") ?? visibleDevices[0] ?? model.deviceNodes[0] ?? null;
  const activeDeviceFocus = activeDevice ? buildTwinFocusContext(activeDevice, overview.alarms, overview.workOrders) : null;
  const linkedActiveAlarms = activeDeviceFocus
    ? overview.alarms.filter((alarm) => activeDeviceFocus.matchedAlarmIds.includes(alarm.id) && alarm.status === "active")
    : [];
  const linkedOpenWorkOrders = activeDeviceFocus
    ? overview.workOrders.filter((order) => activeDeviceFocus.matchedWorkOrderIds.includes(order.id) && order.status !== "closed")
    : [];

  return (
    <div className="card hologram-panel span-12 section-anchor" id="digital-twin">
      <div className="hologram-header">
        <div>
          <div className="section-eyebrow">03 GB200-INSPIRED DIGITAL TWIN / 3D全息仿真</div>
          <div className="section-title">Holographic Data Center Simulation <span>GB200 数据中心全数字仿真模拟</span></div>
          <div className="section-subtitle">Rack-scale compute, liquid cooling, power bus, NVLink-style fabric and mission telemetry in one 3D board.</div>
          <div className="section-subtitle-zh">以公开 GB200/NVL72 机柜级液冷与高速互联理念为参考，展示算力、液冷、供电、网络与运维遥测闭环。</div>
        </div>
        <div className="hologram-mode-switch" aria-label="3D hologram modes">
          {modeLabels.map((item) => (
            <button
              key={item.mode}
              className={mode === item.mode ? "active" : ""}
              onClick={() => setMode(item.mode)}
              type="button"
            >
              {item.label}<span>{item.zh}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="hologram-grid">
        <div className="hologram-stage">
          <div className="hologram-risk-filter" aria-label="Risk filter">
            {riskFilters.map((item) => (
              <button
                key={item.value}
                type="button"
                className={riskFilter === item.value ? "active" : ""}
                onClick={() => setRiskFilter(item.value)}
              >
                {item.en}<span>{item.label}</span>
              </button>
            ))}
          </div>
          <div className="floor-switcher" aria-label="Floor selector">
            {floorViews.map((item) => (
              <button
                key={item.id}
                type="button"
                className={floor === item.id ? "active" : ""}
                onClick={() => setFloor(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="environment-overlay">
            <div>
              <span>楼层视图 / Floor</span>
              <b>{activeFloor.label} · {activeFloor.zh}</b>
            </div>
            <div>
              <span>温度</span>
              <b>{mode === "thermal" ? "31.8" : "22.5"} ℃</b>
            </div>
            <div>
              <span>湿度</span>
              <b>45.6 %RH</b>
            </div>
            <div>
              <span>消防</span>
              <b className={model.summary.activeAlarms > 0 ? "warn" : "ok"}>{model.summary.activeAlarms > 0 ? "关注" : "正常"}</b>
            </div>
            <div>
              <span>视图状态</span>
              <b className={activeFloor.status === "active" ? "ok" : undefined}>{activeFloor.status}</b>
            </div>
            <div>
              <span>门禁</span>
              <b className="ok">闭锁</b>
            </div>
          </div>
          <div className="hologram-selection-overlay">
            <span>选中对象 / Selection</span>
            <b>{activeDevice?.zh ?? activeRack?.label ?? "未选择"}</b>
            <em>{activeDevice ? `${riskLabel(activeDevice.status)} · ${activeDevice.domains.join(" / ")}` : activeRack ? `${riskLabel(activeRack.risk)} · ${activeRack.alarmCount} alarms` : "移动鼠标或点击右侧列表选择对象"}</em>
          </div>
          {webglFailed ? (
            <div className="hologram-fallback">
              <b>WebGL unavailable / WebGL不可用</b>
              <span>Fallback shows the same risk model without rendering the 3D scene.</span>
            </div>
          ) : (
            <div ref={canvasHost} className="hologram-canvas" />
          )}
          <div className="floor-plan-rail" aria-label="Active floor zones">
            {activeFloor.zones.map((zone) => (
              <span key={zone}>{zone}</span>
            ))}
          </div>
          <div className="hologram-scanline" />
        </div>

        <aside className="hologram-readout">
          <div className="twin-command-summary">
            <div>
              <span>联动告警</span>
              <b>{linkedActiveAlarms.length}</b>
            </div>
            <div>
              <span>关联工单</span>
              <b>{linkedOpenWorkOrders.length}</b>
            </div>
            <div>
              <span>风险队列</span>
              <b>{riskQueue.length}</b>
            </div>
          </div>
          <div className="readout-block">
            <span>Site Capacity / 园区容量</span>
            <b>{model.summary.capacityMw}MW</b>
          </div>
          <div className="readout-block">
            <span>IT Load / IT负载</span>
            <b>{model.summary.itLoadMw}MW</b>
          </div>
          <div className="readout-block">
            <span>Active Alarms / 活动告警</span>
            <b>{model.summary.activeAlarms}</b>
          </div>
          <div className="readout-block">
            <span>P0 Risks / P0风险</span>
            <b>{model.summary.p0Risks}</b>
          </div>

          {activeRack && (
            <div className="rack-inspector">
              <div className="eyebrow-label">Selected Rack / 当前机柜</div>
              <h3>{activeRack.label}</h3>
              <p>{activeRack.module} · {activeRack.liquidCooling ? "Liquid Cooled / 液冷" : "Control Node / 控制节点"}</p>
              <dl>
                <div><dt>Load</dt><dd>{activeRack.loadKw}/{activeRack.designKw}kW</dd></div>
                <div><dt>Risk</dt><dd>{activeRack.risk}</dd></div>
                <div><dt>Alarms</dt><dd>{activeRack.alarmCount}</dd></div>
              </dl>
            </div>
          )}

          {activeDevice && (
            <div className="device-inspector">
              <div className="eyebrow-label">Linked Device / 联动设备</div>
              <h3>{activeDevice.label}</h3>
              <p>{activeDevice.zh} · {activeDevice.role}</p>
              <div className={`device-risk-badge ${activeDevice.status}`}>{activeDevice.status}</div>
              <div className="twin-domain-strip">
                {activeDevice.domains.map((domain) => (
                  <span key={domain}>{domain}</span>
                ))}
              </div>
              <div className="muted mt-2 text-xs">{activeDevice.evidence}</div>
              <div className="twin-linkage-summary">
                <span>活动告警 {linkedActiveAlarms.length}</span>
                <span>打开工单 {linkedOpenWorkOrders.length}</span>
                <span>主域 {activeDeviceFocus?.primaryDomain || "--"}</span>
              </div>
              <div className="twin-action-strip">
                <button type="button" onClick={() => onFocusAlarms?.(activeDevice)}>
                  定位告警 / Alarms
                </button>
                <button type="button" onClick={() => onFocusWorkOrders?.(activeDevice)}>
                  定位工单 / Tickets
                </button>
              </div>
            </div>
          )}

          <div className="twin-risk-queue">
            <div className="eyebrow-label">Risk Queue / 风险队列</div>
            {riskQueue.length > 0 ? (
              riskQueue.map((rack) => (
                <button key={rack.id} type="button" className={selectedRack?.id === rack.id ? "active" : ""} onClick={() => setSelectedRack(rack)}>
                  <span className={`device-dot ${rack.risk}`} />
                  <b>{rack.label}</b>
                  <em>{riskLabel(rack.risk)} · {rack.loadKw}/{rack.designKw}kW · {rack.alarmCount} alarms</em>
                </button>
              ))
            ) : (
              <div className="twin-empty-state">当前筛选下无风险机柜 / No risky rack in this filter.</div>
            )}
          </div>

          <div className="device-layer-list">
            {visibleDevices.map((device) => (
              <button
                key={device.id}
                type="button"
                className={activeDevice?.id === device.id ? "active" : ""}
                onClick={() => setSelectedDevice(device)}
              >
                <span className={`device-dot ${device.status}`} />
                <b>{device.label}</b>
                <em>{device.zh} · {device.linkedAlarmIds.length} alarms</em>
              </button>
            ))}
            {visibleDevices.length === 0 && (
              <div className="twin-empty-state">当前筛选下无设备节点 / No device node in this filter.</div>
            )}
          </div>

          <div className="hologram-legend">
            {model.labels.map((item) => (
              <div key={item.id}>
                <span />
                {item.label} / {item.zh}
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

function riskSortValue(risk: string) {
  if (risk === "critical") return 3;
  if (risk === "warning") return 2;
  return 1;
}

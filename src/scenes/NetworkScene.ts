import Phaser from "phaser";
import { Device, DeviceMetrics, Link, NetworkGame, PacketRoute } from "../simulation/networkGame";
import { NetworkHud } from "../ui/networkHud";

const DEVICE_COLORS: Record<Device["kind"], number> = {
  workstation: 0x8bd7ff,
  switch: 0x79e6a2,
  router: 0xffcf5a,
  server: 0xf48fb1,
  firewall: 0xff7b6e,
  internet: 0xdcefed,
  site: 0xffffff,
};

export class NetworkScene extends Phaser.Scene {
  private nodes = new Map<string, Phaser.GameObjects.Container>();
  private links: Phaser.GameObjects.Graphics | null = null;
  private packetAccumulators = new Map<string, number>();
  private popupRefreshTimer = 0;
  private dragStart?: { id: string; x: number; y: number };
  private suppressNextClick = false;
  private selectedNodeId?: string;
  private metricsPopup?: Phaser.GameObjects.Container;

  constructor(
    private readonly network: NetworkGame,
    private readonly hud: NetworkHud,
  ) {
    super("network");
  }

  create(): void {
    this.cameras.main.setRoundPixels(true);
    this.links = this.add.graphics();

    this.network.addEventListener("change", () => {
      this.syncTopology();
      this.hud.render();
    });
    this.network.addEventListener("stats", () => {
      this.updateUpgradeAffordances();
    });

    this.scale.on("resize", () => this.syncTopology());
    this.syncTopology();
  }

  update(_time: number, delta: number): void {
    const deltaSeconds = delta / 1000;
    this.network.tick(deltaSeconds);
    this.animateTraffic(deltaSeconds);

    if (this.selectedNodeId) {
      this.popupRefreshTimer += deltaSeconds;
      if (this.popupRefreshTimer > 0.5) {
        this.popupRefreshTimer = 0;
        this.refreshMetricsPopup();
      }
    }
  }

  private syncTopology(): void {
    const snapshot = this.network.snapshot();
    const activeIds = new Set(snapshot.devices.map((device) => device.id));

    for (const [id, node] of this.nodes) {
      if (!activeIds.has(id)) {
        node.destroy();
        this.nodes.delete(id);
      }
    }

    snapshot.devices.forEach((device) => {
      const position = this.toScreen(device.x, device.y);
      let node = this.nodes.get(device.id);

      if (!node) {
        node = this.createNode(device);
        this.nodes.set(device.id, node);
      }

      const levelLabel = node.getData("levelLabel") as Phaser.GameObjects.Text | undefined;
      const ring = node.getData("ring") as Phaser.GameObjects.Arc | undefined;
      levelLabel?.setText(device.kind === "internet" ? "WAN" : `L${device.level}`);
      if (ring) {
        const overloaded = device.routingCapacity > 0 && device.routingLoad > device.routingCapacity;
        ring.setStrokeStyle(overloaded ? 3 : 1, overloaded ? 0xff7b6e : DEVICE_COLORS[device.kind], overloaded ? 0.95 : 0.35);
      }
      node.setPosition(position.x, position.y);
      node.setScale(1 + device.level * 0.035);
      node.setAlpha(device.online ? 1 : 0.45);
    });

    this.updateUpgradeAffordances(snapshot);
    this.drawLinks(snapshot.links, snapshot.devices);
  }

  private createNode(device: Device): Phaser.GameObjects.Container {
    const radius = this.radiusFor(device.kind);
    const ring = this.add.circle(0, 0, radius + 7, DEVICE_COLORS[device.kind], 0.12);
    ring.setStrokeStyle(1, DEVICE_COLORS[device.kind], 0.35);

    const body = this.add.circle(0, 0, radius, DEVICE_COLORS[device.kind], 0.9);
    body.setStrokeStyle(2, 0x071113, 0.85);

    const label = this.add.text(0, radius + 14, device.name, {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "12px",
      color: "#dcefed",
      align: "center",
    });
    label.setOrigin(0.5, 0);
    label.setResolution(2);

    const level = this.add.text(0, -radius - 18, device.kind === "internet" ? "WAN" : `L${device.level}`, {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "11px",
      color: "#9fb8b4",
      align: "center",
    });
    level.setOrigin(0.5);
    level.setResolution(2);

    const upgradeHalo = this.add.circle(17, -radius - 18, 6, 0xeaffaf, 0.16);
    const upgradeChevron = this.add.triangle(17, -radius - 20, 0, 7, 5, 0, 10, 7, 0xeaffaf, 0.95);
    upgradeChevron.setOrigin(0.5);
    const upgradeIcon = this.add.container(0, 0, [upgradeHalo, upgradeChevron]);
    upgradeIcon.setVisible(false);

    const node = this.add.container(0, 0, [ring, body, label, level, upgradeIcon]);
    node.setData("levelLabel", level);
    node.setData("upgradeIcon", upgradeIcon);
    node.setData("ring", ring);
    node.setData("kind", device.kind);
    node.setSize((radius + 12) * 2, (radius + 28) * 2);
    node.setInteractive({ useHandCursor: true });
    if (device.movable) this.input.setDraggable(node);
    node.on("pointerdown", () => {
      this.dragStart = { id: device.id, x: node.x, y: node.y };
    });
    node.on("pointerup", () => this.handleNodeClick(device.id, node));
    node.on("drag", (_pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      node.setPosition(dragX, dragY);
      this.network.moveDevice(device.id, ...this.toWorld(dragX, dragY));
      const snapshot = this.network.snapshot();
      this.drawLinks(snapshot.links, snapshot.devices);
      this.highlightDropTarget(device.id, node.x, node.y);
    });
    node.on("dragend", () => {
      const moved = this.dragStart ? Phaser.Math.Distance.Between(this.dragStart.x, this.dragStart.y, node.x, node.y) > 5 : false;
      const dropTarget = this.findDropTarget(device.id, node.x, node.y);
      if (dropTarget) {
        this.network.attachDevice(device.id, dropTarget);
      }
      this.dragStart = undefined;
      this.suppressNextClick = moved;
      this.clearDropHighlights();
      this.destroyMetricsPopup();
      this.syncTopology();
    });
    node.on("pointerover", () => this.tweens.add({ targets: node, scale: node.scale * 1.08, duration: 110 }));
    node.on("pointerout", () => this.tweens.add({ targets: node, scale: 1 + device.level * 0.035, duration: 110 }));
    return node;
  }

  private handleNodeClick(id: string, node: Phaser.GameObjects.Container): void {
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      return;
    }

    if (this.dragStart && (Math.abs(this.dragStart.x - node.x) > 5 || Math.abs(this.dragStart.y - node.y) > 5)) {
      this.dragStart = undefined;
      return;
    }

    this.dragStart = undefined;
    const earned = this.network.clickDevice(id);
    this.showMetricsPopup(id, node);
    if (earned <= 0) return;

    const burst = this.add.text(node.x, node.y - 34, `+${earned}`, {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "18px",
      fontStyle: "700",
      color: "#eaffaf",
    });
    burst.setOrigin(0.5);
    burst.setResolution(2);

    this.tweens.add({
      targets: burst,
      y: burst.y - 42,
      alpha: 0,
      duration: 620,
      ease: "Cubic.easeOut",
      onComplete: () => burst.destroy(),
    });

    this.tweens.add({
      targets: node,
      scale: node.scale * 1.16,
      yoyo: true,
      duration: 90,
    });
  }

  private showMetricsPopup(id: string, node: Phaser.GameObjects.Container): void {
    this.popupRefreshTimer = 0;
    this.destroyMetricsPopup();
    this.selectedNodeId = id;

    const metrics = this.network.deviceMetrics(id);
    if (!metrics) return;

    this.metricsPopup = this.createMetricsPopup(metrics, node.x, node.y);
    this.metricsPopup.setDepth(50);
  }

  private refreshMetricsPopup(): void {
    if (!this.selectedNodeId) return;

    const node = this.nodes.get(this.selectedNodeId);
    if (!node) {
      this.destroyMetricsPopup();
      return;
    }

    const metrics = this.network.deviceMetrics(this.selectedNodeId);
    if (!metrics) return;

    this.destroyMetricsPopup(false);
    this.metricsPopup = this.createMetricsPopup(metrics, node.x, node.y);
    this.metricsPopup.setDepth(50);
  }

  private createMetricsPopup(metrics: DeviceMetrics, nodeX: number, nodeY: number): Phaser.GameObjects.Container {
    const width = 238;
    const lines = [
      metrics.name,
      `${this.title(metrics.kind)} - level ${metrics.level}`,
      metrics.demandTraffic > 0 ? `Consumes: ${this.formatNumber(metrics.demandTraffic)}/s` : "",
      metrics.demandMaxTraffic > 0 ? `Range: ${this.formatNumber(metrics.demandMinTraffic)}-${this.formatNumber(metrics.demandMaxTraffic)}/s` : "",
      metrics.producedTraffic > 0 ? `Produces: ${this.formatNumber(metrics.producedTraffic)}/s` : "",
      metrics.routingCapacity > 0 || metrics.routedTraffic > 0 ? `Routing: ${this.formatNumber(metrics.routedTraffic)}/${this.formatNumber(metrics.routingCapacity)}/s` : "",
      `Click value: ${this.formatNumber(metrics.clickValue)}`,
      metrics.routingOverloaded ? "Device overloaded" : "",
      `Links: ${metrics.connectedLinks}${metrics.overloadedLinks > 0 ? ` (${metrics.overloadedLinks} link overloaded)` : ""}`,
      metrics.maxLinks > 0 ? `Ports: ${metrics.connectedLinks}/${metrics.maxLinks}` : "",
      metrics.parentName ? `Parent: ${metrics.parentName}` : "",
      metrics.connectedNames.length > 0 ? `Connected: ${metrics.connectedNames.slice(0, 3).join(", ")}` : "",
    ].filter(Boolean);
    const bodyText = lines.slice(1).join("\n");
    const bodyHeight = Math.max(18, (lines.length - 1) * 18);
    const buttonY = 42 + bodyHeight;
    const height = buttonY + 42;
    const position = this.popupPosition(nodeX, nodeY, width, height);
    const background = this.add.rectangle(0, 0, width, height, 0x091819, 0.94);
    background.setOrigin(0, 0);
    background.setStrokeStyle(1, metrics.overloadedLinks > 0 || metrics.routingOverloaded ? 0xff7b6e : 0x5bd1c8, 0.58);

    const title = this.add.text(12, 10, lines[0], {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "14px",
      fontStyle: "700",
      color: "#f4fffb",
    });
    title.setResolution(2);

    const body = this.add.text(12, 31, bodyText, {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "12px",
      color: "#b9cfcb",
      lineSpacing: 4,
      wordWrap: { width: width - 24 },
    });
    body.setResolution(2);

    const buttonColor = metrics.canUpgrade ? 0x18352d : 0x162426;
    const buttonStroke = metrics.canUpgrade ? 0x79e6a2 : 0x3f5a57;
    const upgradeButton = this.add.rectangle(12, buttonY, width - 24, 28, buttonColor, metrics.canUpgrade ? 0.96 : 0.74);
    upgradeButton.setOrigin(0, 0);
    upgradeButton.setStrokeStyle(1, buttonStroke, metrics.canUpgrade ? 0.85 : 0.45);
    upgradeButton.setInteractive({ useHandCursor: metrics.canUpgrade });
    upgradeButton.on("pointerdown", () => {
      if (!metrics.canUpgrade) return;
      if (this.network.upgrade(metrics.id)) {
        this.syncTopology();
        this.refreshMetricsPopup();
      }
    });

    const upgradeText = this.add.text(22, buttonY + 7, metrics.canUpgrade ? `Upgrade ${this.formatNumber(metrics.upgradeCost)}` : `Need ${this.formatNumber(metrics.upgradeCost)}`, {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "12px",
      fontStyle: "700",
      color: metrics.canUpgrade ? "#eaffaf" : "#7f918e",
    });
    upgradeText.setResolution(2);

    const close = this.add.text(width - 18, 8, "x", {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "12px",
      fontStyle: "700",
      color: "#9fb8b4",
    });
    close.setInteractive({ useHandCursor: true });
    close.on("pointerdown", () => this.destroyMetricsPopup());

    return this.add.container(position.x, position.y, [background, title, body, upgradeButton, upgradeText, close]);
  }

  private updateUpgradeAffordances(snapshot = this.network.snapshot()): void {
    snapshot.devices.forEach((device) => {
      const node = this.nodes.get(device.id);
      const upgradeIcon = node?.getData("upgradeIcon") as Phaser.GameObjects.Container | undefined;
      if (!upgradeIcon) return;

      const canUpgrade = snapshot.packets >= this.network.upgradeCost(device);
      upgradeIcon.setVisible(canUpgrade);
      upgradeIcon.setAlpha(device.online ? 1 : 0.35);
    });
  }

  private popupPosition(nodeX: number, nodeY: number, width: number, height: number): { x: number; y: number } {
    const playWidth = this.scale.width >= 920 ? this.scale.width - 360 : this.scale.width;
    const x = Phaser.Math.Clamp(nodeX + 28, 12, playWidth - width - 12);
    const y = Phaser.Math.Clamp(nodeY - height - 28, 12, this.scale.height - height - 12);
    return { x, y };
  }

  private destroyMetricsPopup(clearSelection = true): void {
    this.metricsPopup?.destroy();
    this.metricsPopup = undefined;
    if (clearSelection) this.selectedNodeId = undefined;
  }

  private findDropTarget(sourceId: string, x: number, y: number): string | undefined {
    let nearest: { id: string; distance: number } | undefined;

    for (const [id, node] of this.nodes) {
      if (id === sourceId) continue;
      if (!this.network.canAttachTo(sourceId, id)) continue;

      const distance = Phaser.Math.Distance.Between(x, y, node.x, node.y);
      if (distance > 58) continue;
      if (!nearest || distance < nearest.distance) nearest = { id, distance };
    }

    return nearest?.id;
  }

  private highlightDropTarget(sourceId: string, x: number, y: number): void {
    const targetId = this.findDropTarget(sourceId, x, y);
    const devices = this.network.snapshot().devices;

    for (const [id, node] of this.nodes) {
      const ring = node.getData("ring") as Phaser.GameObjects.Arc | undefined;
      if (!ring) continue;

      if (id === targetId) {
        ring.setStrokeStyle(3, 0xeaffaf, 0.95);
      } else {
        const device = devices.find((item) => item.id === id);
        const overloaded = Boolean(device && device.routingCapacity > 0 && device.routingLoad > device.routingCapacity);
        ring.setStrokeStyle(overloaded ? 3 : 1, overloaded ? 0xff7b6e : DEVICE_COLORS[node.getData("kind") as Device["kind"]], overloaded ? 0.95 : 0.35);
      }
    }
  }

  private clearDropHighlights(): void {
    const devices = this.network.snapshot().devices;

    for (const [id, node] of this.nodes) {
      const ring = node.getData("ring") as Phaser.GameObjects.Arc | undefined;
      if (!ring) continue;
      const device = devices.find((item) => item.id === id);
      const overloaded = Boolean(device && device.routingCapacity > 0 && device.routingLoad > device.routingCapacity);
      ring.setStrokeStyle(overloaded ? 3 : 1, overloaded ? 0xff7b6e : DEVICE_COLORS[node.getData("kind") as Device["kind"]], overloaded ? 0.95 : 0.35);
    }
  }

  private drawLinks(links: Link[], devices: Device[]): void {
    if (!this.links) return;
    this.links.clear();

    links.forEach((link) => {
      const source = devices.find((device) => device.id === link.fromId);
      const target = devices.find((device) => device.id === link.toId);
      if (!source || !target) return;

      const start = this.toScreen(source.x, source.y);
      const end = this.toScreen(target.x, target.y);
      const utilization = link.load / Math.max(0.1, link.capacity);
      const color = utilization > 1 ? 0xff7b6e : utilization > 0.78 ? 0xffcf5a : 0x5bd1c8;
      const alpha = utilization > 1 ? 0.78 : 0.34 + Math.min(0.3, utilization * 0.3);
      const width = Math.min(7, 1.8 + link.level * 0.55 + Math.min(2, utilization));

      this.links!.lineStyle(width, color, alpha);
      this.links!.lineBetween(start.x, start.y, end.x, end.y);

      if (utilization > 1) {
        const midX = (start.x + end.x) / 2;
        const midY = (start.y + end.y) / 2;
        this.links!.fillStyle(0xff7b6e, 0.88);
        this.links!.fillCircle(midX, midY, 4 + Math.sin(Date.now() / 120) * 1.5);
      }
    });
  }

  private animateTraffic(deltaSeconds: number): void {
    const snapshot = this.network.snapshot();
    if (snapshot.routes.length === 0 || snapshot.packetsPerSecond <= 0) return;

    const activeRouteKeys = new Set<string>();

    snapshot.routes.forEach((route) => {
      const key = this.routeKey(route);
      activeRouteKeys.add(key);

      const accumulated = (this.packetAccumulators.get(key) ?? 0) + route.value * deltaSeconds;
      const packetCount = Math.min(8, Math.floor(accumulated));
      this.packetAccumulators.set(key, accumulated - packetCount);

      for (let index = 0; index < packetCount; index += 1) {
        this.animateRoute(route, snapshot.devices);
      }
    });

    for (const key of this.packetAccumulators.keys()) {
      if (!activeRouteKeys.has(key)) this.packetAccumulators.delete(key);
    }
  }

  private animateRoute(route: PacketRoute, devices: Device[]): void {
    const points = route.deviceIds
      .map((id) => devices.find((device) => device.id === id))
      .filter((device): device is Device => Boolean(device))
      .map((device) => this.toScreen(device.x, device.y));

    if (points.length < 2) return;

    const packet = this.add.circle(points[0].x, points[0].y, 3.5, route.color, 0.95);
    packet.setDepth(20);
    this.travelSegment(packet, points, 0);
  }

  private routeKey(route: PacketRoute): string {
    return `${route.color}:${route.deviceIds.join(">")}`;
  }

  private travelSegment(packet: Phaser.GameObjects.Arc, points: Array<{ x: number; y: number }>, index: number): void {
    if (index >= points.length - 1) {
      packet.destroy();
      return;
    }

    const current = points[index];
    const next = points[index + 1];
    const distance = Phaser.Math.Distance.Between(current.x, current.y, next.x, next.y);

    this.tweens.add({
      targets: packet,
      x: next.x,
      y: next.y,
      alpha: index === points.length - 2 ? 0.25 : 0.95,
      duration: Phaser.Math.Clamp(distance * 2.2, 150, 520),
      ease: "Sine.easeInOut",
      onComplete: () => this.travelSegment(packet, points, index + 1),
    });
  }

  private radiusFor(kind: Device["kind"]): number {
    const radii: Record<Device["kind"], number> = {
      workstation: 14,
      switch: 17,
      router: 22,
      server: 20,
      firewall: 19,
      internet: 24,
      site: 18,
    };
    return radii[kind];
  }

  private toScreen(x: number, y: number): { x: number; y: number } {
    const width = this.scale.width;
    const height = this.scale.height;
    const playWidth = width >= 920 ? width - 360 : width;
    return {
      x: Phaser.Math.Clamp(x * playWidth, 48, playWidth - 48),
      y: Phaser.Math.Clamp(y * height, 86, height - 70),
    };
  }

  private toWorld(x: number, y: number): [number, number] {
    const width = this.scale.width;
    const height = this.scale.height;
    const playWidth = width >= 920 ? width - 360 : width;
    return [x / playWidth, y / height];
  }

  private formatNumber(value: number): string {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(value);
  }

  private title(kind: Device["kind"]): string {
    return kind[0].toUpperCase() + kind.slice(1);
  }
}

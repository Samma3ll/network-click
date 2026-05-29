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
    this.createDeviceTextures();

    this.network.addEventListener("change", () => {
      this.syncTopology();
      this.hud.render();
    });
    this.network.addEventListener("stats", () => {
      this.updateNodeAffordances();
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
      levelLabel?.setText(device.kind === "internet" ? "WAN" : `V${device.version}`);
      if (ring) {
        const overloaded = device.routingCapacity > 0 && device.routingLoad > device.routingCapacity;
        ring.setStrokeStyle(overloaded ? 3 : 1, overloaded ? 0xff7b6e : DEVICE_COLORS[device.kind], overloaded ? 0.95 : 0.35);
      }
      node.setPosition(position.x, position.y);
      node.setScale(1 + device.version * 0.035);
      node.setAlpha(device.online ? 1 : 0.45);
    });

    this.updateNodeAffordances(snapshot);
    this.drawLinks(snapshot.links, snapshot.devices);
  }

  private createNode(device: Device): Phaser.GameObjects.Container {
    const radius = this.radiusFor(device.kind);
    const ring = this.add.circle(0, 0, radius + 7, DEVICE_COLORS[device.kind], 0.12);
    ring.setStrokeStyle(1, DEVICE_COLORS[device.kind], 0.35);

    const body = this.add.image(0, 0, `node-${device.kind}`);
    body.setDisplaySize(radius * 2.25, radius * 2.25);
    body.setTint(DEVICE_COLORS[device.kind]);

    const label = this.add.text(0, radius + 14, device.name, {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "12px",
      color: "#dcefed",
      align: "center",
    });
    label.setOrigin(0.5, 0);
    label.setResolution(2);

    const level = this.add.text(0, -radius - 18, device.kind === "internet" ? "WAN" : `V${device.version}`, {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "11px",
      color: "#9fb8b4",
      align: "center",
    });
    level.setOrigin(0.5);
    level.setResolution(2);

    const actionHalo = this.add.circle(17, -radius - 18, 6, 0xeaffaf, 0.16);
    const actionDot = this.add.circle(17, -radius - 18, 3.5, 0xeaffaf, 0.95);
    const actionIcon = this.add.container(0, 0, [actionHalo, actionDot]);
    actionIcon.setVisible(false);

    const node = this.add.container(0, 0, [ring, body, label, level, actionIcon]);
    node.setData("levelLabel", level);
    node.setData("actionIcon", actionIcon);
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
    });
    node.on("dragend", () => {
      const moved = this.dragStart ? Phaser.Math.Distance.Between(this.dragStart.x, this.dragStart.y, node.x, node.y) > 5 : false;
      this.dragStart = undefined;
      this.suppressNextClick = moved;
      this.destroyMetricsPopup();
      this.syncTopology();
    });
    node.on("pointerover", () => this.tweens.add({ targets: node, scale: node.scale * 1.08, duration: 110 }));
    node.on("pointerout", () => this.tweens.add({ targets: node, scale: 1 + device.version * 0.035, duration: 110 }));
    return node;
  }

  private createDeviceTextures(): void {
    const draw = (key: string, paint: (graphics: Phaser.GameObjects.Graphics) => void) => {
      if (this.textures.exists(key)) return;
      const graphics = this.add.graphics();
      paint(graphics);
      graphics.generateTexture(key, 64, 64);
      graphics.destroy();
    };

    draw("node-workstation", (g) => {
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(13, 15, 38, 26, 4);
      g.fillRect(27, 41, 10, 7);
      g.fillRoundedRect(20, 48, 24, 5, 2);
      g.fillStyle(0x071113, 0.45);
      g.fillRoundedRect(17, 19, 30, 17, 2);
    });

    draw("node-switch", (g) => {
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(10, 22, 44, 20, 5);
      g.fillStyle(0x071113, 0.55);
      for (let index = 0; index < 6; index += 1) g.fillRoundedRect(15 + index * 6, 28, 4, 5, 1);
    });

    draw("node-router", (g) => {
      g.lineStyle(4, 0xffffff, 1);
      g.lineBetween(18, 22, 10, 10);
      g.lineBetween(46, 22, 54, 10);
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(13, 24, 38, 18, 7);
      g.fillCircle(24, 33, 2.4);
      g.fillCircle(32, 33, 2.4);
      g.fillCircle(40, 33, 2.4);
    });

    draw("node-server", (g) => {
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(19, 10, 26, 44, 4);
      g.fillStyle(0x071113, 0.45);
      g.fillRoundedRect(24, 17, 16, 5, 2);
      g.fillRoundedRect(24, 28, 16, 5, 2);
      g.fillRoundedRect(24, 39, 16, 5, 2);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(39, 49, 2.5);
    });

    draw("node-firewall", (g) => {
      g.fillStyle(0xffffff, 1);
      g.beginPath();
      g.moveTo(32, 8);
      g.lineTo(49, 16);
      g.lineTo(45, 42);
      g.lineTo(32, 56);
      g.lineTo(19, 42);
      g.lineTo(15, 16);
      g.closePath();
      g.fillPath();
      g.fillStyle(0x071113, 0.35);
      g.fillRect(24, 28, 16, 5);
      g.fillRect(30, 18, 5, 24);
    });

    draw("node-internet", (g) => {
      g.fillStyle(0xffffff, 1);
      g.fillCircle(24, 33, 12);
      g.fillCircle(36, 28, 14);
      g.fillCircle(44, 37, 10);
      g.fillRoundedRect(18, 34, 34, 12, 6);
    });

    draw("node-site", (g) => {
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(32, 10, 52, 28, 12, 28);
      g.fillRoundedRect(17, 28, 30, 24, 3);
    });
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
    const snapshot = this.network.snapshot();
    if (snapshot.replacement) {
      if (!this.network.replaceDevice(id)) this.showNodeFeedback(node, "wrong node");
      this.destroyMetricsPopup();
      return;
    }

    if (snapshot.linkPaint.enabled) {
      const before = this.network.snapshot().links.length;
      const handled = this.network.handleLinkPaintClick(id);
      const after = this.network.snapshot().links.length;
      if (!handled && after === before) this.showNodeFeedback(node, this.network.snapshot().linkPaint.message ?? "no link");
      this.destroyMetricsPopup();
      return;
    }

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

  private showNodeFeedback(node: Phaser.GameObjects.Container, text: string): void {
    const feedback = this.add.text(node.x, node.y - 44, text, {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "13px",
      fontStyle: "700",
      color: "#ffcf5a",
    });
    feedback.setOrigin(0.5);
    feedback.setResolution(2);
    feedback.setDepth(60);

    this.tweens.add({
      targets: feedback,
      y: feedback.y - 26,
      alpha: 0,
      duration: 640,
      ease: "Cubic.easeOut",
      onComplete: () => feedback.destroy(),
    });
  }

  private createMetricsPopup(metrics: DeviceMetrics, nodeX: number, nodeY: number): Phaser.GameObjects.Container {
    const width = 238;
    const lines = [
      metrics.name,
      `${this.title(metrics.kind)} - ${metrics.modelName}`,
      metrics.kind === "internet" ? "WAN" : `Version ${metrics.version}`,
      metrics.demandTraffic > 0 ? `Consumes: ${this.formatNumber(metrics.demandTraffic)}/s` : "",
      metrics.demandMaxTraffic > 0 ? `Range: ${this.formatNumber(metrics.demandMinTraffic)}-${this.formatNumber(metrics.demandMaxTraffic)}/s` : "",
      metrics.producedTraffic > 0 ? `Produces: ${this.formatNumber(metrics.producedTraffic)}/s` : "",
      metrics.routingCapacity > 0 || metrics.routedTraffic > 0 ? `Routing: ${this.formatNumber(metrics.routedTraffic)}/${this.formatNumber(metrics.routingCapacity)}/s` : "",
      `Click value: ${this.formatNumber(metrics.clickValue)}`,
      metrics.routingOverloaded ? "Device overloaded" : "",
      `Links: ${metrics.connectedLinks}${metrics.overloadedLinks > 0 ? ` (${metrics.overloadedLinks} link overloaded)` : ""}`,
      metrics.maxLinks > 0 ? `Ports: ${metrics.connectedLinks}/${metrics.maxLinks}` : "",
      metrics.connectedNames.length > 0 ? `Connected: ${metrics.connectedNames.slice(0, 3).join(", ")}` : "",
    ].filter(Boolean);
    const bodyText = lines.slice(1).join("\n");
    const bodyHeight = Math.max(18, (lines.length - 1) * 18);
    const buttonY = 42 + bodyHeight;
    const hasReplacement = metrics.nextReplacementCost !== undefined && metrics.kind !== "internet" && metrics.kind !== "firewall";
    const height = buttonY + (hasReplacement ? 42 : 14);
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

    const close = this.add.text(width - 18, 8, "x", {
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "12px",
      fontStyle: "700",
      color: "#9fb8b4",
    });
    close.setInteractive({ useHandCursor: true });
    close.on("pointerdown", () => this.destroyMetricsPopup());

    const children: Phaser.GameObjects.GameObject[] = [background, title, body, close];
    if (hasReplacement) {
      const buttonColor = metrics.canReplace ? 0x18352d : 0x162426;
      const buttonStroke = metrics.canReplace ? 0x79e6a2 : 0x3f5a57;
      const replaceButton = this.add.rectangle(12, buttonY, width - 24, 28, buttonColor, metrics.canReplace ? 0.96 : 0.74);
      replaceButton.setOrigin(0, 0);
      replaceButton.setStrokeStyle(1, buttonStroke, metrics.canReplace ? 0.85 : 0.45);
      replaceButton.setInteractive({ useHandCursor: metrics.canReplace });
      replaceButton.on("pointerdown", () => {
        if (!metrics.canReplace) return;
        this.network.beginReplacement(`${metrics.kind}-v${metrics.version + 1}`);
        this.destroyMetricsPopup();
      });

      const replaceText = this.add.text(22, buttonY + 7, metrics.canReplace ? `Buy next ${this.formatNumber(metrics.nextReplacementCost ?? 0)}` : `Need ${this.formatNumber(metrics.nextReplacementCost ?? 0)}`, {
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: "12px",
        fontStyle: "700",
        color: metrics.canReplace ? "#eaffaf" : "#7f918e",
      });
      replaceText.setResolution(2);
      children.push(replaceButton, replaceText);
    }

    return this.add.container(position.x, position.y, children);
  }

  private updateNodeAffordances(snapshot = this.network.snapshot()): void {
    snapshot.devices.forEach((device) => {
      const node = this.nodes.get(device.id);
      const actionIcon = node?.getData("actionIcon") as Phaser.GameObjects.Container | undefined;
      if (!actionIcon) return;

      const canReplace = snapshot.replacement?.kind === device.kind && device.version < snapshot.replacement.version;
      const isPaintSource = snapshot.linkPaint.fromId === device.id;
      actionIcon.setVisible(Boolean(canReplace || isPaintSource));
      actionIcon.setAlpha(device.online || canReplace ? 1 : 0.45);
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

  private highlightDropTarget(sourceId: string, x: number, y: number): void {
    const targetId = [...this.nodes].find(([id, target]) => {
      if (id === sourceId) return false;
      return Phaser.Math.Distance.Between(x, y, target.x, target.y) <= 58 && this.network.canCreateLink(sourceId, id).ok;
    })?.[0];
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

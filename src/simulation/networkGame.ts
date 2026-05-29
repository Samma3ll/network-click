export type DeviceKind = "workstation" | "switch" | "router" | "server" | "firewall" | "internet" | "site";
export type VersionedDeviceKind = "workstation" | "switch" | "router" | "server";
export type ShopAction = "add" | "replace";

export interface DeviceModel {
  id: string;
  kind: VersionedDeviceKind;
  version: number;
  name: string;
  cost: number;
  traffic: number;
  routingCapacity: number;
  maxLinks: number;
  packetValue: number;
}

export interface Device {
  id: string;
  kind: DeviceKind;
  name: string;
  siteId: string;
  x: number;
  y: number;
  throughput: number;
  packetValue: number;
  version: number;
  modelId?: string;
  routingCapacity: number;
  routingLoad: number;
  maxLinks: number;
  online: boolean;
  movable: boolean;
}

export interface Link {
  id: string;
  fromId: string;
  toId: string;
  level: number;
  baseCapacity: number;
  capacity: number;
  load: number;
}

export interface PacketRoute {
  deviceIds: string[];
  color: number;
  value: number;
}

export interface Site {
  id: string;
  name: string;
  x: number;
  y: number;
  unlocked: boolean;
}

export interface Purchase {
  id: string;
  kind: VersionedDeviceKind;
  version: number;
  action: ShopAction;
  label: string;
  description: string;
  cost: number;
  enabled: boolean;
  visible: boolean;
  selected: boolean;
}

export interface LinkPaintState {
  enabled: boolean;
  fromId?: string;
  message?: string;
}

export interface ReplacementState {
  modelId: string;
  kind: VersionedDeviceKind;
  version: number;
  name: string;
}

export interface Snapshot {
  packets: number;
  packetsPerSecond: number;
  networkEfficiency: number;
  reputation: number;
  devices: Device[];
  links: Link[];
  routes: PacketRoute[];
  sites: Site[];
  purchases: Purchase[];
  milestones: string[];
  linkPaint: LinkPaintState;
  replacement?: ReplacementState;
}

export interface DeviceMetrics {
  id: string;
  name: string;
  kind: DeviceKind;
  version: number;
  modelName: string;
  nextReplacementCost?: number;
  canReplace: boolean;
  demandTraffic: number;
  demandMinTraffic: number;
  demandMaxTraffic: number;
  producedTraffic: number;
  routedTraffic: number;
  routingCapacity: number;
  routingOverloaded: boolean;
  maxLinks: number;
  clickValue: number;
  connectedLinks: number;
  overloadedLinks: number;
  connectedNames: string[];
}

const MODEL_CATALOG: DeviceModel[] = [
  { id: "workstation-v1", kind: "workstation", version: 1, name: "Basic Workstation", cost: 25, traffic: 0.35, routingCapacity: 0, maxLinks: 1, packetValue: 1 },
  { id: "workstation-v2", kind: "workstation", version: 2, name: "Office Workstation", cost: 80, traffic: 0.75, routingCapacity: 0, maxLinks: 1, packetValue: 2 },
  { id: "workstation-v3", kind: "workstation", version: 3, name: "Power User PC", cost: 220, traffic: 1.45, routingCapacity: 0, maxLinks: 1, packetValue: 4 },
  { id: "workstation-v4", kind: "workstation", version: 4, name: "Analyst Tower", cost: 620, traffic: 2.6, routingCapacity: 0, maxLinks: 1, packetValue: 7 },
  { id: "workstation-v5", kind: "workstation", version: 5, name: "Engineering Rig", cost: 1600, traffic: 4.5, routingCapacity: 0, maxLinks: 1, packetValue: 11 },
  { id: "switch-v1", kind: "switch", version: 1, name: "5-Port Switch", cost: 60, traffic: 0, routingCapacity: 6, maxLinks: 5, packetValue: 1 },
  { id: "switch-v2", kind: "switch", version: 2, name: "8-Port Switch", cost: 160, traffic: 0, routingCapacity: 12, maxLinks: 8, packetValue: 2 },
  { id: "switch-v3", kind: "switch", version: 3, name: "Managed Switch", cost: 460, traffic: 0, routingCapacity: 24, maxLinks: 12, packetValue: 4 },
  { id: "switch-v4", kind: "switch", version: 4, name: "Core Switch", cost: 1250, traffic: 0, routingCapacity: 48, maxLinks: 18, packetValue: 7 },
  { id: "switch-v5", kind: "switch", version: 5, name: "Datacenter Switch", cost: 3400, traffic: 0, routingCapacity: 90, maxLinks: 28, packetValue: 12 },
  { id: "router-v1", kind: "router", version: 1, name: "Basic Router", cost: 120, traffic: 0, routingCapacity: 10, maxLinks: 3, packetValue: 2 },
  { id: "router-v2", kind: "router", version: 2, name: "Edge Router", cost: 320, traffic: 0, routingCapacity: 22, maxLinks: 4, packetValue: 4 },
  { id: "router-v3", kind: "router", version: 3, name: "Business Router", cost: 850, traffic: 0, routingCapacity: 46, maxLinks: 6, packetValue: 7 },
  { id: "router-v4", kind: "router", version: 4, name: "Backbone Router", cost: 2200, traffic: 0, routingCapacity: 90, maxLinks: 8, packetValue: 12 },
  { id: "router-v5", kind: "router", version: 5, name: "Carrier Router", cost: 5800, traffic: 0, routingCapacity: 170, maxLinks: 12, packetValue: 20 },
  { id: "server-v1", kind: "server", version: 1, name: "Home Server", cost: 220, traffic: 1.8, routingCapacity: 2, maxLinks: 1, packetValue: 3 },
  { id: "server-v2", kind: "server", version: 2, name: "File Server", cost: 600, traffic: 4, routingCapacity: 5, maxLinks: 1, packetValue: 6 },
  { id: "server-v3", kind: "server", version: 3, name: "App Server", cost: 1600, traffic: 8.5, routingCapacity: 10, maxLinks: 2, packetValue: 10 },
  { id: "server-v4", kind: "server", version: 4, name: "Rack Server", cost: 4200, traffic: 17, routingCapacity: 18, maxLinks: 2, packetValue: 17 },
  { id: "server-v5", kind: "server", version: 5, name: "Cluster Node", cost: 10500, traffic: 34, routingCapacity: 32, maxLinks: 3, packetValue: 28 },
];

const SPECIAL_STATS: Record<Exclude<DeviceKind, VersionedDeviceKind>, { throughput: number; packetValue: number; routingCapacity: number; maxLinks: number; version: number }> = {
  firewall: { throughput: 0, packetValue: 8, routingCapacity: 9, maxLinks: 2, version: 1 },
  internet: { throughput: 18, packetValue: 0, routingCapacity: 18, maxLinks: 1, version: 1 },
  site: { throughput: 0, packetValue: 0, routingCapacity: 0, maxLinks: 0, version: 1 },
};

const ROUTE_COLORS = {
  internet: 0xeaffaf,
  local: 0x8bd7ff,
};

export class NetworkGame extends EventTarget {
  readonly models = MODEL_CATALOG;
  private packets = 0;
  private reputation = 0;
  private nextId = 1;
  private nextLinkId = 1;
  private lastMilestone = "";
  private statEmitElapsed = 0;
  private demandClock = 0;
  private replacement?: ReplacementState;
  private linkPaint: LinkPaintState = { enabled: false };
  private devices: Device[] = [];
  private links: Link[] = [];
  private sites: Site[] = [
    { id: "hq", name: "Garage HQ", x: 0.35, y: 0.48, unlocked: true },
    { id: "branch", name: "Branch Office", x: 0.66, y: 0.37, unlocked: false },
    { id: "datacenter", name: "Colo Rack", x: 0.58, y: 0.68, unlocked: false },
  ];
  private milestones = ["Paint links to start routing"];

  constructor() {
    super();
    this.addDevice("router", "Starter Router", "hq", 0.38, 0.5, false, true, 1);
    this.addDevice("workstation", "Admin Laptop", "hq", 0.23, 0.42, false, true, 1);
    this.addDevice("firewall", "Packet Filter", "hq", 0.47, 0.34, false);
    this.addDevice("internet", "Internet", "hq", 0.55, 0.22, true, false);
    this.updateOnlineState();
  }

  tick(deltaSeconds: number): void {
    this.demandClock += deltaSeconds;
    this.packets += this.packetsPerSecond * deltaSeconds;
    this.reputation += this.packetsPerSecond * deltaSeconds * 0.006;
    this.updateMilestones();
    this.statEmitElapsed += deltaSeconds;
    if (this.statEmitElapsed >= 0.2) {
      this.statEmitElapsed = 0;
      this.dispatchEvent(new Event("stats"));
    }
  }

  clickDevice(id: string): number {
    const device = this.devices.find((item) => item.id === id && item.online);
    if (!device) return 0;

    const activeTraffic = this.activeTrafficFor(device);
    if (activeTraffic <= 0) return 0;

    const earned = device.packetValue * this.networkEfficiency;
    if (earned <= 0) return 0;
    this.packets += earned;
    this.reputation += earned * 0.02;
    this.emit();
    return Math.max(1, Math.round(earned));
  }

  buyModel(modelId: string): boolean {
    const model = this.modelById(modelId);
    if (!model || model.version !== 1 || this.packets < model.cost || !this.canPlaceKind(model.kind)) return false;

    const site = this.nextPlacementSite();
    const placement = this.nextPlacementFor(site.id, model.kind);
    this.packets -= model.cost;
    this.addDevice(model.kind, this.nameFor(model), site.id, placement.x, placement.y, false, true, model.version);
    this.updateOnlineState();
    this.updateMilestones();
    this.emit();
    return true;
  }

  beginReplacement(modelId: string): boolean {
    const model = this.modelById(modelId);
    if (!model || model.version <= 1 || this.packets < model.cost) return false;

    this.replacement = {
      modelId: model.id,
      kind: model.kind,
      version: model.version,
      name: model.name,
    };
    this.linkPaint = { enabled: false };
    this.emit();
    return true;
  }

  cancelReplacement(): void {
    this.replacement = undefined;
    this.emit();
  }

  replaceDevice(deviceId: string): boolean {
    if (!this.replacement) return false;
    const model = this.modelById(this.replacement.modelId);
    const device = this.devices.find((item) => item.id === deviceId && item.kind === this.replacement?.kind);
    if (!model || !device || this.packets < model.cost || (device.version ?? 1) >= model.version) return false;

    this.packets -= model.cost;
    this.applyModel(device, model);
    device.name = model.name;
    this.replacement = undefined;
    this.updateOnlineState();
    this.recalculateLinkLoads();
    this.updateMilestones();
    this.emit();
    return true;
  }

  upgradeLink(id: string): boolean {
    const link = this.links.find((item) => item.id === id);
    if (!link) return false;

    const cost = this.linkUpgradeCost(link);
    if (this.packets < cost) return false;

    this.packets -= cost;
    link.level += 1;
    link.capacity = this.capacityFor(link);
    this.recalculateLinkLoads();
    this.emit();
    return true;
  }

  moveDevice(id: string, x: number, y: number): void {
    const device = this.devices.find((item) => item.id === id && item.movable);
    if (!device) return;

    device.x = this.clamp(x, 0.06, 0.9);
    device.y = this.clamp(y, 0.12, 0.88);
  }

  setLinkPaintEnabled(enabled: boolean): void {
    this.linkPaint = { enabled };
    if (enabled) this.replacement = undefined;
    this.emit();
  }

  handleLinkPaintClick(deviceId: string): boolean {
    if (!this.linkPaint.enabled) return false;

    if (!this.linkPaint.fromId) {
      this.linkPaint = { enabled: true, fromId: deviceId, message: "Select another node" };
      this.emit();
      return true;
    }

    const fromId = this.linkPaint.fromId;
    const existing = this.findLink(fromId, deviceId);
    if (existing) {
      this.removeLink(existing.id);
      this.linkPaint = { enabled: true, message: "Link removed" };
      this.emit();
      return true;
    }

    const result = this.canCreateLink(fromId, deviceId);
    if (!result.ok) {
      this.linkPaint = { enabled: true, fromId, message: result.reason };
      this.emit();
      return false;
    }

    this.createLink(fromId, deviceId);
    this.linkPaint = { enabled: true, message: "Link painted" };
    this.emit();
    return true;
  }

  canCreateLink(fromId: string, toId: string): { ok: boolean; reason?: string } {
    const from = this.devices.find((device) => device.id === fromId);
    const to = this.devices.find((device) => device.id === toId);
    if (!from || !to) return { ok: false, reason: "Missing node" };
    if (from.id === to.id) return { ok: false, reason: "Pick a different node" };
    if (this.findLink(from.id, to.id)) return { ok: false, reason: "Link already exists" };
    if (!this.canAttach(from, to)) return { ok: false, reason: "Incompatible nodes" };
    if (!this.hasFreePort(from) || !this.hasFreePort(to)) return { ok: false, reason: "No free ports" };
    return { ok: true };
  }

  createLink(fromId: string, toId: string): boolean {
    const result = this.canCreateLink(fromId, toId);
    if (!result.ok) return false;

    const baseCapacity = this.baseCapacityFor(fromId, toId);
    const link: Link = {
      id: `link-${this.nextLinkId++}`,
      fromId,
      toId,
      level: 1,
      baseCapacity,
      capacity: baseCapacity,
      load: 0,
    };
    link.capacity = this.capacityFor(link);
    this.links.push(link);
    this.updateOnlineState();
    this.recalculateLinkLoads();
    this.updateMilestones();
    return true;
  }

  removeLink(id: string): boolean {
    const before = this.links.length;
    this.links = this.links.filter((link) => link.id !== id);
    if (this.links.length === before) return false;

    this.updateOnlineState();
    this.recalculateLinkLoads();
    return true;
  }

  deviceMetrics(id: string): DeviceMetrics | undefined {
    this.recalculateLinkLoads();
    const device = this.devices.find((item) => item.id === id);
    if (!device) return undefined;

    const connectedLinks = this.links.filter((link) => link.fromId === id || link.toId === id);
    const demandTraffic = this.consumerDemandFor(device);
    const demandRange = this.consumerDemandRangeFor(device);
    const producedTraffic = this.producerOutputFor(device);
    const activeTraffic = device.routingLoad + connectedLinks.reduce((sum, link) => sum + link.load, 0);
    const connectedNames = connectedLinks.map((link) => {
      const otherId = link.fromId === id ? link.toId : link.fromId;
      return this.devices.find((item) => item.id === otherId)?.name ?? "Unknown";
    });
    const nextModel = this.nextModelFor(device);

    return {
      id: device.id,
      name: device.name,
      kind: device.kind,
      version: device.version,
      modelName: this.modelNameFor(device),
      nextReplacementCost: nextModel?.cost,
      canReplace: Boolean(nextModel && this.packets >= nextModel.cost),
      demandTraffic,
      demandMinTraffic: demandRange.min,
      demandMaxTraffic: demandRange.max,
      producedTraffic,
      routedTraffic: device.routingLoad,
      routingCapacity: device.routingCapacity,
      routingOverloaded: device.routingCapacity > 0 && device.routingLoad > device.routingCapacity,
      maxLinks: device.maxLinks,
      clickValue: activeTraffic > 0 ? device.packetValue * this.networkEfficiency : 0,
      connectedLinks: connectedLinks.length,
      overloadedLinks: connectedLinks.filter((link) => link.load > link.capacity).length,
      connectedNames,
    };
  }

  snapshot(): Snapshot {
    this.recalculateLinkLoads();
    return {
      packets: this.packets,
      packetsPerSecond: this.packetsPerSecond,
      networkEfficiency: this.networkEfficiency,
      reputation: this.reputation,
      devices: this.devices.map((device) => ({ ...device })),
      links: this.links.map((link) => ({ ...link })),
      routes: this.packetRoutes(),
      sites: this.sites.map((site) => ({ ...site })),
      purchases: this.purchases,
      milestones: [...this.milestones],
      linkPaint: { ...this.linkPaint },
      replacement: this.replacement ? { ...this.replacement } : undefined,
    };
  }

  linkUpgradeCost(link: Link): number {
    const from = this.devices.find((device) => device.id === link.fromId);
    const to = this.devices.find((device) => device.id === link.toId);
    const expensiveEndpoint = from?.kind === "internet" || to?.kind === "internet" || from?.siteId !== to?.siteId;
    return Math.round((expensiveEndpoint ? 180 : 85) * 1.75 ** (link.level - 1));
  }

  private get rawPacketsPerSecond(): number {
    const siteBonus = this.sites.filter((site) => site.unlocked).length * 0.08 + 1;
    return this.packetRoutes().reduce((sum, route) => sum + route.value, 0) * siteBonus;
  }

  private get packetsPerSecond(): number {
    return this.rawPacketsPerSecond * this.networkEfficiency;
  }

  private get networkEfficiency(): number {
    this.recalculateLinkLoads();
    const activeLinks = this.links.filter((link) => link.load > 0);
    const activeDevices = this.devices.filter((device) => device.routingCapacity > 0 && device.routingLoad > 0);
    if (activeLinks.length === 0 && activeDevices.length === 0) return 1;

    const linkEfficiency = activeLinks.reduce((efficiency, link) => {
      const ratio = link.capacity / Math.max(link.load, 0.01);
      return Math.min(efficiency, this.clamp(ratio, 0.35, 1));
    }, 1);
    const deviceEfficiency = activeDevices.reduce((efficiency, device) => {
      const ratio = device.routingCapacity / Math.max(device.routingLoad, 0.01);
      return Math.min(efficiency, this.clamp(ratio, 0.35, 1));
    }, 1);

    return Math.min(linkEfficiency, deviceEfficiency);
  }

  private get purchases(): Purchase[] {
    return MODEL_CATALOG.map((model) => {
      const action: ShopAction = model.version === 1 ? "add" : "replace";
      return {
        id: model.id,
        kind: model.kind,
        version: model.version,
        action,
        label: action === "add" ? `Add ${model.name}` : `Buy ${model.name}`,
        description: this.modelDescription(model),
        cost: model.cost,
        enabled: this.packets >= model.cost && (action === "add" ? this.canPlaceKind(model.kind) : this.canReplaceWith(model)),
        visible: action === "add" || this.devices.some((device) => device.kind === model.kind && device.version < model.version),
        selected: this.replacement?.modelId === model.id,
      };
    });
  }

  private canReplaceWith(model: DeviceModel): boolean {
    return this.devices.some((device) => device.kind === model.kind && device.version < model.version);
  }

  private modelDescription(model: DeviceModel): string {
    const traffic = model.kind === "workstation" ? `${model.traffic}/s demand` : model.kind === "server" ? `${model.traffic}/s output` : "No traffic";
    return `V${model.version} - ${traffic} - ${model.routingCapacity}/s routing - ${model.maxLinks} ports`;
  }

  private canPlaceKind(kind: VersionedDeviceKind): boolean {
    return Boolean(kind);
  }

  private nextPlacementSite(): Site {
    const openSites = this.sites.filter((site) => site.unlocked);
    return openSites[this.devices.filter((device) => device.kind !== "internet").length % openSites.length];
  }

  private nextPlacementFor(siteId: string, kind: DeviceKind): { x: number; y: number } {
    const site = this.sites.find((item) => item.id === siteId)!;
    const siteDevices = this.devices.filter((device) => device.siteId === siteId && device.kind === kind).length;
    const roleOffsets: Record<DeviceKind, { angle: number; radius: number }> = {
      workstation: { angle: Math.PI, radius: 0.18 },
      switch: { angle: Math.PI * 1.55, radius: 0.12 },
      router: { angle: 0, radius: 0.04 },
      server: { angle: Math.PI * 0.55, radius: 0.16 },
      firewall: { angle: Math.PI * 0.1, radius: 0.17 },
      internet: { angle: Math.PI * 1.5, radius: 0.24 },
      site: { angle: 0, radius: 0 },
    };
    const role = roleOffsets[kind];
    const angle = role.angle + siteDevices * 0.72;
    const radius = role.radius + Math.floor(siteDevices / 4) * 0.045;
    return {
      x: this.clamp(site.x + Math.cos(angle) * radius, 0.08, 0.86),
      y: this.clamp(site.y + Math.sin(angle) * radius, 0.16, 0.84),
    };
  }

  private addDevice(kind: DeviceKind, name: string, siteId: string, x: number, y: number, online: boolean, movable = true, version = 1): Device {
    const device: Device = {
      id: `device-${this.nextId++}`,
      kind,
      name,
      siteId,
      x,
      y,
      throughput: 0,
      packetValue: 0,
      version,
      routingCapacity: 0,
      routingLoad: 0,
      maxLinks: 0,
      online,
      movable,
    };
    if (this.isVersionedKind(kind)) {
      this.applyModel(device, this.modelFor(kind, version));
    } else {
      const stats = SPECIAL_STATS[kind];
      device.throughput = stats.throughput;
      device.packetValue = stats.packetValue;
      device.routingCapacity = stats.routingCapacity;
      device.maxLinks = stats.maxLinks;
      device.version = stats.version;
    }
    this.devices.push(device);
    return device;
  }

  private applyModel(device: Device, model: DeviceModel): void {
    device.modelId = model.id;
    device.version = model.version;
    device.throughput = model.traffic;
    device.packetValue = model.packetValue;
    device.routingCapacity = model.routingCapacity;
    device.maxLinks = model.maxLinks;
  }

  private modelFor(kind: VersionedDeviceKind, version: number): DeviceModel {
    return MODEL_CATALOG.find((model) => model.kind === kind && model.version === version)!;
  }

  private modelById(id: string): DeviceModel | undefined {
    return MODEL_CATALOG.find((model) => model.id === id);
  }

  private nextModelFor(device: Device): DeviceModel | undefined {
    if (!this.isVersionedKind(device.kind)) return undefined;
    return MODEL_CATALOG.find((model) => model.kind === device.kind && model.version === device.version + 1);
  }

  private modelNameFor(device: Device): string {
    if (!this.isVersionedKind(device.kind)) return this.title(device.kind);
    return this.modelById(device.modelId ?? "")?.name ?? this.title(device.kind);
  }

  private isVersionedKind(kind: DeviceKind): kind is VersionedDeviceKind {
    return kind === "workstation" || kind === "switch" || kind === "router" || kind === "server";
  }

  private nameFor(model: DeviceModel): string {
    const owned = this.devices.filter((device) => device.kind === model.kind).length + 1;
    return `${model.name} ${owned}`;
  }

  private canAttach(first: Device, second: Device): boolean {
    if (first.kind === "site" || second.kind === "site") return false;
    if (first.kind === "internet" || second.kind === "internet") {
      return first.kind === "firewall" || second.kind === "firewall";
    }

    const pair = new Set<DeviceKind>([first.kind, second.kind]);
    if (pair.has("firewall")) return pair.has("router");
    if (first.kind === "router" && second.kind === "router") return true;
    if (pair.has("router") && pair.has("switch")) return true;
    if (pair.has("switch") && pair.has("switch")) return true;
    if (pair.has("workstation")) return pair.has("switch") || pair.has("router");
    if (pair.has("server")) return pair.has("switch") || pair.has("router");
    return false;
  }

  private hasFreePort(device: Device): boolean {
    if (device.maxLinks <= 0) return false;
    const connectedLinks = this.links.filter((link) => link.fromId === device.id || link.toId === device.id);
    return connectedLinks.length < device.maxLinks;
  }

  private baseCapacityFor(fromId: string, toId: string): number {
    const from = this.devices.find((device) => device.id === fromId);
    const to = this.devices.find((device) => device.id === toId);
    if (from?.kind === "internet" || to?.kind === "internet") return 9;
    if (from?.kind === "router" && to?.kind === "router") return 18;
    if (from?.kind === "router" || to?.kind === "router") return 14;
    if (from?.kind === "server" || to?.kind === "server") return 10;
    return 6;
  }

  private updateOnlineState(): void {
    this.devices.forEach((device) => {
      if (device.kind === "internet") {
        device.online = true;
        return;
      }

      device.online = this.links.some((link) => link.fromId === device.id || link.toId === device.id);
    });
  }

  private recalculateLinkLoads(): void {
    this.links.forEach((link) => {
      link.load = 0;
    });
    this.devices.forEach((device) => {
      device.routingLoad = 0;
    });

    const routes = this.packetRoutes();
    routes.forEach((route) => {
      route.deviceIds.forEach((deviceId) => {
        const device = this.devices.find((item) => item.id === deviceId);
        if (device && device.routingCapacity > 0) device.routingLoad += route.value;
      });

      for (let index = 0; index < route.deviceIds.length - 1; index += 1) {
        const link = this.findLink(route.deviceIds[index], route.deviceIds[index + 1]);
        if (link) link.load += route.value;
      }
    });
  }

  private packetRoutes(): PacketRoute[] {
    const routes: PacketRoute[] = [];
    const internet = this.devices.find((device) => device.kind === "internet");

    for (const site of this.sites.filter((item) => item.unlocked)) {
      const workstations = this.devices.filter((device) => device.siteId === site.id && device.kind === "workstation");
      const servers = this.devices.filter((device) => device.siteId === site.id && device.kind === "server");
      const serverCapacity = servers.reduce((sum, server) => sum + this.producerOutputFor(server), 0);
      const firewall = this.devices.find((device) => device.siteId === site.id && device.kind === "firewall") ?? this.devices.find((device) => device.kind === "firewall");
      const internetCapacity = internet ? this.producerOutputFor(internet) : 0;
      const hasLocalService = servers.length > 0 && serverCapacity > 0;
      const hasInternetService = Boolean(firewall && internet && internetCapacity > 0 && this.pathBetween(internet.id, firewall.id));
      const localShare = hasLocalService && hasInternetService ? 0.5 : hasLocalService ? 1 : 0;
      const internetShare = hasLocalService && hasInternetService ? 0.5 : hasInternetService ? 1 : 0;
      const totalLocalDemand = workstations.reduce((sum, workstation) => sum + this.consumerDemandFor(workstation) * localShare, 0);
      const totalInternetDemand = workstations.reduce((sum, workstation) => sum + this.consumerDemandFor(workstation) * internetShare, 0);
      const localScale = totalLocalDemand > 0 ? Math.min(1, serverCapacity / totalLocalDemand) : 0;
      const internetScale = totalInternetDemand > 0 ? Math.min(1, internetCapacity / totalInternetDemand) : 0;

      workstations.forEach((workstation, index) => {
        const demand = this.consumerDemandFor(workstation);
        if (hasLocalService) {
          const server = servers[index % servers.length];
          const localPath = this.pathBetween(server.id, workstation.id);
          const value = demand * localShare * localScale;
          if (localPath && value > 0) routes.push({ deviceIds: localPath, color: ROUTE_COLORS.local, value });
        }

        if (hasInternetService && internet) {
          const internetPath = this.pathBetween(internet.id, workstation.id);
          const value = demand * internetShare * internetScale;
          if (internetPath && value > 0) routes.push({ deviceIds: internetPath, color: ROUTE_COLORS.internet, value });
        }
      });
    }

    return routes;
  }

  private pathBetween(startId: string, endId: string): string[] | undefined {
    const queue = [startId];
    const previous = new Map<string, string | null>([[startId, null]]);

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === endId) break;

      this.neighbors(current).forEach((neighbor) => {
        if (!previous.has(neighbor)) {
          previous.set(neighbor, current);
          queue.push(neighbor);
        }
      });
    }

    if (!previous.has(endId)) return undefined;

    const path: string[] = [];
    let current: string | null = endId;
    while (current) {
      path.unshift(current);
      current = previous.get(current) ?? null;
    }
    return path;
  }

  private neighbors(id: string): string[] {
    return this.links.flatMap((link) => {
      if (link.fromId === id) return [link.toId];
      if (link.toId === id) return [link.fromId];
      return [];
    });
  }

  private findLink(fromId: string, toId: string): Link | undefined {
    const key = this.linkKey(fromId, toId);
    return this.links.find((link) => this.linkKey(link.fromId, link.toId) === key);
  }

  private capacityFor(link: Link): number {
    const from = this.devices.find((device) => device.id === link.fromId);
    const to = this.devices.find((device) => device.id === link.toId);
    const base = link.baseCapacity;
    const routerBonus = from?.kind === "router" || to?.kind === "router" ? 1.25 : 1;
    const wanPenalty = from?.siteId !== to?.siteId || from?.kind === "internet" || to?.kind === "internet" ? 0.85 : 1;
    return Math.round(base * routerBonus * wanPenalty * link.level ** 1.55 * 10) / 10;
  }

  private consumerDemandFor(device: Device): number {
    if (device.kind !== "workstation") return 0;

    const range = this.consumerDemandRangeFor(device);
    const phase = this.devicePhase(device.id);
    const wave = (Math.sin(this.demandClock * 0.55 + phase) + 1) / 2;
    return range.min + (range.max - range.min) * wave;
  }

  private consumerDemandRangeFor(device: Device): { min: number; max: number } {
    if (device.kind !== "workstation") return { min: 0, max: 0 };

    const baseDemand = device.throughput;
    return {
      min: baseDemand * 0.5,
      max: baseDemand * 1.65,
    };
  }

  private devicePhase(id: string): number {
    const numericId = Number(id.replace(/\D/g, "")) || 1;
    return numericId * 1.618;
  }

  private producerOutputFor(device: Device): number {
    if (device.kind === "server") return device.throughput;
    if (device.kind === "internet") return device.routingCapacity;
    return 0;
  }

  private activeTrafficFor(device: Device): number {
    this.recalculateLinkLoads();
    const linkTraffic = this.links
      .filter((link) => link.fromId === device.id || link.toId === device.id)
      .reduce((sum, link) => sum + link.load, 0);
    return device.routingLoad + linkTraffic;
  }

  private linkKey(fromId: string, toId: string): string {
    return [fromId, toId].sort().join(":");
  }

  private title(kind: DeviceKind): string {
    return kind[0].toUpperCase() + kind.slice(1);
  }

  private updateMilestones(): void {
    const overloadedLinks = this.links.some((link) => link.load > link.capacity);
    const next = [
      this.links.length >= 1 ? "First painted link" : "",
      this.packetRoutes().length > 0 ? "First packets routed" : "",
      this.devices.length >= 5 ? "Small office network" : "",
      this.devices.some((device) => device.kind === "server") ? "Services hosted in-house" : "",
      overloadedLinks ? "Traffic bottleneck detected" : "",
      this.devices.some((device) => device.version >= 3) ? "Business-grade hardware installed" : "",
    ].find((milestone) => milestone && !this.milestones.includes(milestone));

    if (next && next !== this.lastMilestone) {
      this.lastMilestone = next;
      this.milestones.unshift(next);
      this.milestones = this.milestones.slice(0, 5);
    }
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }

  private emit(): void {
    this.dispatchEvent(new Event("change"));
  }
}

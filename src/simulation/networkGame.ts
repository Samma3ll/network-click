export type DeviceKind = "workstation" | "switch" | "router" | "server" | "firewall" | "internet" | "site";

export interface Device {
  id: string;
  kind: DeviceKind;
  name: string;
  siteId: string;
  x: number;
  y: number;
  throughput: number;
  packetValue: number;
  level: number;
  routingCapacity: number;
  routingLoad: number;
  maxLinks: number;
  online: boolean;
  movable: boolean;
  parentId?: string;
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
  label: string;
  description: string;
  cost: number;
  enabled: boolean;
  visible: boolean;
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
}

export interface DeviceMetrics {
  id: string;
  name: string;
  kind: DeviceKind;
  level: number;
  upgradeCost: number;
  canUpgrade: boolean;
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
  parentName?: string;
  connectedNames: string[];
}

const DEVICE_COST: Record<DeviceKind, number> = {
  workstation: 20,
  switch: 80,
  router: 220,
  server: 520,
  firewall: 900,
  internet: 0,
  site: 1800,
};

const DEVICE_OUTPUT: Record<DeviceKind, number> = {
  workstation: 0.35,
  switch: 1.2,
  router: 3.4,
  server: 7.5,
  firewall: 4.6,
  internet: 0,
  site: 0,
};

const PACKET_VALUE: Record<DeviceKind, number> = {
  workstation: 1,
  switch: 2,
  router: 4,
  server: 7,
  firewall: 8,
  internet: 0,
  site: 0,
};

const ROUTING_CAPACITY: Record<DeviceKind, number> = {
  workstation: 0,
  switch: 7,
  router: 14,
  server: 10,
  firewall: 9,
  internet: 18,
  site: 0,
};

const BASE_MAX_LINKS: Record<DeviceKind, number> = {
  workstation: 0,
  switch: 8,
  router: 3,
  server: 0,
  firewall: 0,
  internet: 0,
  site: 0,
};

const UPGRADE_STEP_BASE_COST: Record<DeviceKind, number> = {
  workstation: 50,
  switch: 120,
  router: 180,
  server: 260,
  firewall: 360,
  internet: 300,
  site: 0,
};

const ROUTE_COLORS = {
  internet: 0xeaffaf,
  local: 0x8bd7ff,
  backbone: 0xffcf5a,
};

export class NetworkGame extends EventTarget {
  private packets = 0;
  private reputation = 0;
  private nextId = 1;
  private nextLinkId = 1;
  private lastMilestone = "";
  private statEmitElapsed = 0;
  private demandClock = 0;
  private devices: Device[] = [];
  private links: Link[] = [];
  private sites: Site[] = [
    { id: "hq", name: "Garage HQ", x: 0.35, y: 0.48, unlocked: true },
    { id: "branch", name: "Branch Office", x: 0.66, y: 0.37, unlocked: false },
    { id: "datacenter", name: "Colo Rack", x: 0.58, y: 0.68, unlocked: false },
  ];
  private milestones = ["First packets routed"];

  constructor() {
    super();
    this.addDevice("router", "Starter Router", "hq", 0.38, 0.5, true);
    this.addDevice("workstation", "Admin Laptop", "hq", 0.23, 0.6, true);
    this.addDevice("firewall", "Packet Filter", "hq", 0.47, 0.34, true);
    this.addDevice("internet", "Internet", "hq", 0.55, 0.22, true, false);
    this.rebuildTopology();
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

    const earned = device.packetValue * device.level * this.networkEfficiency;
    if (earned <= 0) return 0;
    this.packets += earned;
    this.reputation += earned * 0.02;
    this.emit();
    return Math.max(1, Math.round(earned));
  }

  buy(kind: DeviceKind): boolean {
    if (kind === "site") return this.unlockNextSite();
    if (kind === "internet") return false;

    const cost = this.costFor(kind);
    if (this.packets < cost) return false;

    const site = this.nextPlacementSite();
    const placement = this.nextPlacementFor(site.id, kind);
    this.packets -= cost;
    this.addDevice(kind, this.nameFor(kind), site.id, placement.x, placement.y, true);
    this.rebuildTopology();
    this.updateMilestones();
    this.emit();
    return true;
  }

  upgrade(id: string): boolean {
    const device = this.devices.find((item) => item.id === id);
    if (!device) return false;

    const cost = this.upgradeCost(device);
    if (this.packets < cost) return false;

    this.packets -= cost;
    device.level += 1;
    device.throughput *= device.kind === "workstation" ? 1.55 : 1.36;
    device.packetValue += Math.ceil(device.packetValue * 0.25);
    device.routingCapacity = this.routingCapacityFor(device);
    device.maxLinks = this.maxLinksFor(device);
    this.rebuildTopology();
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

  attachDevice(deviceId: string, parentId: string): boolean {
    const device = this.devices.find((item) => item.id === deviceId && item.movable);
    const parent = this.devices.find((item) => item.id === parentId);
    if (!device || !parent || device.id === parent.id || !this.canAttach(device, parent) || !this.hasAvailablePortsForAttach(device, parent)) return false;

    device.parentId = parent.id;
    device.siteId = parent.siteId;
    this.rebuildTopology();
    this.emit();
    return true;
  }

  canAttachTo(deviceId: string, parentId: string): boolean {
    const device = this.devices.find((item) => item.id === deviceId && item.movable);
    const parent = this.devices.find((item) => item.id === parentId);
    return Boolean(device && parent && device.id !== parent.id && this.canAttach(device, parent) && this.hasAvailablePortsForAttach(device, parent));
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
    const parent = this.devices.find((item) => item.id === device.parentId);
    const connectedNames = connectedLinks.map((link) => {
      const otherId = link.fromId === id ? link.toId : link.fromId;
      return this.devices.find((item) => item.id === otherId)?.name ?? "Unknown";
    });

    // Find the minimum link capacity in the path from this device to the root (router/firewall/internet)
    let bottleneck = Infinity;
    // For workstations, try to find the path to the parent router or server
    if (device.kind === "workstation" && parent) {
      const path = this.pathBetween(device.id, parent.id);
      if (path && path.length > 1) {
        for (let i = 0; i < path.length - 1; i++) {
          const link = this.findLink(path[i], path[i + 1]);
          if (link) bottleneck = Math.min(bottleneck, link.capacity);
        }
      }
    }
    // If no path or not a workstation, use direct links
    if (!isFinite(bottleneck) && connectedLinks.length > 0) {
      bottleneck = Math.min(...connectedLinks.map(l => l.capacity));
    }
    if (!isFinite(bottleneck)) bottleneck = device.routingCapacity;

    // Clamp demand and routing to bottleneck
    const cappedDemand = Math.min(demandTraffic, bottleneck);
    const cappedRouting = Math.min(device.routingLoad, bottleneck);

    return {
      id: device.id,
      name: device.name,
      kind: device.kind,
      level: device.level,
      upgradeCost: this.upgradeCost(device),
      canUpgrade: this.packets >= this.upgradeCost(device),
      demandTraffic: cappedDemand,
      demandMinTraffic: Math.min(demandRange.min, bottleneck),
      demandMaxTraffic: Math.min(demandRange.max, bottleneck),
      producedTraffic,
      routedTraffic: cappedRouting,
      routingCapacity: device.routingCapacity,
      routingOverloaded: device.routingCapacity > 0 && device.routingLoad > device.routingCapacity,
      maxLinks: device.maxLinks,
      clickValue: activeTraffic > 0 ? device.packetValue * device.level * this.networkEfficiency : 0,
      connectedLinks: connectedLinks.length,
      overloadedLinks: connectedLinks.filter((link) => link.load > link.capacity).length,
      parentName: parent?.name,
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
    };
  }

  upgradeCost(device: Device): number {
    const step = Math.max(1, device.level);
    const tierCost = (step * (step + 1)) / 2;
    return Math.round((UPGRADE_STEP_BASE_COST[device.kind] ?? 0) * tierCost);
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
    return (["workstation", "switch", "router", "server", "firewall", "site"] as DeviceKind[]).map((kind) => ({
      id: kind,
      label: kind === "site" ? "Open Site" : `Add ${this.title(kind)}`,
      description: this.description(kind),
      cost: this.costFor(kind),
      enabled: this.packets >= this.costFor(kind) && this.canBuy(kind),
      visible: this.isVisible(kind),
    }));
  }

  private canBuy(kind: DeviceKind): boolean {
    if (kind === "site") return this.sites.some((site) => !site.unlocked);
    if (kind === "server") return this.devices.some((device) => device.kind === "switch") && this.canPlaceKind(kind);
    if (kind === "firewall") return this.devices.length >= 5 && this.canPlaceKind(kind);
    return this.canPlaceKind(kind);
  }

  private isVisible(kind: DeviceKind): boolean {
    if (kind === "server") return this.devices.length >= 4;
    if (kind === "firewall") return this.devices.length >= 5;
    if (kind === "site") return this.devices.length >= 7;
    return true;
  }

  private costFor(kind: DeviceKind): number {
    if (kind === "site") {
      const unlockedSites = this.sites.filter((site) => site.unlocked).length;
      return Math.round(DEVICE_COST.site * unlockedSites ** 1.8);
    }

    const owned = this.devices.filter((device) => device.kind === kind).length;
    return Math.round(DEVICE_COST[kind] * 1.52 ** owned);
  }

  private unlockNextSite(): boolean {
    const site = this.sites.find((item) => !item.unlocked);
    if (!site) return false;

    const cost = this.costFor("site");
    if (this.packets < cost) return false;

    this.packets -= cost;
    site.unlocked = true;
    this.addDevice("router", `${site.name} Edge`, site.id, site.x, site.y, true);
    this.rebuildTopology();
    this.milestones.unshift(`${site.name} online`);
    this.emit();
    return true;
  }

  private rebuildTopology(): void {
    const existing = new Map(this.links.map((link) => [this.linkKey(link.fromId, link.toId), link]));
    const planned = new Map<string, Link>();
    const linkCounts = new Map<string, number>();
    const deviceById = new Map(this.devices.map((device) => [device.id, device]));
    const plannedLinkExists = (fromId: string, toId: string) => planned.has(this.linkKey(fromId, toId));
    const hasPort = (deviceId: string) => {
      const device = deviceById.get(deviceId);
      if (!device || device.maxLinks <= 0) return true;
      return (linkCounts.get(deviceId) ?? 0) < device.maxLinks;
    };
    const add = (fromId?: string, toId?: string, baseCapacity = 8): boolean => {
      if (!fromId || !toId || fromId === toId) return false;
      const key = this.linkKey(fromId, toId);
      if (planned.has(key)) return true;
      if (!hasPort(fromId) || !hasPort(toId)) return false;
      const prior = existing.get(key);
      const link = prior ?? {
        id: `link-${this.nextLinkId++}`,
        fromId,
        toId,
        level: 1,
        baseCapacity,
        capacity: baseCapacity,
        load: 0,
      };
      link.baseCapacity = Math.max(link.baseCapacity, baseCapacity);
      link.capacity = this.capacityFor(link);
      planned.set(key, link);
      linkCounts.set(fromId, (linkCounts.get(fromId) ?? 0) + 1);
      linkCounts.set(toId, (linkCounts.get(toId) ?? 0) + 1);
      return true;
    };
    const unique = (devices: Array<Device | undefined>) => {
      const seen = new Set<string>();
      return devices.filter((device): device is Device => {
        if (!device || seen.has(device.id)) return false;
        seen.add(device.id);
        return true;
      });
    };
    const connectToFirst = (device: Device, parents: Array<Device | undefined>, baseCapacity: number) => {
      for (const parent of unique(parents)) {
        if (plannedLinkExists(device.id, parent.id)) return;
        if (this.canAttach(device, parent) && add(device.id, parent.id, baseCapacity)) return;
      }
    };

    for (const site of this.sites.filter((item) => item.unlocked)) {
      const siteDevices = this.devices.filter((device) => device.siteId === site.id && device.kind !== "internet");
      const routers = siteDevices.filter((device) => device.kind === "router");
      const router = routers[0];
      const switches = siteDevices.filter((device) => device.kind === "switch");
      const primarySwitch = switches[0];
      const firewall = siteDevices.find((device) => device.kind === "firewall");
      const internet = this.devices.find((device) => device.kind === "internet");

      switches.forEach((device) => connectToFirst(device, [this.preferredParent(device, ["switch", "router"]), router, primarySwitch], 14));
      siteDevices
        .filter((device) => device.kind === "firewall")
        .forEach((device) => connectToFirst(device, [this.preferredParent(device, ["router"]), router], 10));
      routers.slice(1).forEach((device) => connectToFirst(device, [this.preferredParent(device, ["router"]), router], 18));
      siteDevices
        .filter((device) => device.kind === "workstation")
        .forEach((device) => connectToFirst(device, [this.preferredParent(device, ["switch", "router"]), primarySwitch, ...switches, router], 4));
      siteDevices
        .filter((device) => device.kind === "server")
        .forEach((device) => connectToFirst(device, [this.preferredParent(device, ["switch", "router"]), primarySwitch, ...switches, router], 10));

      if (firewall && internet) {
        add(firewall.id, internet.id, 9);
      }
    }

    const hqRouter = this.primaryRouter("hq");
    this.sites.filter((site) => site.unlocked && site.id !== "hq").forEach((site) => {
      add(this.primaryRouter(site.id)?.id, hqRouter?.id, 16);
    });

    this.links = [...planned.values()];
    this.updateOnlineState();
    this.recalculateLinkLoads();
  }

  private recalculateLinkLoads(): void {
    this.links.forEach((link) => {
      link.load = 0;
    });
    this.devices.forEach((device) => {
      device.routingLoad = 0;
    });

    const routes = this.packetRoutes();
    // Track per-link and per-device loads for clamping
    const linkLoads = new Map<string, number>();
    const deviceLoads = new Map<string, number>();

    // First, sum up all route values as before
    routes.forEach((route) => {
      // For each device in the route, add the route value
      route.deviceIds.forEach((deviceId) => {
        deviceLoads.set(deviceId, (deviceLoads.get(deviceId) ?? 0) + route.value);
      });
      // For each link in the route, add the route value
      for (let index = 0; index < route.deviceIds.length - 1; index += 1) {
        const fromId = route.deviceIds[index];
        const toId = route.deviceIds[index + 1];
        const link = this.findLink(fromId, toId);
        if (link) {
          linkLoads.set(link.id, (linkLoads.get(link.id) ?? 0) + route.value);
        }
      }
    });

    // Clamp device loads to their routing capacity
    this.devices.forEach((device) => {
      if (device.routingCapacity > 0) {
        device.routingLoad = Math.min(deviceLoads.get(device.id) ?? 0, device.routingCapacity);
      } else {
        device.routingLoad = deviceLoads.get(device.id) ?? 0;
      }
    });
    // Clamp link loads to their capacity
    this.links.forEach((link) => {
      link.load = Math.min(linkLoads.get(link.id) ?? 0, link.capacity);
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

    const baseDemand = device.throughput * device.level;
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
    if (device.kind === "server") return device.throughput * device.level;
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

  private routingCapacityFor(device: Device): number {
    return Math.round(ROUTING_CAPACITY[device.kind] * device.level ** 1.6 * 10) / 10;
  }

  private maxLinksFor(device: Device): number {
    if (device.kind === "router") return BASE_MAX_LINKS.router + device.level - 1;
    if (device.kind === "switch") return BASE_MAX_LINKS.switch + (device.level - 1) * 3;
    return BASE_MAX_LINKS[device.kind];
  }

  private canPlaceKind(kind: DeviceKind): boolean {
    if (kind === "internet" || kind === "site") return false;

    const site = this.nextPlacementSite();
    const siteDevices = this.devices.filter((device) => device.siteId === site.id && device.kind !== "internet");
    const routers = siteDevices.filter((device) => device.kind === "router");
    const switches = siteDevices.filter((device) => device.kind === "switch");
    const possibleParents: Record<DeviceKind, Device[]> = {
      workstation: [...switches, ...routers],
      switch: [...switches, ...routers],
      router: routers,
      server: [...switches, ...routers],
      firewall: routers,
      internet: [],
      site: [],
    };

    if (kind === "switch") return possibleParents.switch.length > 0;
    return possibleParents[kind].some((parent) => this.hasFreePort(parent));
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
      router: { angle: 0, radius: 0.02 },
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

  private addDevice(kind: DeviceKind, name: string, siteId: string, x: number, y: number, online: boolean, movable = true): Device {
    const device = {
      id: `device-${this.nextId++}`,
      kind,
      name,
      siteId,
      x,
      y,
      throughput: DEVICE_OUTPUT[kind],
      packetValue: PACKET_VALUE[kind],
      level: 1,
      routingCapacity: ROUTING_CAPACITY[kind],
      routingLoad: 0,
      maxLinks: BASE_MAX_LINKS[kind],
      online,
      movable,
    };
    this.devices.push(device);
    return device;
  }

  private primaryRouter(siteId: string): Device | undefined {
    return this.devices.find((device) => device.siteId === siteId && device.kind === "router");
  }

  private preferredParent(device: Device, allowedKinds: DeviceKind[]): Device | undefined {
    const parent = this.devices.find((item) => item.id === device.parentId);
    if (parent && this.canAttach(device, parent) && allowedKinds.includes(parent.kind)) return parent;
    return undefined;
  }

  private canAttach(device: Device, parent: Device): boolean {
    if (parent.kind === "internet" || parent.kind === "site") return false;
    if (device.kind === "internet" || device.kind === "site") return false;
    if (device.kind === "router") return parent.kind === "router";
    if (device.kind === "switch") return parent.kind === "router" || parent.kind === "switch";
    if (device.kind === "workstation" || device.kind === "server") return parent.kind === "switch" || parent.kind === "router";
    if (device.kind === "firewall") return parent.kind === "router";
    return false;
  }

  private hasFreePort(device: Device): boolean {
    if (device.maxLinks <= 0) return true;
    const connectedLinks = this.links.filter((link) => link.fromId === device.id || link.toId === device.id);
    return connectedLinks.length < device.maxLinks;
  }

  private hasAvailablePortsForAttach(device: Device, parent: Device): boolean {
    const linkAlreadyExists = Boolean(this.findLink(device.id, parent.id));
    if (linkAlreadyExists) return true;

    const portAvailable = (target: Device) => {
      if (target.maxLinks <= 0) return true;
      const connectedLinks = this.links.filter((link) => link.fromId === target.id || link.toId === target.id);
      const replacingCurrentParent = target.id === device.id && connectedLinks.some((link) => {
        const otherId = link.fromId === device.id ? link.toId : link.fromId;
        return otherId === device.parentId;
      });
      return connectedLinks.length - (replacingCurrentParent ? 1 : 0) < target.maxLinks;
    };

    return portAvailable(device) && portAvailable(parent);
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

  private linkKey(fromId: string, toId: string): string {
    return [fromId, toId].sort().join(":");
  }

  private nameFor(kind: DeviceKind): string {
    const names: Record<DeviceKind, string[]> = {
      workstation: ["Helpdesk PC", "Monitoring Laptop", "Accounting PC"],
      switch: ["Access Switch", "PoE Switch", "Core Switch"],
      router: ["WAN Router", "Edge Router", "Transit Router"],
      server: ["File Server", "App Server", "Metrics Server"],
      firewall: ["Packet Filter", "Next-Gen Firewall", "VPN Gateway"],
      internet: ["Internet"],
      site: ["Remote Site"],
    };
    const owned = this.devices.filter((device) => device.kind === kind).length;
    return names[kind][owned % names[kind].length];
  }

  private title(kind: DeviceKind): string {
    return kind[0].toUpperCase() + kind.slice(1);
  }

  private description(kind: DeviceKind): string {
    const descriptions: Record<DeviceKind, string> = {
      workstation: "More users create more packets.",
      switch: "Adds many local ports for edge devices.",
      router: "Routes segments, but has few local ports.",
      server: "Produces local service traffic for users.",
      firewall: "Lets users reach the internet safely.",
      internet: "Produces external traffic for users.",
      site: "Expands the topology to another location.",
    };
    return descriptions[kind];
  }

  private updateMilestones(): void {
    const unlockedSites = this.sites.filter((site) => site.unlocked).length;
    const overloadedLinks = this.links.some((link) => link.load > link.capacity);
    const next = [
      this.devices.length >= 5 ? "Small office network" : "",
      this.devices.some((device) => device.kind === "server") ? "Services hosted in-house" : "",
      this.devices.some((device) => device.kind === "firewall") ? "Internet edge secured" : "",
      overloadedLinks ? "Traffic bottleneck detected" : "",
      unlockedSites >= 2 ? "Multi-site routing active" : "",
      unlockedSites >= 3 ? "Regional backbone online" : "",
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

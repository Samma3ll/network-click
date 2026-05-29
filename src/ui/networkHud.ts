import { DeviceKind, Link, NetworkGame, Purchase, Snapshot } from "../simulation/networkGame";

const formatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const rateFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});

export class NetworkHud {
  constructor(
    private readonly root: HTMLElement,
    private readonly network: NetworkGame,
  ) {
    this.root.addEventListener("click", (event) => this.handleClick(event));
    this.network.addEventListener("stats", () => this.updateStats());
  }

  render(): void {
    const snapshot = this.network.snapshot();
    const busyLinks = [...snapshot.links]
      .sort((a, b) => b.load / Math.max(0.1, b.capacity) - a.load / Math.max(0.1, a.capacity))
      .slice(0, 5);

    this.root.innerHTML = `
      <section class="status-panel">
        <div>
          <span class="label">Packets</span>
          <strong data-stat="packets">${formatter.format(snapshot.packets)}</strong>
        </div>
        <div>
          <span class="label">Traffic</span>
          <strong data-stat="rate">${rateFormatter.format(snapshot.packetsPerSecond)}/s</strong>
        </div>
        <div>
          <span class="label">Efficiency</span>
          <strong data-stat="efficiency">${rateFormatter.format(snapshot.networkEfficiency * 100)}%</strong>
        </div>
      </section>

      <section class="panel">
        <h2>Build</h2>
        <div class="actions">
          ${snapshot.purchases.filter((purchase) => purchase.visible).map((purchase) => this.purchaseButton(purchase)).join("")}
        </div>
      </section>

      <section class="panel">
        <h2>Links</h2>
        <div class="link-list">
          ${busyLinks.map((link) => this.linkUpgrade(link, snapshot)).join("")}
        </div>
      </section>

      <section class="panel">
        <h2>Network</h2>
        <div class="site-list">
          ${snapshot.sites.map((site) => `
            <div class="site ${site.unlocked ? "online" : ""}">
              <span>${site.name}</span>
              <b>${site.unlocked ? "online" : "locked"}</b>
            </div>
          `).join("")}
        </div>
      </section>

      <section class="panel">
        <h2>Milestones</h2>
        <ol class="milestones">
          ${snapshot.milestones.map((item) => `<li>${item}</li>`).join("")}
        </ol>
      </section>
    `;
  }

  private purchaseButton(purchase: Purchase): string {
    return `
      <button class="action" data-buy="${purchase.id}" ${purchase.enabled ? "" : "disabled"}>
        <span>
          <b>${purchase.label}</b>
          <small>${purchase.description}</small>
        </span>
        <strong>${formatter.format(purchase.cost)}</strong>
      </button>
    `;
  }

  private linkUpgrade(link: Link, snapshot: Snapshot): string {
    const cost = this.network.linkUpgradeCost(link);
    const from = snapshot.devices.find((device) => device.id === link.fromId);
    const to = snapshot.devices.find((device) => device.id === link.toId);
    const utilization = link.load / Math.max(0.1, link.capacity);
    const overloaded = utilization > 1;
    const label = `${from?.name ?? "Unknown"} -> ${to?.name ?? "Unknown"}`;

    return `
      <button class="link-upgrade ${overloaded ? "overloaded" : ""}" data-link-upgrade="${link.id}" ${snapshot.packets >= cost ? "" : "disabled"}>
        <span>
          <b>${label}</b>
          <small>${rateFormatter.format(link.load)}/${rateFormatter.format(link.capacity)} traffic - level ${link.level}</small>
        </span>
        <strong>${formatter.format(cost)}</strong>
      </button>
    `;
  }

  private handleClick(event: Event): void {
    const target = event.target as HTMLElement;
    const buyButton = target.closest<HTMLButtonElement>("[data-buy]");
    if (buyButton?.dataset.buy) {
      this.network.buy(buyButton.dataset.buy as DeviceKind);
      return;
    }

    const linkUpgradeButton = target.closest<HTMLButtonElement>("[data-link-upgrade]");
    if (linkUpgradeButton?.dataset.linkUpgrade) {
      this.network.upgradeLink(linkUpgradeButton.dataset.linkUpgrade);
    }
  }

  private updateStats(): void {
    const snapshot = this.network.snapshot();
    const packets = this.root.querySelector<HTMLElement>('[data-stat="packets"]');
    const rate = this.root.querySelector<HTMLElement>('[data-stat="rate"]');
    const efficiency = this.root.querySelector<HTMLElement>('[data-stat="efficiency"]');

    if (packets) packets.textContent = formatter.format(snapshot.packets);
    if (rate) rate.textContent = `${rateFormatter.format(snapshot.packetsPerSecond)}/s`;
    if (efficiency) efficiency.textContent = `${rateFormatter.format(snapshot.networkEfficiency * 100)}%`;

    snapshot.purchases.forEach((purchase) => {
      const button = this.root.querySelector<HTMLButtonElement>(`[data-buy="${purchase.id}"]`);
      if (button) button.disabled = !purchase.enabled;
    });

    snapshot.links.forEach((link) => {
      const button = this.root.querySelector<HTMLButtonElement>(`[data-link-upgrade="${link.id}"]`);
      if (button) button.disabled = snapshot.packets < this.network.linkUpgradeCost(link);
    });
  }
}

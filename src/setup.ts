export type PricingModel = "free" | "freemium" | "trial" | "paid";
export type Period = "once" | "month" | "year";
export type Slot = "taskbar" | "wallpaper";

export interface PriceOption {
  amount: number;
  /** ISO 4217 code of the currency the official page showed. Never converted. */
  currency: string;
  period: Period;
  note?: string;
}

export interface Pricing {
  model: PricingModel;
  /** First option is the one used in totals. */
  options?: PriceOption[];
  trialDays?: number;
  freeLacks?: string;
  /** False when the price could not be confirmed on the official page. */
  confirmed: boolean;
  /** YYYY-MM-DD, when `source` was last read. */
  lastChecked: string;
  /** The official page the price came from. */
  source: string;
  note?: string;
}

export interface Install {
  source: "winget" | "msstore";
  id: string;
  publisher: string;
  /** winget only: Rust refuses to install if the download comes from anywhere else. */
  urlPrefix?: string;
}

export interface App {
  id: string;
  name: string;
  category: string;
  summary: string;
  pricing: Pricing;
  homepage: string;
  /** Two apps with the same slot replace the same part of Windows. */
  slot?: Slot;
  /** Changes the taskbar or Explorer, so Windows updates can break it. */
  altersShell?: boolean;
  freeAlternatives?: string[];
  /** Missing when there is no official package; the app then links to the website. */
  install?: Install;
}

export type CostFilter = "all" | "free" | "costs";

export const MODEL_LABEL: Record<PricingModel, string> = {
  free: "Free",
  freemium: "Free and paid versions",
  trial: "Trial, then paid",
  paid: "Paid",
};

export const SLOT_LABEL: Record<Slot, string> = {
  taskbar: "the taskbar and Start menu",
  wallpaper: "your wallpaper",
};

const STALE_AFTER_DAYS = 90;

/** True when the user must eventually pay to keep using the app. */
export const mustPay = (app: App) =>
  app.pricing.model === "trial" || app.pricing.model === "paid";

export function formatPrice({ amount, currency, period }: PriceOption): string {
  // en-GB writes "US$" rather than "$", so dollars are never ambiguous.
  const money = new Intl.NumberFormat("en-GB", { style: "currency", currency })
    .format(amount)
    .replace(/\.00$/, "");
  return period === "once" ? `${money} once` : `${money} a ${period}`;
}

export function isStale(pricing: Pricing, today = new Date()): boolean {
  const age = today.getTime() - Date.parse(pricing.lastChecked);
  return age > STALE_AFTER_DAYS * 86_400_000;
}

export const filterApps = (apps: App[], cost: CostFilter) =>
  apps.filter((app) => cost === "all" || mustPay(app) === (cost === "costs"));

export interface Conflict {
  slot: Slot;
  apps: App[];
}

export function findConflicts(selected: App[]): Conflict[] {
  const bySlot = new Map<Slot, App[]>();
  for (const app of selected) {
    if (app.slot) bySlot.set(app.slot, [...(bySlot.get(app.slot) ?? []), app]);
  }
  return [...bySlot].filter(([, apps]) => apps.length > 1).map(([slot, apps]) => ({ slot, apps }));
}

/** Clashes involving something in the setup, counting apps already installed. */
export const setupConflicts = (selected: App[], installed: App[]) =>
  findConflicts([...new Set([...selected, ...installed])])
    .filter((conflict) => conflict.apps.some((app) => selected.includes(app)));

/** Clashes that adding `app` would cause with apps already chosen or installed. */
export const clashesWith = (app: App, others: App[]) =>
  app.slot ? others.filter((other) => other.id !== app.id && other.slot === app.slot) : [];

/** Free apps to suggest instead, best match first. */
export function freeAlternatives(app: App, apps: App[]): App[] {
  return (app.freeAlternatives ?? []).flatMap((id) => apps.find((other) => other.id === id) ?? []);
}

/**
 * Required cost only: optional upgrades to freemium apps are left out.
 * Each currency and billing period is its own line; nothing is converted.
 */
export function totals(selected: App[]) {
  const cost: PriceOption[] = [];
  const paying = selected.filter(mustPay);
  for (const app of paying) {
    const option = app.pricing.options?.[0];
    if (!option) continue;
    const line = cost.find((c) => c.currency === option.currency && c.period === option.period);
    if (line) line.amount += option.amount;
    else cost.push({ amount: option.amount, currency: option.currency, period: option.period });
  }
  return {
    free: selected.length - paying.length,
    paying: paying.length,
    cost,
    unconfirmed: paying.filter((app) => !app.pricing.confirmed || !app.pricing.options?.length),
  };
}

export const formatTotal = (cost: PriceOption[]) => cost.map(formatPrice).join(" + ") || "Nothing";
/**
 * Replace every app that costs money with a free alternative.
 * Avoids creating conflicts; an app with no usable alternative is kept.
 */
export function swapToFree(selectedIds: string[], apps: App[]): string[] {
  const byId = new Map(apps.map((app) => [app.id, app]));
  let result = [...selectedIds];
  for (const id of selectedIds) {
    const app = byId.get(id);
    if (!app || !mustPay(app)) continue;
    const others = result.filter((other) => other !== id);
    const replacement = (app.freeAlternatives ?? [])
      .map((alt) => byId.get(alt))
      .find((alt): alt is App => {
        if (!alt || mustPay(alt)) return false;
        return (
          others.includes(alt.id) ||
          !alt.slot ||
          !others.some((other) => {
            const o = byId.get(other);
            // A paid app in the same slot will be swapped out too.
            return o !== undefined && o.slot === alt.slot && !mustPay(o);
          })
        );
      });
    if (replacement) result = [...new Set([...others, replacement.id])];
  }
  return result;
}

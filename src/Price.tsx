import { type App, type PriceOption, formatPrice, isStale } from "./setup.ts";

export type OpenLink = (app: App, kind: "homepage" | "price") => void;

const LEAD = { free: "", freemium: "Free to use. Optional paid version: ", trial: "Free trial, then ", paid: "" };

export const describeOptions = (options: PriceOption[]) =>
  options.map((option) => formatPrice(option) + (option.note ? ` (${option.note})` : "")).join(" or ");

/** Caveats, where the price came from and when it was checked. */
export function PriceFacts({ app, onOpen }: { app: App; onOpen: OpenLink }) {
  const { pricing } = app;
  const stale = isStale(pricing);
  const checked = new Date(pricing.lastChecked).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" });
  return (
    <>
      {!pricing.confirmed && <p className="caution"><strong>Price not confirmed.</strong> Check the official page before you decide.</p>}
      {pricing.freeLacks && <p>Free version lacks: {pricing.freeLacks}.</p>}
      {pricing.note && <p>{pricing.note}.</p>}
      <p className={stale ? "caution" : undefined}>
        {stale && "This may be out of date. "}
        {pricing.confirmed ? "Price checked" : "Last tried"} {checked}.{" "}
        <button className="link" aria-label={`Official price page for ${app.name}`} onClick={() => onOpen(app, "price")}>See price page</button>
      </p>
    </>
  );
}

/** The whole price in a few lines, for dialogs. */
export function Price({ app, alternatives, onOpen }: { app: App; alternatives: App[]; onOpen: OpenLink }) {
  const { model, options } = app.pricing;
  return (
    <div className="cost">
      {model !== "free" && <p><strong>{LEAD[model]}{options ? describeOptions(options) : "price unknown"}</strong></p>}
      {alternatives.length > 0 && <p>Free instead: {alternatives.map((alt) => alt.name).join(" or ")}.</p>}
      <PriceFacts app={app} onOpen={onOpen} />
    </div>
  );
}

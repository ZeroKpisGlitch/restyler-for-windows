import { AppIcon, Picture } from "./Art.tsx";
import { describeOptions, type OpenLink, PriceFacts } from "./Price.tsx";
import { type App, type PricingModel, SLOT_LABEL, formatPrice } from "./setup.ts";

const HEADING: Record<PricingModel, string> = {
  free: "No cost",
  freemium: "Free and paid versions",
  trial: "Costs money after the trial",
  paid: "Costs money",
};

/** One app in full: what it changes, what it costs, what it clashes with and what's free instead. */
export function Detail({ app, setup, installed, clashes, alternatives, onToggle, onUseInstead, onOpen }: {
  app: App;
  setup: string[];
  installed: string[];
  clashes: App[];
  alternatives: App[];
  onToggle: (app: App) => void;
  onUseInstead: (app: App, alternative: App) => void;
  onOpen: OpenLink;
}) {
  const { pricing, install } = app;
  const [main, ...others] = pricing.options ?? [];
  const added = setup.includes(app.id);
  const free = pricing.model === "free" || pricing.model === "freemium";

  return (
    <article className="detail">
      <Picture app={app} />
      <header>
        <AppIcon app={app} />
        <div className="title">
          <h2>{app.name}</h2>
          <p>{app.summary}</p>
        </div>
        <div className="actions">
          <button aria-label={`${app.name} official page`} onClick={() => onOpen(app, "homepage")}>Official page</button>
          <button className={added ? undefined : "primary"} onClick={() => onToggle(app)}>{added ? "Remove from setup" : "Add to setup"}</button>
        </div>
      </header>

      {app.slot && clashes.length > 0 && (
        <p className="notice">
          <strong>Clashes with {clashes.map((other) => other.name + (installed.includes(other.id) ? " (installed)" : "")).join(", ")}.</strong>{" "}
          They all change {SLOT_LABEL[app.slot]}, so use only one.
        </p>
      )}

      <div className="facts">
        <section aria-labelledby="price-heading">
          <h3 id="price-heading" className={pricing.model}>{HEADING[pricing.model]}</h3>
          <p className="price">{free ? "Free" : main ? formatPrice(main) : "Price unknown"}</p>
          <div className="cost">
            {pricing.model === "freemium" && pricing.options && <p>Paid version: {describeOptions(pricing.options)}.</p>}
            {!free && main?.note && <p>For {main.note}{others.length > 0 && `, or ${describeOptions(others)}`}.</p>}
            <PriceFacts app={app} onOpen={onOpen} />
          </div>
          {installed.includes(app.id) && <p className="ok">Installed on this PC.</p>}
        </section>

        {alternatives.length > 0 ? (
          <section aria-labelledby="free-heading">
            <h3 id="free-heading" className="free">Free instead</h3>
            <ul className="alternatives">
              {alternatives.map((alt) => (
                <li key={alt.id}>
                  <AppIcon app={alt} />
                  <span><strong>{alt.name}</strong><br />{alt.summary}</span>
                  {setup.includes(alt.id) ? (
                    <span className="ok">Added</span>
                  ) : (
                    <button aria-label={`Use ${alt.name} instead`} onClick={() => onUseInstead(app, alt)}>Use this</button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section aria-labelledby="source-heading">
            <h3 id="source-heading">Where it comes from</h3>
            {install ? (
              <p>{install.publisher}, through {install.source === "winget" ? "winget" : "the Microsoft Store"}.</p>
            ) : (
              <p>The official website. ReStyleR can't install it for you.</p>
            )}
            {app.altersShell && <p className="cost">It changes the taskbar or Explorer, so you'll be offered a restore point before installing.</p>}
          </section>
        )}
      </div>
    </article>
  );
}

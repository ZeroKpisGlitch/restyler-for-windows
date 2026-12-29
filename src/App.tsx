import { useCallback, useEffect, useState } from "react";
import { AppIcon } from "./Art.tsx";
import catalogue from "./catalogue.json";
import { Detail } from "./Detail.tsx";
import { InstallDialog, PaidDialog, SetupDialog } from "./dialogs.tsx";
import logo from "./logo.svg";
import { installedApps, isDesktop, openLink } from "./native.ts";
import type { OpenLink } from "./Price.tsx";
import {
  type App as CatalogueApp, type CostFilter, type PricingModel,
  clashesWith, filterApps, formatTotal, freeAlternatives, mustPay, setupConflicts, swapToFree, totals,
} from "./setup.ts";
import { ThemePicker } from "./theme.tsx";

const apps = catalogue as CatalogueApp[];
const byId = new Map(apps.map((app) => [app.id, app]));
const categories = [...new Set(apps.map((app) => app.category))];
const costFilters: [CostFilter, string][] = [
  ["all", "All"],
  ["free", "Free to use"],
  ["costs", "Costs money"],
];
const SHORT_LABEL: Record<PricingModel, string> = { free: "Free", freemium: "Free + paid", trial: "Trial", paid: "Paid" };
const STORAGE_KEY = "restyle.setup";

const lookUp = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);

function loadSetup(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id) => byId.has(id)) : [];
  } catch {
    return [];
  }
}

type OpenDialog = { kind: "paid"; app: CatalogueApp } | { kind: "setup" } | { kind: "install"; app: CatalogueApp };

export default function App() {
  const [cost, setCost] = useState<CostFilter>("all");
  const [current, setCurrent] = useState(apps[0]);
  const [setup, setSetup] = useState<string[]>(loadSetup);
  const [installed, setInstalled] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<OpenDialog | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(setup));
    } catch {
      // The setup just won't be remembered next time.
    }
  }, [setup]);

  const refreshInstalled = useCallback(() => {
    if (!isDesktop) return;
    installedApps()
      .then(setInstalled)
      .catch((reason) => setError(`Couldn't check which apps are installed, so clash warnings only cover your setup. ${reason}`));
  }, []);
  useEffect(refreshInstalled, [refreshInstalled]);

  const visible = filterApps(apps, cost);
  const selected = lookUp(setup);
  const known = lookUp([...new Set([...setup, ...installed])]);
  const total = totals(selected);
  const conflicts = setupConflicts(selected, lookUp(installed));

  const add = (id: string) => setSetup((ids) => (ids.includes(id) ? ids : [...ids, id]));
  const remove = (id: string) => setSetup((ids) => ids.filter((other) => other !== id));
  const toggle = (app: CatalogueApp) => {
    if (setup.includes(app.id)) remove(app.id);
    else if (mustPay(app)) setDialog({ kind: "paid", app });
    else add(app.id);
  };
  const useInstead = (app: CatalogueApp, alternative: CatalogueApp) => {
    remove(app.id);
    add(alternative.id);
    setCurrent(alternative);
  };
  const open: OpenLink = (app, kind) => {
    setError("");
    openLink(app, kind).catch((reason) => setError(`Couldn't open ${app.name}'s page: ${reason}`));
  };

  return (
    <div className="layout">
      <nav aria-label="Apps">
        <h1><img src={logo} alt="" />ReStyleR</h1>
        <div className="segments" role="group" aria-label="Cost">
          {costFilters.map(([value, label]) => (
            <button key={value} aria-pressed={cost === value} onClick={() => setCost(value)}>{label}</button>
          ))}
        </div>
        <div className="list">
          {categories.map((category) => {
            const group = visible.filter((app) => app.category === category);
            return group.length > 0 && (
              <section key={category} aria-label={category}>
                <h2>{category}</h2>
                <ul>
                  {group.map((app) => (
                    <li key={app.id}>
                      <button aria-current={app === current} onClick={() => setCurrent(app)}>
                        <AppIcon app={app} />
                        <span className="name">
                          {app.name}
                          {(installed.includes(app.id) || setup.includes(app.id)) && (
                            <small>{installed.includes(app.id) ? "Installed" : "In your setup"}</small>
                          )}
                        </span>
                        <span className={`tag ${app.pricing.model}`}>{SHORT_LABEL[app.pricing.model]}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <ThemePicker />
      </nav>

      <main>
        {error && <p className="error" role="alert">{error}</p>}
        <Detail
          key={current.id}
          app={current}
          setup={setup}
          installed={installed}
          clashes={clashesWith(current, known)}
          alternatives={freeAlternatives(current, apps)}
          onToggle={toggle}
          onUseInstead={useInstead}
          onOpen={open}
        />
      </main>

      <aside aria-label="Your setup">
        <div className="chosen">
          <strong>Your setup</strong>
          <span>{selected.map((app) => app.name).join(", ") || "Nothing added yet"}</span>
        </div>
        {conflicts.length > 0 && <span className="caution">Some of these clash</span>}
        {selected.length > 0 && (
          <span className="to-pay">
            {total.paying === 0 ? "Nothing to pay" : `To pay: ${total.cost.length ? formatTotal(total.cost) : "price unknown"}`}
          </span>
        )}
        <button className="primary" disabled={selected.length === 0} onClick={() => setDialog({ kind: "setup" })}>Review and install</button>
      </aside>

      {dialog?.kind === "paid" && (
        <PaidDialog
          app={dialog.app}
          alternatives={freeAlternatives(dialog.app, apps)}
          clashes={clashesWith(dialog.app, known)}
          installed={installed}
          onOpen={open}
          onAdd={() => { add(dialog.app.id); setDialog(null); }}
          onUseInstead={(alternative) => { useInstead(dialog.app, alternative); setDialog(null); }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "setup" && (
        <SetupDialog
          selected={selected}
          installed={installed}
          total={total}
          conflicts={conflicts}
          onRemove={remove}
          onInstall={(app) => setDialog({ kind: "install", app })}
          onSwap={() => setSetup((ids) => swapToFree(ids, apps))}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "install" && (
        <InstallDialog
          app={dialog.app}
          alternatives={freeAlternatives(dialog.app, apps)}
          clashes={clashesWith(dialog.app, known)}
          installed={installed}
          onOpen={open}
          onInstalled={refreshInstalled}
          onClose={() => setDialog({ kind: "setup" })}
        />
      )}
    </div>
  );
}

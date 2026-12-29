import { type ReactNode, useEffect, useRef, useState } from "react";
import { type RestoreResult, createRestorePoint, installApp, isDesktop, openSystemProtection } from "./native.ts";
import { AppIcon } from "./Art.tsx";
import { type OpenLink, Price } from "./Price.tsx";
import { type App, type Conflict, SLOT_LABEL, formatPrice, formatTotal, mustPay, type totals } from "./setup.ts";

function Modal({ title, busy = false, onClose, children }: {
  title: string;
  /** Keeps the dialog open while something is running. */
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  // Chromium closes on a second Escape even when cancelled, so block the key itself.
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onKeyDown={(event) => { if (busy && event.key === "Escape") event.preventDefault(); }}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    >
      <h2 id="dialog-title">{title}</h2>
      {children}
    </dialog>
  );
}

function ClashWarning({ app, clashes, installed }: { app: App; clashes: App[]; installed: string[] }) {
  if (!app.slot || clashes.length === 0) return null;
  const names = clashes.map((other) => other.name + (installed.includes(other.id) ? " (installed)" : ""));
  return (
    <p className="notice">
      <strong>Clashes with {names.join(", ")}.</strong> They all change {SLOT_LABEL[app.slot]}, so use only one.
    </p>
  );
}

/** Shown before a paid app joins the setup. */
export function PaidDialog({ app, alternatives, clashes, installed, onOpen, onAdd, onUseInstead, onClose }: {
  app: App;
  alternatives: App[];
  clashes: App[];
  installed: string[];
  onOpen: OpenLink;
  onAdd: () => void;
  onUseInstead: (alternative: App) => void;
  onClose: () => void;
}) {
  return (
    <Modal title={`${app.name} costs money`} onClose={onClose}>
      <p>
        {app.pricing.model === "trial"
          ? "You can try it first, but there's no free version to keep using."
          : "There's no free version or trial listed."}
      </p>
      <Price app={app} alternatives={[]} onOpen={onOpen} />
      <ClashWarning app={app} clashes={clashes} installed={installed} />
      {alternatives.length > 0 && (
        <>
          <h3>Free instead</h3>
          <ul className="alternatives">
            {alternatives.map((alt) => (
              <li key={alt.id}>
                <AppIcon app={alt} />
                <span><strong>{alt.name}</strong><br />{alt.summary}</span>
                <button className="primary" aria-label={`Use ${alt.name} instead`} onClick={() => onUseInstead(alt)}>Use this</button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="dialog-actions">
        <button onClick={onClose}>Cancel</button>
        <button onClick={onAdd}>Add {app.name} anyway</button>
      </div>
    </Modal>
  );
}

function amountFor(app: App): string {
  if (!mustPay(app)) return "Free";
  const option = app.pricing.options?.[0];
  return option ? formatPrice(option) : "Price unknown";
}

/** Everything chosen so far: what it costs, what clashes, and an install button for each app. */
export function SetupDialog({ selected, installed, total, conflicts, onRemove, onInstall, onSwap, onClose }: {
  selected: App[];
  installed: string[];
  total: ReturnType<typeof totals>;
  conflicts: Conflict[];
  onRemove: (id: string) => void;
  onInstall: (app: App) => void;
  onSwap: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title="Your setup" onClose={onClose}>
      {selected.length === 0 && <p>Nothing here yet. Add an app from the list.</p>}
      <ul className="setup">
        {selected.map((app) => (
          <li key={app.id}>
            <AppIcon app={app} />
            <span className="name">{app.name}<small>{amountFor(app)}</small></span>
            <button className="remove" aria-label={`Remove ${app.name} from setup`} onClick={() => onRemove(app.id)}>Remove</button>
            {installed.includes(app.id) ? (
              <span className="ok">Installed</span>
            ) : (
              <button aria-label={`${app.install ? "Install" : "Get"} ${app.name}`} onClick={() => onInstall(app)}>{app.install ? "Install…" : "Get…"}</button>
            )}
          </li>
        ))}
      </ul>
      {selected.length > 0 && (
        <>
          <p className="total"><span>To pay</span><span>{formatTotal(total.cost)}</span></p>
          <p className="small">{total.free} free to use, {total.paying} you'd pay for. Tax and regional prices may differ.</p>
        </>
      )}
      {total.unconfirmed.length > 0 && (
        <p className="notice"><strong>Total may be wrong.</strong> Price not confirmed for {total.unconfirmed.map((app) => app.name).join(", ")}.</p>
      )}
      {conflicts.map(({ slot, apps }) => (
        <p key={slot} className="notice">
          <strong>These clash. Pick one.</strong> They all change {SLOT_LABEL[slot]}:{" "}
          {apps.map((app) => app.name + (installed.includes(app.id) ? " (installed)" : "")).join(", ")}.
        </p>
      ))}
      <div className="dialog-actions">
        {total.paying > 0 && <button onClick={onSwap}>Swap to free apps</button>}
        <button className="primary" onClick={onClose}>Done</button>
      </div>
    </Modal>
  );
}

const RESTORE_MESSAGE: Record<RestoreResult, string> = {
  created: "Restore point created.",
  recent: "Windows skipped this one because it already made a restore point recently. You can use that one.",
  disabled: "System Protection is turned off, so Windows can't make restore points. Turn it on for your Windows drive, then try again.",
  cancelled: "No restore point was made, because the administrator prompt was declined.",
  failed: "Windows couldn't make a restore point. System Protection may be turned off for your Windows drive.",
};

export function InstallDialog({ app, alternatives, clashes, installed, onOpen, onInstalled, onClose }: {
  app: App;
  alternatives: App[];
  clashes: App[];
  installed: string[];
  onOpen: OpenLink;
  onInstalled: () => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState<"restore" | "install" | null>(null);
  const [restore, setRestore] = useState<RestoreResult | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const { install } = app;
  const protectedNow = restore === "created" || restore === "recent";
  const withoutRestore = app.altersShell && !protectedNow ? " without a restore point" : "";

  const run = async (kind: "restore" | "install", action: () => Promise<void>) => {
    setBusy(kind);
    setError("");
    try {
      await action();
    } catch (reason) {
      setError(String(reason));
    } finally {
      setBusy(null);
    }
  };

  const makeRestorePoint = () => run("restore", async () => setRestore(await createRestorePoint()));
  const startInstall = () =>
    run("install", async () => {
      const result = await installApp(app);
      setDone(result === "installed" ? `${app.name} is installed.` : `${app.name} was already installed.`);
      onInstalled();
    });

  if (done) {
    return (
      <Modal title={done} onClose={onClose}>
        <p>To remove it later, use Settings &gt; Apps &gt; Installed apps.</p>
        <div className="dialog-actions"><button className="primary" onClick={onClose}>Done</button></div>
      </Modal>
    );
  }

  return (
    <Modal title={`${install ? "Install" : "Get"} ${app.name}`} busy={busy !== null} onClose={onClose}>
      {!install && <p>There's no official package ReStyleR can install, so this opens the official website.</p>}
      {install?.source === "winget" && (
        <p>
          Installs with winget, from {install.publisher}'s own download address:{" "}
          <span className="address">{install.urlPrefix}</span>
        </p>
      )}
      {install?.source === "msstore" && <p>Installs from the Microsoft Store. Publisher: {install.publisher}</p>}
      {mustPay(app) && (
        <div className="notice">
          <strong>This app costs money.</strong>
          <Price app={app} alternatives={alternatives} onOpen={onOpen} />
        </div>
      )}
      <ClashWarning app={app} clashes={clashes} installed={installed} />

      {app.altersShell && (
        <section className="restore">
          <h3>Make a restore point first</h3>
          <p>{app.name} changes the taskbar or Explorer. A restore point lets you undo that if something breaks. Windows will ask for administrator permission.</p>
          {restore && <p role="status" className={protectedNow ? "ok" : "caution"}>{RESTORE_MESSAGE[restore]}</p>}
          {!protectedNow && (
            <button className="primary" disabled={!isDesktop || busy !== null} onClick={makeRestorePoint}>
              {busy === "restore" ? "Creating…" : restore ? "Try again" : "Create restore point"}
            </button>
          )}
          {(restore === "disabled" || restore === "failed") && (
            <button className="link" onClick={() => openSystemProtection().catch((reason) => setError(String(reason)))}>
              Open System Protection
            </button>
          )}
        </section>
      )}

      {install && <p className="small">Installing accepts {app.name}'s licence terms, which are on its website. Windows may ask for permission.</p>}
      {!isDesktop && <p className="small">Installing only works in the desktop app.</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <div className="dialog-actions">
        <button disabled={busy !== null} onClick={onClose}>Cancel</button>
        {install ? (
          <button className={withoutRestore ? undefined : "primary"} disabled={!isDesktop || busy !== null} onClick={startInstall}>
            {busy === "install" ? "Installing…" : `Install${withoutRestore}`}
          </button>
        ) : (
          <button className={withoutRestore ? undefined : "primary"} disabled={busy !== null} onClick={() => { onOpen(app, "homepage"); onClose(); }}>
            Open website{withoutRestore}
          </button>
        )}
      </div>
    </Modal>
  );
}

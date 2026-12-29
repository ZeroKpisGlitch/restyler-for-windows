import { invoke, isTauri } from "@tauri-apps/api/core";
import type { App } from "./setup.ts";

/** False in a plain browser (`npm run dev`), where nothing can be installed. */
export const isDesktop = isTauri();

export type RestoreResult = "created" | "recent" | "disabled" | "cancelled" | "failed";
export type InstallResult = "installed" | "already-installed";

// Every call sends only an app ID. Rust looks up addresses and package IDs in its own catalogue.

export async function openLink(app: App, kind: "homepage" | "price"): Promise<void> {
  if (isDesktop) return invoke("open_link", { id: app.id, kind });
  window.open(kind === "price" ? app.pricing.source : app.homepage, "_blank", "noopener");
}

/** Catalogue IDs of the apps winget can see on this PC. */
export const installedApps = () => invoke<string[]>("installed_apps");

export const installApp = (app: App) => invoke<InstallResult>("install_app", { id: app.id });

export const createRestorePoint = () => invoke<RestoreResult>("create_restore_point");

export const openSystemProtection = () => invoke<void>("open_system_protection");

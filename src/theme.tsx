import { getCurrentWindow } from "@tauri-apps/api/window";
import { useState } from "react";
import { isDesktop } from "./native.ts";

const THEMES = ["system", "light", "dark"] as const;
type Theme = (typeof THEMES)[number];
const LABEL: Record<Theme, string> = { system: "Match Windows", light: "Light", dark: "Dark" };
const STORAGE_KEY = "restyle.theme";

function savedTheme(): Theme {
  try {
    return THEMES.find((theme) => theme === localStorage.getItem(STORAGE_KEY)) ?? "system";
  } catch {
    return "system";
  }
}

function applyTheme(theme: Theme) {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  // The title bar belongs to Windows, so it is told separately. The page is right either way.
  if (isDesktop) getCurrentWindow().setTheme(theme === "system" ? null : theme).catch(() => {});
}

/** Called before the first paint, so a saved theme doesn't flash. */
export const applySavedTheme = () => applyTheme(savedTheme());

export function ThemePicker() {
  const [theme, setTheme] = useState(savedTheme);
  const choose = (next: Theme) => {
    setTheme(next);
    applyTheme(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The choice just won't be remembered next time.
    }
  };
  return (
    <label className="theme">
      Theme
      <select value={theme} onChange={(event) => choose(event.target.value as Theme)}>
        {THEMES.map((name) => <option key={name} value={name}>{LABEL[name]}</option>)}
      </select>
    </label>
  );
}

import { useEffect, useState } from "react";
import type { ThemePreference, createThemeStore } from "./theme-store.ts";

export function useThemePreference({
  changedEvent,
  getStoredTheme,
}: ReturnType<typeof createThemeStore>): ThemePreference {
  const [theme, setTheme] = useState<ThemePreference>(() => getStoredTheme());

  useEffect(() => {
    function handleThemeChanged(event: Event) {
      const detail = (event as CustomEvent<{ theme?: ThemePreference }>).detail;
      if (detail?.theme) {
        setTheme(detail.theme);
      }
    }

    window.addEventListener(changedEvent, handleThemeChanged);
    return () => {
      window.removeEventListener(changedEvent, handleThemeChanged);
    };
  }, [changedEvent]);

  return theme;
}

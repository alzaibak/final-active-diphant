import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Moon, Sun } from "lucide-react";

type Theme = "dark" | "light";

// The <html> class is the single source of truth for the theme.
// The inline script in index.html sets it before the first paint (dark by default).
const THEME_EVENT = "diphant:theme";

const getDomTheme = (): Theme =>
  document.documentElement.classList.contains("light") ? "light" : "dark";

const applyDomTheme = (theme: Theme) => {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.classList.toggle("light", theme === "light");
};

const saveTheme = (theme: Theme) => {
  try {
    window.localStorage.setItem("theme", theme);
  } catch {
    // Storage can be blocked: the theme still applies for this visit.
  }
};

export default function ThemeToggle() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<Theme>(getDomTheme);

  useEffect(() => {
    const sync = () => setTheme(getDomTheme());
    // Another tab changed the theme.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== "theme" && event.key !== null) return;
      applyDomTheme(event.newValue === "light" ? "light" : "dark");
      sync();
    };

    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener("storage", onStorage);
    sync();
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const isDark = theme === "dark";
  const label = isDark ? t("nav.themeToLight") : t("nav.themeToDark");

  const toggle = () => {
    const next: Theme = getDomTheme() === "dark" ? "light" : "dark";
    applyDomTheme(next);
    saveTheme(next);
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="flex items-center justify-center w-9 h-9 rounded-lg bg-secondary/80 hover:bg-secondary text-foreground transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-primary" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4 text-primary" aria-hidden="true" />
      )}
    </button>
  );
}

import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

// Build internal links with the language prefix and a trailing slash, so they
// point straight to the canonical URL (no 301 redirect from the server).
export const useLocalizedPath = () => {
  const location = useLocation();
  const { i18n } = useTranslation();
  const currentLang = location.pathname.split("/")[1] || i18n.language;

  const getLocalizedPath = (path: string) => {
    if (path.startsWith("/#")) return `/${currentLang}${path}`;
    if (path.startsWith(`/${currentLang}/`) || path === `/${currentLang}/`) return path;
    let clean = path.startsWith("/") ? path : `/${path}`;
    if (!clean.endsWith("/")) clean += "/";
    return `/${currentLang}${clean}`;
  };

  return getLocalizedPath;
};

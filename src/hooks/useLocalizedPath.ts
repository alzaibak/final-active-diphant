import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

export const useLocalizedPath = () => {
  const location = useLocation();
  const { i18n } = useTranslation();
  const currentLang = location.pathname.split("/")[1] || i18n.language;

  const getLocalizedPath = (path: string) => {
    if (path.startsWith(`/${currentLang}`)) return path;
    if (path.startsWith("/#")) return `/${currentLang}${path}`;
    return `/${currentLang}${path}`;
  };

  return getLocalizedPath;
};
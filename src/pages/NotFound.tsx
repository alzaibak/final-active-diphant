import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Home } from "lucide-react";
import { Button } from "../components/ui/button";
import { useLocalizedPath } from "../hooks/useLocalizedPath";

const NotFound = () => {
  const { t } = useTranslation();
  const getLocalizedPath = useLocalizedPath();

  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4 pt-20">
      <div className="text-center max-w-lg">
        <p className="text-7xl md:text-8xl font-extrabold text-primary mb-4">404</p>
        <h1 className="heading-lg mb-4">{t("notFound.title")}</h1>
        <p className="body-md text-muted-foreground mb-8">{t("notFound.description")}</p>
        <Button variant="hero" size="lg" asChild>
          <Link to={getLocalizedPath("/")} className="gap-2">
            <Home className="w-5 h-5" aria-hidden="true" />
            {t("notFound.backHome")}
          </Link>
        </Button>
      </div>
    </main>
  );
};

export default NotFound;

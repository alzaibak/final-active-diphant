import { useState } from "react";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import { Button } from "../components/ui/button";
import { Link, useLocation } from "react-router-dom";
import LanguageSwitcher from "./LanguageSwitcher";
import ThemeToggle from "./ThemeToggle";

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const { t, i18n } = useTranslation();
  const location = useLocation();

  // Extract current language from URL (e.g., "en" from "/en/projects")
  const currentLang = location.pathname.split("/")[1] || i18n.language;

  const getLocalizedPath = (path: string) => {
    if (path.startsWith(`/${currentLang}`)) return path;
    if (path.startsWith("/#")) return `/${currentLang}${path}`;
    return `/${currentLang}${path}`;
  };

  const navLinks = [
    { name: t("nav.home"), href: "/" },
    { name: t("nav.services"), href: "/services" },
    { name: t("nav.about"), href: "/#about" },
    { name: t("nav.projects"), href: "/projects" },
    { name: t("nav.team"), href: "/team" },
    { name: t("nav.contact"), href: "/contact" },
  ];

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="fixed top-0 left-0 right-0 z-50 glass"
    >
      <div className="section-container">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link
            to={getLocalizedPath("/")}
            className="text-2xl font-bold text-foreground"
          >
            <span className="text-primary">Di</span>phant
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                to={getLocalizedPath(link.href)}
                className="text-muted-foreground hover:text-foreground transition-colors duration-300 link-underline"
              >
                {link.name}
              </Link>
            ))}
          </div>

          {/* Right Side (desktop) */}
          <div className="hidden md:flex items-center gap-3">
            <LanguageSwitcher />
            <ThemeToggle />
            <Button variant="hero" size="default" asChild>
              <Link to={getLocalizedPath("/contact")}>
                {t("nav.getQuote")}
              </Link>
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex items-center gap-2 md:hidden">
            <LanguageSwitcher />
            <ThemeToggle />
            <button
              onClick={() => setIsOpen(!isOpen)}
              aria-label={isOpen ? t("nav.closeMenu") : t("nav.openMenu")}
              aria-expanded={isOpen}
              aria-controls="mobile-nav-menu"
              className="p-2 text-foreground"
            >
              {isOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            id="mobile-nav-menu"
            className="md:hidden glass border-t border-border"
          >
            <div className="section-container py-6 flex flex-col gap-4">
              {navLinks.map((link, index) => (
                <motion.div
                  key={link.name}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Link
                    to={getLocalizedPath(link.href)}
                    onClick={() => setIsOpen(false)}
                    className="text-lg text-muted-foreground hover:text-foreground transition-colors py-2 block"
                  >
                    {link.name}
                  </Link>
                </motion.div>
              ))}
              <Button variant="hero" size="lg" className="mt-4" asChild>
                <Link
                  to={getLocalizedPath("/contact")}
                  onClick={() => setIsOpen(false)}
                >
                  {t("nav.getQuote")}
                </Link>
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}
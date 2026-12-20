import { motion } from "framer-motion";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, Filter } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import Footer from "../components/Footer";
import PageHero from "../components/PageHero";
import { Button } from "../components/ui/button";
import { allProjects, categoryKeys } from "../data/allProjects";

export default function Projects() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const lang = i18n.language as 'en' | 'fr' | 'ar';
  const [activeCategory, setActiveCategory] = useState("all");

  // Helper to get current language from URL (ensures consistency)
  const currentLang = location.pathname.split("/")[1] || lang;

  // Helper to build a language‑prefixed path
  const getLocalizedPath = (path: string) => {
    if (path.startsWith(`/${currentLang}`)) return path;
    if (path.startsWith("/#")) return `/${currentLang}${path}`;
    return `/${currentLang}${path}`;
  };

  // Get localized text helper
  const getText = (obj: { en: string; fr: string; ar: string }) => obj[lang] || obj.en;

  const filteredProjects = activeCategory === "all"
    ? allProjects
    : allProjects.filter(p => p.categoryKey === activeCategory);

  return (
    <div className="min-h-screen bg-background">

      {/* Hero Section */}
      <PageHero
        badge={t("works.label")}
        title={t("works.pageTitle")}
        subtitle={t("works.pageSubtitle")}
        showBackLink
        backTo={getLocalizedPath("/")}
        backLabel={t("works.backToHome")}
      />

      {/* Filter Section */}
      <section className="py-4 border-b border-border sticky top-16 md:top-20 bg-background/80 backdrop-blur-lg z-40">
        <div className="section-container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="flex items-center gap-4 overflow-x-auto pb-2 scrollbar-hide"
          >
            <Filter className="w-5 h-5 text-muted-foreground flex-shrink-0" aria-hidden="true" />
            {categoryKeys.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveCategory(key)}
                aria-pressed={activeCategory === key}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors duration-300 ${
                  activeCategory === key
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground hover:bg-muted"
                }`}
              >
                {t(`categories.${key}`)}
              </button>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Projects Gallery */}
      <section className="section-padding">
        <div className="section-container">
          <motion.div layout className="grid md:grid-cols-2 gap-6">
            {filteredProjects.map((project, index) => (
              <motion.article
                key={project.id}
                layout
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.05 }}
                className="group relative h-full"
              >
                <Link
                  to={getLocalizedPath(`/projects/${project.id}`)}
                  className="flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card card-hover"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-secondary">
                    <img
                      src={project.images[0]}
                      alt={getText(project.title)}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-left-top transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="absolute top-4 start-4 px-3 py-1 text-xs rounded-full bg-primary/90 text-primary-foreground font-medium">
                      {getText(project.category)}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-6">
                    <h3 className="text-xl font-semibold text-foreground mb-2 group-hover:text-primary transition-colors duration-300">
                      {getText(project.title)}
                    </h3>
                    <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                      {getText(project.description)}
                    </p>

                    <div className="mt-auto flex items-center justify-between pt-4 border-t border-border/50">
                      <div className="flex flex-wrap gap-2">
                        {project.tags.slice(0, 2).map((tag) => (
                          <span key={tag} className="px-2 py-1 text-xs rounded-full bg-secondary text-secondary-foreground">
                            {tag}
                          </span>
                        ))}
                      </div>

                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                        <ArrowUpRight className="w-5 h-5 rtl:-scale-x-100" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.article>
            ))}
          </motion.div>

          {filteredProjects.length === 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-16">
              <p className="text-muted-foreground text-lg">{t("works.noProjects")}</p>
            </motion.div>
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="section-padding border-t border-border">
        <div className="section-container">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center max-w-2xl mx-auto"
          >
            <h2 className="heading-lg mb-6">{t("works.ctaTitle")}</h2>
            <p className="body-md mb-8">{t("works.ctaSubtitle")}</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button variant="hero" size="lg" asChild>
                <Link to={getLocalizedPath("/contact")}>{t("works.contactUs")}</Link>
              </Button>
              <Button variant="heroOutline" size="lg" asChild>
                <Link to={getLocalizedPath("/")}>{t("works.backHome")}</Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

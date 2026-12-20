import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import { useLocalizedPath } from "../hooks/useLocalizedPath";
import meditenderShot from "../images/hero/meditender.jpg";
import storiesShot from "../images/hero/stories.jpg";

export default function Hero() {
  const { t, i18n } = useTranslation();
  const getLocalizedPath = useLocalizedPath();
  const [currentTextIndex, setCurrentTextIndex] = useState(0);
  const [displayText, setDisplayText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const typewriterTexts = t("hero.typewriter", { returnObjects: true }) as string[];

  useEffect(() => {
    const currentFullText = typewriterTexts[currentTextIndex];
    const timeout = setTimeout(() => {
      if (!isDeleting) {
        if (displayText.length < currentFullText.length) {
          setDisplayText(currentFullText.slice(0, displayText.length + 1));
        } else {
          setTimeout(() => setIsDeleting(true), 2000);
        }
      } else {
        if (displayText.length > 0) {
          setDisplayText(displayText.slice(0, -1));
        } else {
          setIsDeleting(false);
          setCurrentTextIndex((prev) => (prev + 1) % typewriterTexts.length);
        }
      }
    }, isDeleting ? 50 : 100);

    return () => clearTimeout(timeout);
  }, [displayText, isDeleting, currentTextIndex, typewriterTexts]);

  // Reset typewriter when language changes
  useEffect(() => {
    setDisplayText("");
    setCurrentTextIndex(0);
    setIsDeleting(false);
  }, [i18n.language]);

  return (
    <section
      id="hero"
      className="relative min-h-screen flex items-center overflow-hidden bg-hero-gradient pt-24 pb-24 md:pt-28 md:pb-20"
    >
      {/* Background Glow Effects */}
      <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.5, 0.3],
          }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-1/4 start-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl"
        />
        <motion.div
          animate={{
            scale: [1.2, 1, 1.2],
            opacity: [0.2, 0.4, 0.2],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
          className="absolute bottom-1/4 end-1/4 w-80 h-80 bg-accent/20 rounded-full blur-3xl"
        />
      </div>

      {/* Grid Pattern */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `linear-gradient(hsl(var(--foreground)) 1px, transparent 1px),
                           linear-gradient(90deg, hsl(var(--foreground)) 1px, transparent 1px)`,
          backgroundSize: "60px 60px",
        }}
      />

      <div className="section-container relative z-10 w-full">
        <div className="grid xl:grid-cols-[1.04fr_.96fr] items-center gap-12 xl:gap-16">
          {/* Copy */}
          <div className="text-center xl:text-start">
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass mb-6 md:mb-8"
            >
              <Sparkles className="w-4 h-4 text-primary" aria-hidden="true" />
              <span className="text-sm text-muted-foreground">{t("hero.badge")}</span>
            </motion.div>

            {/* Main Heading */}
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1 }}
              className="heading-xl mb-6"
            >
              <span className="text-foreground">{t("hero.title1")}</span>
            </motion.h1>

            {/* Subtitle */}
            <motion.p
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2 }}
              className="body-lg mb-4"
            >
              {t("hero.subtitle")}
            </motion.p>

            {/* Typewriter */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.3 }}
              className="min-h-[3.25rem] md:min-h-[3.75rem] flex items-center justify-center xl:justify-start mb-8 md:mb-10"
            >
              <span className="text-2xl md:text-4xl font-bold text-primary typewriter-cursor">
                {displayText}
              </span>
            </motion.div>

            {/* CTA Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.4 }}
              className="flex flex-col sm:flex-row gap-4 justify-center xl:justify-start"
            >
              <Button variant="hero" size="xl" asChild>
                <Link to={getLocalizedPath("/contact")}>{t("hero.cta1")}</Link>
              </Button>
              <Button variant="heroOutline" size="xl" asChild>
                <Link to={getLocalizedPath("/services")}>{t("hero.cta2")}</Link>
              </Button>
            </motion.div>
          </div>

          {/* Project showcase */}
          <motion.figure
            initial={{ opacity: 0, y: 30, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.25 }}
            className="relative mx-auto w-full max-w-xl m-0"
          >
            <div className="relative pb-10 sm:pb-12">
              <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-[0_30px_60px_-32px_rgba(0,0,0,0.55)]">
                <img
                  src={meditenderShot}
                  alt={t("hero.showcase.mainAlt")}
                  width={1400}
                  height={790}
                  className="aspect-[16/10] w-full object-cover object-left-top"
                />
              </div>

              <div className="absolute bottom-0 start-0 w-[46%] rotate-2 overflow-hidden rounded-xl border-[5px] border-background bg-card shadow-[0_22px_40px_-20px_rgba(0,0,0,0.45)]">
                <img
                  src={storiesShot}
                  alt={t("hero.showcase.subAlt")}
                  width={1400}
                  height={790}
                  className="aspect-[16/10] w-full object-cover object-left-top"
                />
              </div>
            </div>

            <figcaption className="mt-2 text-center xl:text-end text-xs leading-relaxed text-muted-foreground">
              <span className="block font-medium text-foreground/85">
                {t("hero.showcase.caption")}
              </span>
              {t("hero.showcase.captionSub")}
            </figcaption>
          </motion.figure>
        </div>
      </div>

      {/* Scroll Indicator */}
      <motion.a
        href="#about"
        aria-label={t("hero.scrollLabel")}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        className="hidden md:block absolute bottom-6 left-1/2 -translate-x-1/2"
      >
        <motion.div
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="w-8 h-14 rounded-full border-2 border-muted-foreground/30 flex items-start justify-center p-2"
        >
          <motion.div
            animate={{ y: [0, 16, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="w-2 h-2 rounded-full bg-primary"
          />
        </motion.div>
      </motion.a>
    </section>
  );
}

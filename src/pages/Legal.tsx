import { useTranslation } from "react-i18next";
import Footer from "../components/Footer";
import PageHero from "../components/PageHero";

type LegalKind = "privacy" | "terms";

interface LegalSection {
  title: string;
  body: string;
}

export default function Legal({ kind }: { kind: LegalKind }) {
  const { t } = useTranslation();
  const sections = t(`legal.${kind}.sections`, { returnObjects: true }) as unknown;

  return (
    <div className="min-h-screen bg-background">
      <PageHero
        badge={t("legal.badge")}
        title={t(`legal.${kind}.title`)}
        subtitle={t(`legal.${kind}.subtitle`)}
        showBackLink
      />

      <section className="pb-24">
        <div className="section-container max-w-3xl">
          <p className="text-sm text-muted-foreground mb-10">
            {t(`legal.${kind}.updated`)}
          </p>
          <div className="space-y-8">
            {Array.isArray(sections) &&
              (sections as LegalSection[]).map((section, index) => (
                <article key={index} className="glass rounded-2xl p-6 md:p-8">
                  <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-3">
                    {section.title}
                  </h2>
                  <p className="text-muted-foreground leading-relaxed">
                    {section.body}
                  </p>
                </article>
              ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

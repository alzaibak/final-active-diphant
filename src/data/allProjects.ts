// Projects are auto-discovered from src/content/projects/<folder>/.
// To add a project: create a folder with a project.json file and images inside it.
// No import or code change is needed. See AJOUTER-UN-PROJET.md.

export type Localized = { en: string; fr: string; ar: string };

export interface ProjectFeature {
  icon: string;
  title: Localized;
  description: Localized;
}

export interface Project {
  id: string;
  categoryKey: string;
  title: Localized;
  category: Localized;
  description: Localized;
  fullDescription: Localized;
  tags: string[];
  images: string[];
  captions: Localized[];
  client?: string;
  duration?: Localized;
  year?: string;
  liveUrl?: string;
  features?: ProjectFeature[];
  overview?: {
    title: Localized;
    description: Localized;
    image: string;
  };
}

export const CATEGORY_LABELS: Record<string, Localized> = {
  website: { en: "Website", fr: "Site Web", ar: "موقع ويب" },
  webapp: { en: "Web Application", fr: "Application Web", ar: "تطبيق ويب" },
  mobileapp: { en: "Mobile Application", fr: "Application Mobile", ar: "تطبيق موبايل" },
  marketing: { en: "Digital Marketing", fr: "Marketing Digital", ar: "تسويق رقمي" },
  branding: { en: "Branding", fr: "Branding", ar: "هوية بصرية" },
};

export const categoryKeys = ["all", "website", "webapp", "mobileapp", "marketing", "branding"];

type LooseLocalized = string | Partial<Localized> | undefined | null;

const localizeText = (value: LooseLocalized, fallback = ""): Localized => {
  if (typeof value === "string") return { en: value, fr: value, ar: value };
  if (value && typeof value === "object") {
    const en = value.en || value.fr || value.ar || fallback;
    return {
      en,
      fr: value.fr || en || fallback,
      ar: value.ar || en || fallback,
    };
  }
  return { en: fallback, fr: fallback, ar: fallback };
};

interface RawFeature {
  icon?: string;
  title?: LooseLocalized;
  description?: LooseLocalized;
}

interface RawOverview {
  title?: LooseLocalized;
  description?: LooseLocalized;
  image?: string;
}

interface RawProject {
  order?: number;
  title?: LooseLocalized;
  category?: string | Partial<Localized>;
  description?: LooseLocalized;
  fullDescription?: LooseLocalized;
  tags?: string[];
  captions?: Record<string, LooseLocalized> | LooseLocalized[] | null;
  client?: string;
  duration?: LooseLocalized;
  year?: string | number;
  liveUrl?: string;
  features?: RawFeature[];
  overview?: RawOverview;
}

const projectModules = import.meta.glob("../content/projects/*/project.json", {
  eager: true,
  import: "default",
}) as Record<string, RawProject>;

const imageModules = import.meta.glob(
  "../content/projects/*/*.{png,jpg,jpeg,webp,gif,PNG,JPG,JPEG,WEBP,GIF}",
  { eager: true, query: "?url", import: "default" }
) as Record<string, string>;

const baseName = (p: string) => p.split("/").pop() || p;

const naturalCompare = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

const humanize = (fileName: string) => {
  const label = baseName(fileName)
    .replace(/\.[^.]+$/, "")
    .replace(/^\d+[\s._-]*/, "")
    .replace(/[\s._-]+/g, " ")
    .trim();
  return label ? label.charAt(0).toUpperCase() + label.slice(1) : "Aperçu";
};

const buildProject = (path: string, raw: RawProject): Project => {
  const id = path.split("/").slice(-2)[0];
  const dirPrefix = path.replace(/project\.json$/, "");

  const imageEntries = Object.entries(imageModules)
    .filter(([p]) => p.startsWith(dirPrefix))
    .sort(([a], [b]) => naturalCompare(baseName(a), baseName(b)));

  const imageNames = imageEntries.map(([p]) => baseName(p));
  const images = imageEntries.map(([, url]) => url);

  // captions: either an object keyed by image file name, or an array aligned with the sorted images.
  const rawCaptions = raw.captions;
  const captionFor = (name: string, index: number): Localized => {
    let value: LooseLocalized;
    if (Array.isArray(rawCaptions)) {
      value = rawCaptions[index];
    } else if (rawCaptions && typeof rawCaptions === "object") {
      const map = rawCaptions as Record<string, LooseLocalized>;
      value = map[name] ?? map[String(index)];
    }
    return localizeText(value, humanize(name));
  };

  const categoryKey = typeof raw.category === "string" ? raw.category : "";
  const category = CATEGORY_LABELS[categoryKey] || localizeText(raw.category as LooseLocalized, "Project");
  const title = localizeText(raw.title, id);
  const description = localizeText(raw.description);
  const fullDescription = localizeText(
    raw.fullDescription,
    description.en || description.fr || description.ar
  );

  let overview: Project["overview"];
  if (raw.overview && (raw.overview.title || raw.overview.description)) {
    const refName = raw.overview.image ? baseName(raw.overview.image) : "";
    const refIndex = refName ? imageNames.indexOf(refName) : -1;
    overview = {
      title: localizeText(raw.overview.title, title.en),
      description: localizeText(raw.overview.description, fullDescription.en),
      image: refIndex >= 0 ? images[refIndex] : images[0] || "",
    };
  }

  const features = (raw.features || [])
    .map((feature) => ({
      icon: feature.icon || "Package",
      title: localizeText(feature.title),
      description: localizeText(feature.description),
    }))
    .filter((feature) => feature.title.en || feature.description.en);

  return {
    id,
    categoryKey: CATEGORY_LABELS[categoryKey] ? categoryKey : "other",
    title,
    category,
    description,
    fullDescription,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    images,
    captions: imageNames.map((name, index) => captionFor(name, index)),
    client: raw.client || undefined,
    duration: raw.duration ? localizeText(raw.duration) : undefined,
    year: raw.year !== undefined && raw.year !== null && raw.year !== "" ? String(raw.year) : undefined,
    liveUrl: raw.liveUrl || undefined,
    features: features.length ? features : undefined,
    overview,
  };
};

export const allProjects: Project[] = Object.entries(projectModules)
  .map(([path, raw]) => ({ order: raw.order ?? 999, project: buildProject(path, raw) }))
  .filter(({ project }) => project.images.length > 0)
  .sort((a, b) => a.order - b.order || naturalCompare(a.project.id, b.project.id))
  .map(({ project }) => project);

export const getProjectById = (id: string): Project | undefined =>
  allProjects.find((project) => project.id === id);

export const categories = {
  en: ["All", "Website", "Web Application", "Mobile Application", "Digital Marketing", "Branding"],
  fr: ["Tous", "Site Web", "Application Web", "Application Mobile", "Marketing Digital", "Branding"],
  ar: ["الكل", "موقع ويب", "تطبيق ويب", "تطبيق موبايل", "تسويق رقمي", "هوية بصرية"],
};

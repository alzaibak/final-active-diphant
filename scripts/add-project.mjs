// Create a new project folder with a ready-to-edit project.json file.
//
// Usage:
//   npm run new-project -- <slug> ["Project title"] [--url=https://example.com] [--category=webapp]
//
// Example:
//   npm run new-project -- mon-super-site "Mon Super Site" --url=https://mon-site.com
//
// Then drop your screenshots in the created folder (01-cover.jpg, 02-..., etc.),
// edit the texts in project.json, and the site will show the project automatically.

import fs from "fs-extra";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import { generateProjectOg } from "./og-project.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, "..");
const PROJECTS_DIR = path.join(ROOT, "src/content/projects");

const args = process.argv.slice(2);
const flags = Object.fromEntries(
  args
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, ...rest] = a.replace(/^--/, "").split("=");
      return [k, rest.length ? rest.join("=") : true];
    })
);
const positional = args.filter((a) => !a.startsWith("--"));
const [rawSlug, titleArg] = positional;

if (!rawSlug) {
  console.log('Usage: npm run new-project -- <slug> ["Project title"] [--url=https://example.com] [--category=webapp]');
  process.exit(1);
}

const slug = rawSlug
  .toLowerCase()
  .trim()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "");

if (!slug) {
  console.error("❌ Invalid slug. Use letters, numbers and dashes, for example: mon-super-site");
  process.exit(1);
}

const dir = path.join(PROJECTS_DIR, slug);
if (fs.existsSync(dir)) {
  console.error(`❌ Project "${slug}" already exists: ${path.relative(ROOT, dir)}`);
  process.exit(1);
}

const validCategories = ["website", "webapp", "mobileapp", "marketing", "branding"];
const category = validCategories.includes(String(flags.category)) ? String(flags.category) : "webapp";

// Next order number = last project order + 1
let nextOrder = 1;
if (fs.existsSync(PROJECTS_DIR)) {
  const orders = fs
    .readdirSync(PROJECTS_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => {
      try {
        const json = fs.readJsonSync(path.join(PROJECTS_DIR, e.name, "project.json"));
        return Number(json.order) || 0;
      } catch {
        return 0;
      }
    });
  nextOrder = Math.max(0, ...orders) + 1;
}

const title = titleArg || slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const url = typeof flags.url === "string" ? flags.url : "";
const year = String(new Date().getFullYear());

const template = {
  order: nextOrder,
  title: { en: title, fr: title, ar: title },
  category,
  description: {
    en: "Short description shown on the project card.",
    fr: "Courte description affichée sur la carte du projet.",
    ar: "وصف قصير يظهر على بطاقة المشروع.",
  },
  fullDescription: {
    en: "Longer description shown on the project page: the problem, the solution and the result.",
    fr: "Description plus longue affichée sur la page du projet : le besoin, la solution et le résultat.",
    ar: "وصف أطول يظهر في صفحة المشروع: الحاجة والحل والنتيجة.",
  },
  tags: ["React", "TypeScript"],
  client: title,
  year,
  liveUrl: url,
  images: [],
  captions: {},
  features: [
    {
      icon: "Sparkles",
      title: { en: "Main feature", fr: "Fonctionnalité principale", ar: "الميزة الرئيسية" },
      description: {
        en: "Explain what this feature does in one short sentence.",
        fr: "Expliquez ce que fait cette fonctionnalité en une phrase courte.",
        ar: "اشرح ما تفعله هذه الميزة في جملة قصيرة.",
      },
    },
  ],
  overview: {
    title: { en: title, fr: title, ar: title },
    description: {
      en: "A short overview paragraph for the project page.",
      fr: "Un court paragraphe de présentation pour la page du projet.",
      ar: "فقرة تعريفية قصيرة لصفحة المشروع.",
    },
  },
};

await fs.ensureDir(dir);
await fs.writeJson(path.join(dir, "project.json"), template, { spaces: 2 });

console.log(`✅ Project folder created: ${path.relative(ROOT, dir)}`);
console.log("   project.json is ready to edit.");

// Optional: capture the first screenshot from a live URL.
if (url) {
  const out = path.join(dir, "01-cover.jpg");
  console.log(`📸 Capturing cover from ${url} ...`);
  const result = spawnSync(
    process.execPath,
    [path.join(__dirname, "screenshot.mjs"), url, out.replace(/\.jpg$/, ".png"), "--wait=4000"],
    { stdio: "inherit" }
  );
  if (result.status === 0) {
    const png = out.replace(/\.jpg$/, ".png");
    console.log(`   Screenshot saved: ${path.relative(ROOT, png)}`);
    console.log("   Tip: convert it to .jpg if you want a lighter file (any name starting with 01- works).");
    // Build the 1200x630 Open Graph card from this cover right away.
    const og = await generateProjectOg(slug);
    if (og.generated) console.log(`   OG image created: public/og/projects/${slug}.jpg (1200x630)`);
    else if (og.error) console.warn(`   OG image not generated (${og.error.message}). Run later: npm run og:project -- ${slug}`);
  } else {
    console.warn("   Screenshot failed. You can copy your own images into the folder.");
  }
}

console.log("\nNext steps:");
console.log(`  1. Copy your screenshots into src/content/projects/${slug}/`);
console.log("     Name them 01-cover.jpg, 02-page.jpg, 03-page.jpg ... (alphabetical order = display order).");
console.log(`  2. Edit the texts in src/content/projects/${slug}/project.json (FR / EN / AR).`);
console.log(`  3. Generate the Open Graph image (1200x630) from the cover:`);
console.log(`     npm run og:project -- ${slug}`);
console.log("     (npm run build also generates it automatically when it is missing or the cover changed.)");
console.log("  4. Run npm run dev to see the project on the site.");

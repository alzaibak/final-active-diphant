// Generate the 1200x630 Open Graph card for a project into public/og/projects/<slug>.jpg.
// The card uses the project cover image (first image in the project folder, same order as
// the site) with a dark gradient, the Diphant logo, "Diphant" and "diphant.fr".
// If the project has no image yet, a default Diphant card is generated.
//
// Usage:
//   npm run og:project -- <slug> [--force]
//   npm run og:project -- --all [--force]
//
// Also used automatically:
//   - by scripts/prerender.js (npm run build): generates missing/outdated cards (cover changed)
//     in public/og/projects/ and copies them to dist/og/projects/;
//   - by scripts/add-project.mjs when a cover screenshot was captured with --url.

import fs from "fs-extra";
import path from "path";
import { fileURLToPath } from "url";
import puppeteer from "puppeteer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, "..");
const PROJECTS_DIR = path.join(ROOT, "src/content/projects");
const PUBLIC_DIR = path.join(ROOT, "public");
const DIST_DIR = path.join(ROOT, "dist");
const OG_DIR = path.join(PUBLIC_DIR, "og", "projects");
const LOGO_FILE = path.join(PUBLIC_DIR, "logo.png");

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const IMAGE_EXT = /\.(png|jpe?g|webp|gif)$/i;
const naturalCompare = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

export function getProjectSlugs() {
  if (!fs.existsSync(PROJECTS_DIR)) return [];
  return fs
    .readdirSync(PROJECTS_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(PROJECTS_DIR, e.name, "project.json")))
    .map((e) => e.name)
    .sort();
}

// First image of the project folder (alphabetical / natural order) = the same cover as the site.
export function getProjectCover(slug) {
  const dir = path.join(PROJECTS_DIR, slug);
  if (!fs.existsSync(dir)) return null;
  const files = fs
    .readdirSync(dir)
    .filter((f) => IMAGE_EXT.test(f) && fs.statSync(path.join(dir, f)).isFile())
    .sort(naturalCompare);
  return files.length ? path.join(dir, files[0]) : null;
}

function mimeFor(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  return "image/jpeg";
}

function dataUrl(file, mime) {
  return `data:${mime || mimeFor(file)};base64,${fs.readFileSync(file).toString("base64")}`;
}

function buildCardHtml(coverFile) {
  const logo = dataUrl(LOGO_FILE, "image/png");
  const cover = coverFile ? `<img class="cover" src="${dataUrl(coverFile)}" alt="">` : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${OG_WIDTH}px; height: ${OG_HEIGHT}px; overflow: hidden; background: #161e28; }
  .card {
    position: relative; width: ${OG_WIDTH}px; height: ${OG_HEIGHT}px; overflow: hidden;
    background:
      radial-gradient(circle at 12% 8%, #3a1f5d 0%, rgba(58, 31, 93, 0) 55%),
      radial-gradient(circle at 92% 96%, #7a3b1f 0%, rgba(122, 59, 31, 0) 55%),
      #161e28;
    font-family: 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
  }
  .cover { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center; }
  .shade {
    position: absolute; inset: 0;
    background:
      linear-gradient(118deg, rgba(11, 16, 24, 0.86) 0%, rgba(11, 16, 24, 0.5) 20%, rgba(11, 16, 24, 0) 44%),
      linear-gradient(to top, rgba(11, 16, 24, 0.78) 0%, rgba(11, 16, 24, 0.32) 18%, rgba(11, 16, 24, 0) 42%);
  }
  .brand { position: absolute; top: 42px; left: 56px; display: flex; align-items: center; gap: 18px; }
  .brand img {
    width: 78px; height: 78px; border-radius: 18px; display: block;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5); border: 1px solid rgba(255, 255, 255, 0.14);
  }
  .brand span {
    font-size: 38px; font-weight: 800; color: #ffffff; letter-spacing: -0.6px;
    text-shadow: 0 2px 16px rgba(0, 0, 0, 0.6);
  }
  .site {
    position: absolute; right: 56px; bottom: 36px;
    font-size: 28px; font-weight: 700; color: rgba(255, 255, 255, 0.95); letter-spacing: 0.2px;
    text-shadow: 0 2px 14px rgba(0, 0, 0, 0.65);
  }
</style>
</head>
<body>
  <div class="card">
    ${cover}
    <div class="shade"></div>
    <div class="brand"><img src="${logo}" alt=""><span>Diphant</span></div>
    <div class="site">diphant.fr</div>
  </div>
</body>
</html>`;
}

function needsGeneration(slug, force) {
  const output = path.join(OG_DIR, `${slug}.jpg`);
  if (force || !fs.existsSync(output)) return true;
  const cover = getProjectCover(slug);
  if (!cover) return false;
  return fs.statSync(cover).mtimeMs > fs.statSync(output).mtimeMs;
}

// Generate the OG card of one project. Returns { output, generated, cover, error? }.
export async function generateProjectOg(slug, { browser = null, force = false, log = console.log } = {}) {
  const output = path.join(OG_DIR, `${slug}.jpg`);
  const relOutput = path.relative(ROOT, output).replace(/\\/g, "/");

  if (!needsGeneration(slug, force)) {
    log(`   ⏭️  OG à jour : ${relOutput}`);
    return { output, generated: false, skipped: true, cover: getProjectCover(slug) };
  }

  const cover = getProjectCover(slug);
  const ownBrowser = !browser;
  let page;
  try {
    const b = browser || (await puppeteer.launch({ headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] }));
    try {
      page = await b.newPage();
      await page.setViewport({ width: OG_WIDTH, height: OG_HEIGHT, deviceScaleFactor: 1 });
      await page.setContent(buildCardHtml(cover), { waitUntil: "load", timeout: 30000 });
      await page.evaluate(() =>
        Promise.all(
          Array.from(document.images).map((img) =>
            img.complete && img.naturalWidth > 0
              ? true
              : new Promise((resolve) => {
                  img.onload = () => resolve(true);
                  img.onerror = () => resolve(false);
                })
          )
        )
      );
      await fs.ensureDir(OG_DIR);
      await page.screenshot({ path: output, type: "jpeg", quality: 82 });
      log(`   🎨 OG générée : ${relOutput} (${cover ? `depuis ${path.basename(cover)}` : "carte Diphant par défaut, aucune image dans le projet"})`);
    } finally {
      if (page) await page.close().catch(() => {});
      if (ownBrowser) await b.close().catch(() => {});
    }
    return { output, generated: true, cover };
  } catch (err) {
    return { output, generated: false, cover, error: err };
  }
}

// Generate all missing/outdated project OG cards.
// When distDir is given, each card is also written to <distDir>/og/projects/<slug>.jpg.
export async function generateProjectOgs({ browser = null, force = false, distDir = null, log = console.log, slugs = null } = {}) {
  const list = slugs || getProjectSlugs();
  const todo = list.filter((slug) => needsGeneration(slug, force));
  const results = [];

  if (todo.length === 0) {
    for (const slug of list) {
      await copyOgToDist(slug, distDir);
      results.push({ slug, generated: false, skipped: true });
    }
    return results;
  }

  const ownBrowser = !browser;
  let b = browser;
  try {
    if (!b) b = await puppeteer.launch({ headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
    for (const slug of list) {
      const res = await generateProjectOg(slug, { browser: b, force, log });
      if (res.error) {
        // Do not stop the build: the card may still exist from a previous run.
        log(`   ⚠️  OG non générée pour ${slug} : ${res.error.message}`);
      }
      if (!res.error) await copyOgToDist(slug, distDir);
      results.push({ slug, ...res });
    }
  } finally {
    if (ownBrowser && b) await b.close().catch(() => {});
  }
  return results;
}

async function copyOgToDist(slug, distDir) {
  if (!distDir) return;
  const src = path.join(OG_DIR, `${slug}.jpg`);
  if (!fs.existsSync(src)) return;
  const dest = path.join(distDir, "og", "projects", `${slug}.jpg`);
  await fs.ensureDir(path.dirname(dest));
  await fs.copy(src, dest);
}

// ---------- CLI ----------
async function cli() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const all = args.includes("--all");
  const slug = args.find((a) => !a.startsWith("--"));

  if (!all && !slug) {
    console.log("Usage: npm run og:project -- <slug> [--force]   |   npm run og:project -- --all [--force]");
    process.exit(1);
  }

  const slugs = all ? getProjectSlugs() : [slug];
  if (!all && !fs.existsSync(path.join(PROJECTS_DIR, slug, "project.json"))) {
    console.error(`❌ Projet introuvable : src/content/projects/${slug}/project.json`);
    process.exit(1);
  }

  const results = await generateProjectOgs({ slugs, force, distDir: fs.existsSync(DIST_DIR) ? DIST_DIR : null });
  const failed = results.filter((r) => r.error);
  const generated = results.filter((r) => r.generated).length;
  if (failed.length) {
    failed.forEach((r) => console.error(`❌ ${r.slug} : ${r.error.message}`));
    process.exit(1);
  }
  console.log(`✅ ${generated} image(s) OG générée(s) sur ${results.length} projet(s).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  cli().catch((err) => {
    console.error("OG GENERATION FAILED:", err);
    process.exit(1);
  });
}

// Prerender the React app into static HTML files for Google and other crawlers.
// One HTML file per page and per language (en, fr, ar), with localized title,
// description, canonical URL, hreflang alternates, Open Graph and JSON-LD.
//
// Usage: npm run build (runs vite build, then this script)

import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer';
import { spawn, spawnSync } from 'child_process';
import http from 'http';
import { generateProjectOgs } from './og-project.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const PUBLIC_DIR = path.join(ROOT, 'public');
const LOCALES_DIR = path.join(ROOT, 'src/i18n/locales');
const PROJECTS_DIR = path.join(ROOT, 'src/content/projects');

const SITE_URL = 'https://diphant.fr';
const LANGUAGES = ['en', 'fr', 'ar'];
const STATIC_ROUTES = ['', 'services', 'projects', 'team', 'contact', 'privacy', 'terms'];
const PREVIEW_PORT = 4173;
const PREVIEW_URL = `http://127.0.0.1:${PREVIEW_PORT}`;
const PREVIEW_ORIGIN = new URL(PREVIEW_URL).origin;
// Must never appear in the prerendered HTML (see scripts/check-dist.js).
const BAD_HTML_PATTERN = /127\.0\.0\.1|localhost|\?lang=/i;

// Agency-level metadata per language.
const BRAND = {
  en: {
    name: 'Diphant',
    title: 'Diphant | Creative Digital Agency — Websites, Apps & Marketing',
    description: 'Diphant, your trusted digital agency. Website creation, mobile applications, digital marketing.',
    keywords: 'digital agency, website creation, mobile application, digital marketing, web development, UI/UX design',
    ogLocale: 'en_US',
    jsonOrgDesc: 'Creative digital agency specializing in website creation, mobile applications, and digital marketing.',
    jsonServiceCatalog: 'Digital Services',
    jsonOffers: ['Website Development', 'Mobile App Development', 'Digital Marketing'],
    defaultImage: `${SITE_URL}/og/og-en.jpg`,
  },
  fr: {
    name: 'Diphant',
    title: 'Diphant | Agence digitale créative — Sites web, Apps & Marketing',
    description: 'Diphant, votre agence digitale de confiance. Création de sites web, applications mobiles, marketing digital.',
    keywords: 'agence digitale, création site web, application mobile, marketing digital, développement web, design UI/UX',
    ogLocale: 'fr_FR',
    jsonOrgDesc: 'Agence digitale créative spécialisée dans la création de sites web, applications mobiles et marketing digital.',
    jsonServiceCatalog: 'Services numériques',
    jsonOffers: ['Création de sites web', "Développement d'applications mobiles", 'Marketing digital'],
    defaultImage: `${SITE_URL}/og/og-fr.jpg`,
  },
  ar: {
    name: 'دي فانت',
    title: 'دي فانت | وكالة رقمية إبداعية — مواقع وتطبيقات وتسويق',
    description: 'دي فانت، وكالتك الرقمية الموثوقة. إنشاء مواقع الويب وتطبيقات الهاتف المحمول والتسويق الرقمي.',
    keywords: 'وكالة رقمية, إنشاء مواقع, تطبيقات جوال, تسويق رقمي, تطوير ويب, تصميم واجهات',
    ogLocale: 'ar_SA',
    jsonOrgDesc: 'وكالة رقمية إبداعية متخصصة في إنشاء مواقع الويب وتطبيقات الهاتف المحمول والتسويق الرقمي.',
    jsonServiceCatalog: 'الخدمات الرقمية',
    jsonOffers: ['تطوير مواقع الويب', 'تطوير تطبيقات الجوال', 'التسويق الرقمي'],
    defaultImage: `${SITE_URL}/og/og-ar.jpg`,
  },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function loadJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function getProjectSlugs() {
  if (!fs.existsSync(PROJECTS_DIR)) return [];
  const entries = await fs.readdir(PROJECTS_DIR, { withFileTypes: true });
  return entries
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(PROJECTS_DIR, e.name, 'project.json')))
    .map((e) => e.name)
    .sort();
}

function pageUrl(lang, route) {
  return `${SITE_URL}/${lang}/${route ? `${route}/` : ''}`;
}

function previewUrl(lang, route) {
  return `${PREVIEW_URL}/${lang}/${route ? `${route}/` : ''}`;
}

function buildAlternates(route) {
  const links = LANGUAGES.map((lang) => ({ lang, href: pageUrl(lang, route) }));
  links.push({ lang: 'x-default', href: pageUrl('en', route) });
  return links;
}

function describeRoute({ lang, route, locales, projects }) {
  const brand = BRAND[lang];
  const t = locales[lang];
  let title = brand.title;
  let description = brand.description;
  let image = brand.defaultImage;

  if (route === 'services') {
    title = `${t.services.title} | ${brand.name}`;
    description = t.services.subtitle;
  } else if (route === 'projects') {
    title = `${t.works.pageTitle} | ${brand.name}`;
    description = t.works.pageSubtitle;
  } else if (route === 'team') {
    title = `${t.team.title1} ${t.team.title2} | ${brand.name}`;
    description = t.team.subtitle;
  } else if (route === 'contact') {
    title = `${t.contact.title} | ${brand.name}`;
    description = t.contact.subtitle;
  } else if (route === 'privacy' || route === 'terms') {
    title = `${t.legal[route].title} | ${brand.name}`;
    description = t.legal[route].subtitle;
  } else if (route.startsWith('projects/')) {
    const slug = route.split('/')[1];
    const project = projects[slug];
    if (project) {
      const pick = (obj) => (obj && (obj[lang] || obj.en)) || '';
      title = `${pick(project.title)} | ${brand.name}`;
      description = pick(project.description) || pick(project.fullDescription);
    }
    // 1200x630 project card generated from the project cover; falls back to the language default.
    const projectOg = path.join(PUBLIC_DIR, 'og', 'projects', `${slug}.jpg`);
    if (slug && fs.existsSync(projectOg)) image = `${SITE_URL}/og/projects/${slug}.jpg`;
  }

  return { title, description, image };
}

async function setHead(page, { data, brand }) {
  await page.evaluate(({ data, brand }) => {
    const { lang, title, description, canonical, alternates, keywords, image, ogLocale, altLocales, jsonOrgDesc, jsonServiceCatalog, jsonOffers } = data;

    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = title;

    const metaName = (name, content) => {
      let el = document.head.querySelector(`meta[name="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('name', name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };
    const metaProp = (prop, content) => {
      let el = document.head.querySelector(`meta[property="${prop}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('property', prop);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    metaName('description', description);
    metaName('keywords', keywords);
    metaName('author', brand.name);
    metaName('robots', 'index, follow');
    metaName('twitter:card', 'summary_large_image');
    metaName('twitter:title', title);
    metaName('twitter:description', description);
    metaName('twitter:image', image);
    metaName('twitter:image:alt', title);

    metaProp('og:title', title);
    metaProp('og:description', description);
    metaProp('og:type', 'website');
    metaProp('og:url', canonical);
    metaProp('og:locale', ogLocale);
    metaProp('og:site_name', 'Diphant');
    metaProp('og:image', image);
    metaProp('og:image:width', '1200');
    metaProp('og:image:height', '630');
    metaProp('og:image:alt', title);
    document.head.querySelectorAll('meta[property="og:locale:alternate"]').forEach((el) => el.remove());
    altLocales.forEach((loc) => metaProp('og:locale:alternate', loc));

    let canon = document.head.querySelector('link[rel="canonical"]');
    if (!canon) {
      canon = document.createElement('link');
      canon.setAttribute('rel', 'canonical');
      document.head.appendChild(canon);
    }
    canon.setAttribute('href', canonical);

    document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove());
    alternates.forEach(({ lang: code, href }) => {
      const link = document.createElement('link');
      link.setAttribute('rel', 'alternate');
      link.setAttribute('hreflang', code);
      link.setAttribute('href', href);
      document.head.appendChild(link);
    });

    // Localized JSON-LD (Organization + Service).
    document.head.querySelectorAll('script[type="application/ld+json"]').forEach((script) => {
      try {
        const parsed = JSON.parse(script.textContent || '');
        if (parsed['@type'] === 'Organization' && parsed.description) {
          parsed.description = jsonOrgDesc;
          script.textContent = JSON.stringify(parsed, null, 2);
        } else if (parsed['@type'] === 'Service' && parsed.hasOfferCatalog) {
          if (parsed.hasOfferCatalog.name) parsed.hasOfferCatalog.name = jsonServiceCatalog;
          if (Array.isArray(parsed.hasOfferCatalog.itemListElement)) {
            parsed.hasOfferCatalog.itemListElement.forEach((item, index) => {
              if (item.itemOffered && item.itemOffered.name && jsonOffers[index]) item.itemOffered.name = jsonOffers[index];
            });
          }
          script.textContent = JSON.stringify(parsed, null, 2);
        }
      } catch (e) {
        // Ignore malformed JSON-LD blocks.
      }
    });
  }, { data, brand });
}

// Free the preview port if a previous interrupted run left a server behind (Windows).
function freePreviewPort() {
  if (process.platform !== 'win32') return;
  try {
    spawnSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        `Get-NetTCPConnection -LocalPort ${PREVIEW_PORT} -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }`,
      ],
      { stdio: 'ignore', timeout: 10000 }
    );
  } catch (e) {
    // ignore
  }
}

// Only the local preview server may load during prerender. Third-party scripts
// (Google Tag Manager, analytics, web fonts...) are blocked so the captured HTML
// is fast, deterministic and free of DOM injected by external scripts.
async function blockExternalRequests(page) {
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = request.url();
    if (url.startsWith(PREVIEW_ORIGIN) || /^(data|blob|about):/i.test(url)) {
      request.continue().catch(() => {});
    } else {
      request.abort('blockedbyclient').catch(() => {});
    }
  });
}

// Wait until the meaningful DOM signals stop changing (title, number of nodes,
// headings). Animated elements change their style attributes constantly, so the
// raw innerHTML length can never be used as a stability signal.
async function waitForStableRoot(page, timeout = 3000) {
  const start = Date.now();
  let last = '';
  let stable = 0;
  while (Date.now() - start < timeout) {
    const snapshot = await page.evaluate(() => {
      const root = document.querySelector('#root');
      const headings = root
        ? Array.from(root.querySelectorAll('h1'))
            .map((el) => (el.textContent || '').trim())
            .join('|')
        : '';
      return `${document.title}|${root ? root.querySelectorAll('*').length : 0}|${headings}`;
    });
    if (snapshot === last) {
      stable += 1;
      if (stable >= 2) return true;
    } else {
      stable = 0;
      last = snapshot;
    }
    await sleep(80);
  }
  return false;
}

function startPreviewServer() {
  freePreviewPort();
  console.log('🚀 Starting Vite preview server...');
  const preview = spawn(
    'npx',
    ['vite', 'preview', '--port', String(PREVIEW_PORT), '--strictPort', '--host', '127.0.0.1'],
    { stdio: 'pipe', shell: true, cwd: ROOT, detached: process.platform !== 'win32' }
  );
  preview.stdout.on('data', (d) => process.stdout.write(`[preview] ${d}`));
  preview.stderr.on('data', (d) => process.stderr.write(`[preview error] ${d}`));
  return preview;
}

async function waitForServer(url, timeout = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      await new Promise((resolve, reject) => {
        http.get(url, (res) => (res.statusCode === 200 ? resolve() : reject())).on('error', () => reject());
      });
      return true;
    } catch (e) {
      await sleep(400);
    }
  }
  throw new Error('Preview server did not start in time.');
}

function killPreview(preview) {
  try {
    if (process.platform === 'win32') {
      if (preview?.pid) spawn('taskkill', ['/pid', String(preview.pid), '/T', '/F'], { stdio: 'ignore' });
      spawn(
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          `Get-NetTCPConnection -LocalPort ${PREVIEW_PORT} -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }`,
        ],
        { stdio: 'ignore' }
      );
    } else if (preview) {
      // Linux/macOS (CI): kill the whole process group. Killing only the shell leaves
      // vite alive with the stdout/stderr pipes open, and the build never exits.
      try { process.kill(-preview.pid, 'SIGKILL'); } catch (e) { /* ignore */ }
      preview.kill('SIGKILL');
      preview.stdout?.destroy();
      preview.stderr?.destroy();
    }
  } catch (e) {
    // ignore
  }
}

async function generateSitemap(projectSlugs) {
  const routes = [...STATIC_ROUTES, ...projectSlugs.map((slug) => `projects/${slug}`)];
  const today = new Date().toISOString().slice(0, 10);
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';

  for (const route of routes) {
    for (const lang of LANGUAGES) {
      const loc = pageUrl(lang, route);
      xml += '  <url>\n';
      xml += `    <loc>${loc}</loc>\n`;
      xml += `    <lastmod>${today}</lastmod>\n`;
      for (const alt of LANGUAGES) {
        xml += `    <xhtml:link rel="alternate" hreflang="${alt}" href="${pageUrl(alt, route)}"/>\n`;
      }
      xml += `    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl('en', route)}"/>\n`;
      xml += `    <priority>${route === '' ? '1.0' : route.startsWith('projects/') ? '0.6' : '0.8'}</priority>\n`;
      xml += '  </url>\n';
    }
  }
  xml += '</urlset>\n';

  await fs.writeFile(path.join(DIST_DIR, 'sitemap.xml'), xml);
  await fs.writeFile(path.join(PUBLIC_DIR, 'sitemap.xml'), xml);
  console.log(`✅ sitemap.xml generated (${routes.length} routes × ${LANGUAGES.length} languages)`);
}

async function main() {
  if (!fs.existsSync(DIST_DIR)) {
    console.error('❌ dist folder not found. Run "npm run build" first.');
    process.exit(1);
  }

  const locales = {};
  for (const lang of LANGUAGES) locales[lang] = await loadJson(path.join(LOCALES_DIR, `${lang}.json`));

  const projectSlugs = await getProjectSlugs();
  const projects = {};
  for (const slug of projectSlugs) {
    projects[slug] = await loadJson(path.join(PROJECTS_DIR, slug, 'project.json'));
  }

  const routes = [...STATIC_ROUTES, ...projectSlugs.map((slug) => `projects/${slug}`)];
  const altLocales = { en: ['fr_FR', 'ar_SA'], fr: ['en_US', 'ar_SA'], ar: ['en_US', 'fr_FR'] };

  const previewProcess = startPreviewServer();
  let browser;
  const failures = [];

  try {
    await waitForServer(PREVIEW_URL);
    console.log('✅ Preview server is ready.');

    browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });

    // 1200x630 Open Graph cards for projects: generated when missing or when the cover changed.
    console.log('🖼️  Project OG images...');
    await generateProjectOgs({ browser, distDir: DIST_DIR, log: (msg) => console.log(msg) });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    await blockExternalRequests(page);

    for (const lang of LANGUAGES) {
      for (const route of routes) {
        const url = previewUrl(lang, route);
        const label = `/${lang}/${route ? `${route}/` : ''}`;
        let rendered = false;
        // Two attempts per page: a transient capture problem (missing content,
        // unexpected URL in the HTML) is retried instead of failing the build.
        for (let attempt = 1; attempt <= 2 && !rendered; attempt++) {
          try {
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
            await page.waitForFunction(
              (expectedLang) =>
                document.documentElement.lang === expectedLang &&
                (document.querySelector('#root')?.innerText || '').trim().length > 80,
              { timeout: 15000 },
              lang
            );
            await waitForStableRoot(page);
            const hasContent = await page.evaluate(
              () => (document.querySelector('#root')?.innerText || '').trim().length > 80 && Boolean(document.querySelector('#root h1'))
            );
            if (!hasContent) throw new Error('empty #root content');

            const info = describeRoute({ lang, route, locales, projects });
            const image = info.image;

            const canonical = pageUrl(lang, route);
            await setHead(page, {
              brand: BRAND[lang],
              data: {
                lang,
                title: info.title,
                description: info.description,
                canonical,
                alternates: buildAlternates(route),
                keywords: BRAND[lang].keywords,
                image,
                ogLocale: BRAND[lang].ogLocale,
                altLocales: altLocales[lang],
                jsonOrgDesc: BRAND[lang].jsonOrgDesc,
                jsonServiceCatalog: BRAND[lang].jsonServiceCatalog,
                jsonOffers: BRAND[lang].jsonOffers,
              },
            });

            const html = await page.content();
            const bad = html.match(BAD_HTML_PATTERN);
            if (bad) throw new Error(`unexpected "${bad[0]}" in the captured HTML`);
            if (!html.includes(`rel="canonical" href="${canonical}"`)) throw new Error('canonical link missing in the captured HTML');

            const outputDir = path.join(DIST_DIR, lang, ...(route ? route.split('/') : []));
            await fs.ensureDir(outputDir);
            await fs.writeFile(path.join(outputDir, 'index.html'), html);
            console.log(`  ✅ ${label} — ${info.title}`);
            rendered = true;
          } catch (err) {
            if (attempt < 2) {
              console.warn(`  ↻ Retry ${label} (${err.message})`);
              await sleep(300);
            } else {
              failures.push(`${url}: ${err.message}`);
              console.error(`  ❌ Failed ${url}: ${err.message}`);
            }
          }
        }
      }
    }

    // Root "/" serves the English home (canonical points to /en/).
    const enHome = path.join(DIST_DIR, 'en', 'index.html');
    if (fs.existsSync(enHome)) {
      await fs.copy(enHome, path.join(DIST_DIR, 'index.html'));
      console.log('✅ dist/index.html updated (English home, canonical /en/)');
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    killPreview(previewProcess);
  }

  await generateSitemap(projectSlugs);

  if (failures.length) {
    console.error(`\n❌ ${failures.length} page(s) failed to prerender:`);
    failures.forEach((f) => console.error('  - ' + f));
    process.exit(1);
  }
  console.log('\n🎉 Prerendering complete. Upload the contents of dist/ to Hostinger.');
  // Exit explicitly so a leftover child process or open pipe cannot keep the build hanging (CI).
  process.exit(0);
}

main().catch((err) => {
  console.error('PRERENDER FAILED:', err);
  process.exit(1);
});

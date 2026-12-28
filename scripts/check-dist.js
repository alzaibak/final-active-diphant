// Verify the contents of dist/ after "npm run build".
// Usage: npm run check:dist [-- <dist-dir>]
//
// Checks:
//  - prerendered pages in EN / FR / AR for every static page and project
//  - localized title, description, <html lang/dir>
//  - canonical URL and hreflang alternates (en, fr, ar, x-default)
//  - OG image (1200x630) + twitter:image + og:image:alt
//  - logo.png and default/per-language/per-project OG images (real dimensions)
//  - sitemap.xml (URLs, alternates) and its match with public/sitemap.xml
//  - robots.txt sitemap line
//  - .htaccess rules: 301 http/www -> https://diphant.fr, 301 */index.html -> clean URL, real 404, assets/folders
//  - simulated requests: refresh on clean URLs, redirects, unknown URLs -> 404

import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, '..');
const DIST = process.argv[2] ? path.resolve(process.argv[2]) : path.join(ROOT, 'dist');
const PUBLIC_DIR = path.join(ROOT, 'public');
const LOCALES_DIR = path.join(ROOT, 'src/i18n/locales');
const PROJECTS_DIR = path.join(ROOT, 'src/content/projects');

const SITE = 'https://diphant.fr';
const LANGUAGES = ['en', 'fr', 'ar'];
const STATIC_ROUTES = ['', 'services', 'projects', 'team', 'contact', 'privacy', 'terms'];

const BRAND = {
  en: {
    name: 'Diphant',
    title: 'Diphant | Creative Digital Agency — Websites, Apps & Marketing',
    description: 'Diphant, your trusted digital agency. Website creation, mobile applications, digital marketing.',
  },
  fr: {
    name: 'Diphant',
    title: 'Diphant | Agence digitale créative — Sites web, Apps & Marketing',
    description: 'Diphant, votre agence digitale de confiance. Création de sites web, applications mobiles, marketing digital.',
  },
  ar: {
    name: 'دي فانت',
    title: 'دي فانت | وكالة رقمية إبداعية — مواقع وتطبيقات وتسويق',
    description: 'دي فانت، وكالتك الرقمية الموثوقة. إنشاء مواقع الويب وتطبيقات الهاتف المحمول والتسويق الرقمي.',
  },
};

let passed = 0;
const failures = [];
const section = (name) => console.log(`\n=== ${name} ===`);
const check = (label, cond, extra = '') => {
  if (cond) {
    passed += 1;
    console.log(`  OK   ${label}${extra ? ` — ${extra}` : ''}`);
  } else {
    failures.push(`${label}${extra ? ` — ${extra}` : ''}`);
    console.log(`  FAIL ${label}${extra ? ` — ${extra}` : ''}`);
  }
};

const decodeHtml = (s = '') =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();

// ---------- Image dimension readers (PNG / JPEG), no dependency ----------
function pngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}
function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i < buf.length - 1) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    let marker = buf[i + 1];
    while (marker === 0xff) { i += 1; marker = buf[i + 1]; }
    i += 2;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (marker === 0xda || marker === 0xd9) break;
    if (i + 1 >= buf.length) break;
    const len = buf.readUInt16BE(i);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(i + 3), width: buf.readUInt16BE(i + 5) };
    }
    i += len;
  }
  return null;
}
function imageSize(file) {
  const buf = fs.readFileSync(file);
  return pngSize(buf) || jpegSize(buf);
}

function pageUrl(lang, route) {
  return `${SITE}/${lang}/${route ? `${route}/` : ''}`;
}
function fileFor(lang, route) {
  return path.join(DIST, lang, ...(route ? route.split('/') : []), 'index.html');
}

async function main() {
  console.log(`🔎 Checking ${DIST}`);

  if (!fs.existsSync(DIST)) {
    console.error('❌ dist/ not found. Run "npm run build" first.');
    process.exit(1);
  }

  // ---------- Load sources ----------
  const locales = {};
  for (const lang of LANGUAGES) locales[lang] = await fs.readJson(path.join(LOCALES_DIR, `${lang}.json`));
  const slugs = fs.existsSync(PROJECTS_DIR)
    ? (await fs.readdir(PROJECTS_DIR, { withFileTypes: true }))
        .filter((e) => e.isDirectory() && fs.existsSync(path.join(PROJECTS_DIR, e.name, 'project.json')))
        .map((e) => e.name)
        .sort()
    : [];
  const projects = {};
  for (const slug of slugs) projects[slug] = await fs.readJson(path.join(PROJECTS_DIR, slug, 'project.json'));
  const routes = [...STATIC_ROUTES, ...slugs.map((s) => `projects/${s}`)];

  // ---------- Expected metadata per page ----------
  function expectedMeta(lang, route) {
    const t = locales[lang];
    const brand = BRAND[lang];
    let title = brand.title;
    let description = brand.description;
    if (route === 'services') { title = `${t.services.title} | ${brand.name}`; description = t.services.subtitle; }
    else if (route === 'projects') { title = `${t.works.pageTitle} | ${brand.name}`; description = t.works.pageSubtitle; }
    else if (route === 'team') { title = `${t.team.title1} ${t.team.title2} | ${brand.name}`; description = t.team.subtitle; }
    else if (route === 'contact') { title = `${t.contact.title} | ${brand.name}`; description = t.contact.subtitle; }
    else if (route === 'privacy' || route === 'terms') { title = `${t.legal[route].title} | ${brand.name}`; description = t.legal[route].subtitle; }
    else if (route.startsWith('projects/')) {
      const project = projects[route.split('/')[1]];
      if (project) {
        const pick = (obj) => (obj && (obj[lang] || obj.en)) || '';
        title = `${pick(project.title)} | ${brand.name}`;
        description = pick(project.description) || pick(project.fullDescription);
      }
    }
    return { title, description };
  }

  // ---------- 1. Required root files ----------
  section('Fichiers obligatoires');
  for (const f of ['index.html', '404.html', '.htaccess', 'robots.txt', 'sitemap.xml', 'logo.png', 'og-image.jpg']) {
    check(`dist/${f}`, fs.existsSync(path.join(DIST, f)));
  }

  // ---------- 2. Images (logo + OG 1200x630) ----------
  section('Logo et images OG (1200x630)');
  const logoFile = path.join(DIST, 'logo.png');
  if (fs.existsSync(logoFile)) {
    const s = pngSize(fs.readFileSync(logoFile));
    check('logo.png = PNG 512x512', Boolean(s) && s.width === 512 && s.height === 512, s ? `${s.width}x${s.height}` : 'format invalide');
  }
  const ogFiles = ['og-image.jpg', 'og/og-en.jpg', 'og/og-fr.jpg', 'og/og-ar.jpg', ...slugs.map((s) => `og/projects/${s}.jpg`)];
  for (const rel of ogFiles) {
    const f = path.join(DIST, rel);
    if (!fs.existsSync(f)) { check(`dist/${rel}`, false, 'absent'); continue; }
    const s = jpegSize(fs.readFileSync(f));
    check(`dist/${rel} = JPEG 1200x630`, Boolean(s) && s.width === 1200 && s.height === 630, s ? `${s.width}x${s.height}` : 'format invalide');
  }

  // ---------- 3. Prerendered pages ----------
  section(`Pages pré-rendues (${routes.length} routes × ${LANGUAGES.length} langues + racine)`);
  let pagesOk = 0;
  let pagesTotal = 0;
  const pageFailures = [];
  for (const lang of LANGUAGES) {
    for (const route of routes) {
      pagesTotal += 1;
      const file = fileFor(lang, route);
      const label = `/${lang}/${route ? `${route}/` : ''}`;
      if (!fs.existsSync(file)) {
        pageFailures.push(`${label}: fichier manquant`);
        continue;
      }
      const html = await fs.readFile(file, 'utf8');
      const meta = expectedMeta(lang, route);
      const errs = [];

      const htmlTag = html.match(/<html\b[^>]*>/i)?.[0] || '';
      const htmlLang = htmlTag.match(/\blang="([^"]+)"/i)?.[1];
      const htmlDir = htmlTag.match(/\bdir="([^"]+)"/i)?.[1];
      if (htmlLang !== lang) errs.push(`lang="${htmlLang}" au lieu de "${lang}"`);
      if (htmlDir !== (lang === 'ar' ? 'rtl' : 'ltr')) errs.push(`dir="${htmlDir}"`);

      const title = decodeHtml(html.match(/<title>([^<]*)<\/title>/i)?.[1] || '');
      const desc = decodeHtml(html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] || '');
      if (!title) errs.push('titre manquant');
      else if (route.startsWith('projects/') && !title.includes(meta.title.split(' | ').slice(0, -1).join(' | '))) errs.push(`titre sans le titre du projet: "${title}"`);
      else if (route === '' && title !== meta.title) errs.push(`titre accueil inattendu: "${title}"`);
      else if ((route === 'privacy' || route === 'terms') && title !== meta.title) errs.push(`titre ${route} inattendu: "${title}"`);
      if (!desc) errs.push('description manquante');
      else if (route.startsWith('projects/') && desc !== meta.description.trim()) errs.push('description du projet différente de project.json');
      else if (route === '' && desc !== meta.description) errs.push('description accueil inattendue');
      else if ((route === 'privacy' || route === 'terms') && desc !== meta.description) errs.push(`description ${route} inattendue`);

      const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1] || '';
      if (canonical !== pageUrl(lang, route)) errs.push(`canonical="${canonical}" au lieu de "${pageUrl(lang, route)}"`);

      const alternates = [...html.matchAll(/<link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/gi)].map((m) => ({ lang: m[1], href: m[2] }));
      const expectedAlts = [...LANGUAGES.map((l) => ({ lang: l, href: pageUrl(l, route) })), { lang: 'x-default', href: pageUrl('en', route) }];
      const altMap = Object.fromEntries(alternates.map((a) => [a.lang, a.href]));
      if (alternates.length !== 4) errs.push(`${alternates.length} liens hreflang au lieu de 4`);
      for (const e of expectedAlts) if (altMap[e.lang] !== e.href) errs.push(`hreflang ${e.lang}="${altMap[e.lang] || ''}" au lieu de "${e.href}"`);

      const ogImage = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1] || '';
      const twImage = html.match(/<meta\s+name="twitter:image"\s+content="([^"]+)"/i)?.[1] || '';
      const ogW = html.match(/<meta\s+property="og:image:width"\s+content="([^"]+)"/i)?.[1];
      const ogH = html.match(/<meta\s+property="og:image:height"\s+content="([^"]+)"/i)?.[1];
      const ogAlt = html.match(/<meta\s+property="og:image:alt"\s+content="([^"]+)"/i)?.[1];
      const expectedOg = route.startsWith('projects/')
        ? `${SITE}/og/projects/${route.split('/')[1]}.jpg`
        : `${SITE}/og/og-${lang}.jpg`;
      if (ogImage !== expectedOg) errs.push(`og:image="${ogImage}" au lieu de "${expectedOg}"`);
      if (twImage !== ogImage) errs.push('twitter:image différent de og:image');
      if (ogW !== '1200' || ogH !== '630') errs.push(`og:image ${ogW}x${ogH}`);
      if (!ogAlt) errs.push('og:image:alt manquant');
      if (ogImage.startsWith(SITE + '/') && !fs.existsSync(path.join(DIST, ogImage.slice(SITE.length + 1)))) errs.push('fichier og:image absent de dist/');

      const badUrl = html.match(/127\.0\.0\.1|localhost|\?lang=/i);
      if (badUrl) errs.push(`URL locale ou ?lang= dans le HTML ("${badUrl[0]}")`);
      if (!/<div id="root">[\s\S]*<h1/i.test(html)) errs.push('contenu pré-rendu absent (pas de <h1> dans #root)');

      if (errs.length === 0) pagesOk += 1;
      else pageFailures.push(`${label}: ${errs.join(' ; ')}`);
    }
  }
  check(`Pages EN/FR/AR pré-rendues complètes et valides`, pagesOk === pagesTotal && pagesTotal === routes.length * LANGUAGES.length, `${pagesOk}/${pagesTotal}`);
  for (const f of pageFailures.slice(0, 12)) console.log(`       - ${f}`);
  if (pageFailures.length > 12) console.log(`       - ... et ${pageFailures.length - 12} autre(s)`);

  // Root index.html = English home
  const rootHtml = await fs.readFile(path.join(DIST, 'index.html'), 'utf8');
  const rootLang = rootHtml.match(/<html\b[^>]*\blang="([^"]+)"/i)?.[1];
  const rootCanonical = rootHtml.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
  check('dist/index.html = accueil anglais (lang="en", canonical /en/)', rootLang === 'en' && rootCanonical === `${SITE}/en/`, `lang=${rootLang}, canonical=${rootCanonical}`);

  // ---------- 4. Sitemap ----------
  section('Sitemap et robots.txt');
  const sitemapXml = await fs.readFile(path.join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const expectedLocs = [];
  for (const route of routes) for (const lang of LANGUAGES) expectedLocs.push(pageUrl(lang, route));
  check(`${expectedLocs.length} URL attendues dans le sitemap`, locs.length === expectedLocs.length, `${locs.length} trouvée(s)`);
  check('Toutes les URL du sitemap sont attendues (https, sans index.html)', expectedLocs.every((u) => locs.includes(u)) && locs.every((u) => u.startsWith(SITE + '/') && !/index\.html/i.test(u)));
  let sitemapResolved = 0;
  let sitemapAltsOk = 0;
  for (const block of sitemapXml.match(/<url>[\s\S]*?<\/url>/g) || []) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1] || '';
    const routeMatch = loc.match(/^https:\/\/diphant\.fr\/(en|fr|ar)\/(.*)$/);
    if (!routeMatch) continue;
    const route = routeMatch[2].replace(/\/$/, '');
    const file = fileFor(routeMatch[1], route);
    if (fs.existsSync(file)) sitemapResolved += 1;
    const alts = [...block.matchAll(/<xhtml:link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"\s*\/>/g)].map((m) => ({ lang: m[1], href: m[2] }));
    const first = block.match(/<xhtml:link/i);
    if (first && alts.length === 4 && LANGUAGES.every((l) => alts.some((a) => a.lang === l && a.href === pageUrl(l, route))) && alts.some((a) => a.lang === 'x-default' && a.href === pageUrl('en', route))) sitemapAltsOk += 1;
  }
  check('Chaque URL du sitemap pointe vers une page pré-rendue existante', sitemapResolved === locs.length, `${sitemapResolved}/${locs.length}`);
  check('Chaque URL du sitemap a ses 4 liens hreflang', sitemapAltsOk === locs.length, `${sitemapAltsOk}/${locs.length}`);
  const publicSitemap = path.join(PUBLIC_DIR, 'sitemap.xml');
  check('public/sitemap.xml = dist/sitemap.xml', fs.existsSync(publicSitemap) && (await fs.readFile(publicSitemap, 'utf8')) === sitemapXml);
  const robots = await fs.readFile(path.join(DIST, 'robots.txt'), 'utf8');
  check('robots.txt déclare le sitemap', /^\s*Sitemap:\s*https:\/\/diphant\.fr\/sitemap\.xml\s*$/mi.test(robots));

  // ---------- 5. .htaccess rules ----------
  section('Règles .htaccess');
  const htaccess = await fs.readFile(path.join(DIST, '.htaccess'), 'utf8');
  check('ErrorDocument 404 /404.html', /^\s*ErrorDocument 404 \/404\.html\s*$/m.test(htaccess));
  check('301 http/www -> https://diphant.fr (chemin + paramètres conservés)', /RewriteCond %\{HTTPS\} !=on \[OR\]\s*\r?\n\s*RewriteCond %\{HTTP_HOST\} \^www\\\. \[NC\]\s*\r?\n\s*RewriteCond %\{HTTP_HOST\} \^\(\?:www\\\.\)\?diphant\\\.fr\$ \[NC\]\s*\r?\n\s*RewriteRule \^ https:\/\/diphant\.fr%\{REQUEST_URI\} \[L,R=301\]/.test(htaccess));
  check('301 /index.html -> /', /RewriteCond %\{THE_REQUEST\} \\s\/index\\\.html\[\\s\?\] \[NC\]\s*\r?\n\s*RewriteRule \^index\\\.html\$ \/ \[L,R=301,QSA\]/.test(htaccess));
  check('301 /*/index.html -> /*/', /RewriteCond %\{THE_REQUEST\} \\s\/\+\(\.\+\?\)\/index\\\.html\[\\s\?\] \[NC\]\s*\r?\n\s*RewriteRule \^\(\.\+\)\/index\\\.html\$ \/\$1\/ \[L,R=301,QSA\]/.test(htaccess));
  check('301 /?lang=xx -> /xx/ (anciennes URL de langue)', /RewriteCond %\{QUERY_STRING\} \(\?:\^\|&\)lang=\(en\|fr\|ar\)\(\?:&\|\$\) \[NC\]\s*\r?\n\s*RewriteRule \^\$ \/%1\/ \[L,R=301\]/.test(htaccess));
  check('301 anciennes URL sans langue -> /en/...', htaccess.includes('RewriteRule ^((?:services|projects|team|contact)(?:/[^/]+)*?)/?$ /en/$1/ [L,R=301]'));
  check('Pas de repli automatique vers index.html (vrai 404)', !/RewriteRule\s+\.\s+\/index\.html/.test(htaccess));
  check('DirectoryIndex index.html', /DirectoryIndex index\.html/.test(htaccess));
  check('Options -MultiViews', /Options -MultiViews/.test(htaccess));

  // ---------- 6. Simulated requests ----------
  section('Requêtes simulées (rafraîchissement, redirections, 404)');
  const simulate = (scheme, host, rawPath) => {
    if ((scheme !== 'https' || /^www\./i.test(host)) && /^(?:www\.)?diphant\.fr$/i.test(host)) {
      return { status: 301, location: SITE + rawPath };
    }
    const [uriPath, query] = rawPath.split('?');
    const q = query ? `?${query}` : '';
    const langParam = query && query.match(/(?:^|&)lang=(en|fr|ar)(?:&|$)/i);
    if (uriPath === '/' && langParam) return { status: 301, location: SITE + `/${langParam[1].toLowerCase()}/` };
    const oldRoute = uriPath.match(/^\/((?:services|projects|team|contact)(?:\/[^/]+)*?)\/?$/);
    if (oldRoute) return { status: 301, location: `${SITE}/en/${oldRoute[1]}/` };
    if (/^\/index\.html$/i.test(uriPath)) return { status: 301, location: `/${q}` };
    const m = uriPath.match(/^\/(.+?)\/index\.html$/i);
    if (m) return { status: 301, location: `/${m[1]}/${q}` };
    const rel = decodeURIComponent(uriPath).replace(/^\/+/, '');
    const full = path.join(DIST, rel);
    const stat = fs.existsSync(full) ? fs.statSync(full) : null;
    if (stat && stat.isFile()) return { status: 200, file: `/${rel}` };
    if (stat && stat.isDirectory()) {
      const idx = path.join(full, 'index.html');
      if (fs.existsSync(idx)) {
        return uriPath.endsWith('/')
          ? { status: 200, file: `/${path.posix.join(rel, 'index.html')}` }
          : { status: 301, location: `${uriPath}/${q}` };
      }
      return { status: 403 };
    }
    return { status: 404, file: '/404.html' };
  };

  const canonicalCases = [
    ['http', 'diphant.fr', '/'], ['http', 'diphant.fr', '/fr/'],
    ['http', 'www.diphant.fr', '/ar/projects/e-tendering/?ref=google'],
    ['https', 'www.diphant.fr', '/fr/'],
  ];
  for (const [s, h, u] of canonicalCases) {
    const r = simulate(s, h, u);
    check(`${s}://${h}${u} -> 301 ${SITE}${u}`, r.status === 301 && r.location === SITE + u, `${r.status} ${r.location || ''}`);
  }
  for (const [u, expected] of [['/?lang=fr', SITE + '/fr/'], ['/?lang=ar', SITE + '/ar/'], ['/?lang=en', SITE + '/en/'], ['/team', SITE + '/en/team/'], ['/projects/ecommerce-webapp', SITE + '/en/projects/ecommerce-webapp/'], ['/services', SITE + '/en/services/']]) {
    const r = simulate('https', 'diphant.fr', u);
    check(`https://diphant.fr${u} -> 301 ${expected}`, r.status === 301 && r.location === expected, `${r.status} ${r.location || ''}`);
  }
  for (const [u, expected] of [['/index.html', '/'], ['/fr/index.html', '/fr/'], ['/en/index.html', '/en/'], ['/ar/index.html', '/ar/'], ['/fr/index.html?utm=1', '/fr/?utm=1']]) {
    const r = simulate('https', 'diphant.fr', u);
    check(`https://diphant.fr${u} -> 301 ${expected}`, r.status === 301 && r.location === expected, `${r.status} ${r.location || ''}`);
  }
  const refreshCases = ['/', '/fr/', '/en/', '/ar/', '/fr/services/', '/fr/projects/', '/ar/projects/', ...slugs.slice(0, 2).map((s) => `/fr/projects/${s}/`), '/sitemap.xml', '/robots.txt', '/logo.png', '/og-image.jpg'];
  for (const u of refreshCases) {
    const r = simulate('https', 'diphant.fr', u);
    check(`Rafraîchissement https://diphant.fr${u} -> 200`, r.status === 200, `${r.status} ${r.file || r.location || ''}`);
  }
  for (const u of ['/fr/page-inconnue/', '/ar/projects/projet-inexistant/', '/assets/absent.js', '/wp-login.php']) {
    const r = simulate('https', 'diphant.fr', u);
    check(`URL inconnue https://diphant.fr${u} -> 404`, r.status === 404 && r.file === '/404.html', `${r.status}`);
  }

  // ---------- Summary ----------
  const total = passed + failures.length;
  console.log(`\n========================================`);
  console.log(`Résultat : ${passed}/${total} vérifications OK — ${failures.length} échec(s)`);
  if (failures.length) {
    console.log('\nÉchecs :');
    failures.forEach((f) => console.log(`  - ${f}`));
    process.exit(1);
  }
  console.log('✅ dist/ est prêt pour Hostinger.');
}

main().catch((e) => {
  console.error('CHECK FAILED:', e);
  process.exit(1);
});

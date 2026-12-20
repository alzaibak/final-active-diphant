// Capture a clean screenshot of a web page (no browser UI, no watermark).
//
// Usage:
//   node scripts/screenshot.mjs <url> <output.png> [options]
//
// Options:
//   --width=1440        viewport width in pixels (default 1440)
//   --height=900        viewport height in pixels (default 900)
//   --full              capture the full page (default: viewport only)
//   --mobile            use a phone viewport (390x844, 2x pixel density)
//   --wait=3000         extra wait in ms after page load
//   --selector=".hero"  wait for this CSS selector before capturing
//   --scroll=600        scroll down N pixels before capturing
//   --click="Refuser"   click matching button/link text before capturing (comma-separated, first match)
//   --hide=".banner"    remove matching elements before capturing (comma-separated CSS selectors)
//
// Examples:
//   node scripts/screenshot.mjs https://eavoi.com/ src/content/projects/eavoi/01-cover.png --wait=4000
//   node scripts/screenshot.mjs https://example.com/ src/content/projects/mon-site/02-home.png --full
//   node scripts/screenshot.mjs https://example.com/ src/content/projects/mon-site/03-mobile.png --mobile

import puppeteer from "puppeteer";
import path from "path";
import fs from "fs-extra";

const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith("--"));
const flags = Object.fromEntries(
  args
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, ...rest] = a.replace(/^--/, "").split("=");
      return [k, rest.length ? rest.join("=") : true];
    })
);

const [url, output] = positional;
if (!url || !output) {
  console.error("Usage: node scripts/screenshot.mjs <url> <output.png> [--full] [--mobile] [--wait=3000]");
  process.exit(1);
}

const mobile = Boolean(flags.mobile);
const width = Number(flags.width || (mobile ? 390 : 1440));
const height = Number(flags.height || (mobile ? 844 : 900));
const wait = Number(flags.wait || 3000);
const scroll = Number(flags.scroll || 0);
const fullPage = Boolean(flags.full);

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--lang=fr-FR"],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: mobile ? 2 : 1 });
  await page.setUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
  );

  page.on("dialog", (d) => d.dismiss().catch(() => {}));

  console.log(`→ ${url}`);
  await page.goto(url, { waitUntil: "networkidle2", timeout: 60000 }).catch(async (e) => {
    console.warn(`  networkidle2 timeout (${e.message}); retrying with domcontentloaded`);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  });

  if (flags.selector) {
    await page.waitForSelector(String(flags.selector), { timeout: 15000 }).catch(() => {
      console.warn(`  selector not found: ${flags.selector}`);
    });
  }

  await new Promise((r) => setTimeout(r, wait));

  // Click buttons/links by text (e.g. cookie consent: --click="Refuser,Tout accepter").
  if (flags.click) {
    const labels = String(flags.click).split(",").map((s) => s.trim()).filter(Boolean);
    for (const label of labels) {
      const clicked = await page.evaluate((text) => {
        const els = Array.from(document.querySelectorAll("button, a, [role='button']"));
        const match = els.find((el) => {
          const haystack = ((el.textContent || "") + " " + (el.getAttribute("aria-label") || "")).replace(/\s+/g, " ").trim().toLowerCase();
          return haystack.includes(text.toLowerCase());
        });
        if (match) {
          match.click();
          return (match.textContent || "").trim().slice(0, 40);
        }
        return null;
      }, label);
      if (clicked) console.log(`  clicked: "${clicked}"`);
    }
    await new Promise((r) => setTimeout(r, 800));
  }

  if (scroll) {
    await page.evaluate((y) => window.scrollTo(0, y), scroll);
    await new Promise((r) => setTimeout(r, 1000));
  }

  // Hide common overlays that block the view (cookie banners, dev badges, scrollbars).
  await page.evaluate((hideSelectors) => {
    document.documentElement.style.scrollbarWidth = "none";
    document.body.style.overflowX = "hidden";
    const sels = [
      "#vite-plugin-checker-error-overlay",
      "vite-error-overlay",
      "[data-nextjs-toast]",
      "#webpack-dev-server-client-overlay",
      ...hideSelectors,
    ];
    document.querySelectorAll(sels.join(",")).forEach((el) => el.remove());
  }, flags.hide ? String(flags.hide).split(",").map((s) => s.trim()).filter(Boolean) : []);

  const outPath = path.resolve(output);
  await fs.ensureDir(path.dirname(outPath));
  await page.screenshot({ path: outPath, fullPage, type: "png" });

  const title = await page.title();
  const info = await page.evaluate(() => ({
    h1: document.querySelector("h1")?.textContent?.trim().slice(0, 90) || "",
    text: (document.body?.innerText || "").replace(/\s+/g, " ").slice(0, 150),
    height: document.documentElement.scrollHeight,
  }));
  console.log(`✅ saved ${outPath} (${(fs.statSync(outPath).size / 1024).toFixed(0)} KB)`);
  console.log(`   title: ${title}`);
  console.log(`   h1: ${info.h1}`);
  console.log(`   text: ${info.text}`);
  console.log(`   page height: ${info.height}px`);
} catch (err) {
  console.error("❌ screenshot failed:", err.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}

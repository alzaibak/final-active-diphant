// Temporary verification script (deleted after use).
import puppeteer from "puppeteer";
import path from "path";

const BASE = "http://127.0.0.1:5210";
const OUT = process.argv[2] || ".";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--lang=fr-FR"],
});
const results = [];
const errors = [];
const check = (name, ok, detail = "") =>
  results.push(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  const externalFontRequests = [];
  page.on("request", (r) => {
    const u = r.url();
    if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(u)) externalFontRequests.push(u);
  });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/404/.test(m.text())) errors.push("console: " + m.text());
  });

  // FR 404, dark
  await page.goto(BASE + "/fr/page-inconnue", { waitUntil: "networkidle2", timeout: 60000 });
  await sleep(1800);
  let info = await page.evaluate(() => ({
    h1: document.querySelector("h1")?.textContent?.trim(),
    text: document.body.innerText.replace(/\s+/g, " ").trim(),
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    htmlClass: document.documentElement.className,
    navs: document.querySelectorAll("nav").length,
    linkHref: document.querySelector("main a")?.getAttribute("href"),
    fontFamily: getComputedStyle(document.querySelector("h1")).fontFamily,
    outfitLoaded: document.fonts.check("600 16px Outfit"),
    bg: getComputedStyle(document.body).backgroundColor,
  }));
  console.log("FR404:", JSON.stringify(info));
  check("FR 404 h1 is French", info.h1 === "Page introuvable", info.h1);
  check("FR 404 has French description", info.text.includes("La page que vous cherchez n'existe pas ou a été déplacée."));
  check("FR 404 has back-home button to /fr/", info.text.includes("Retour à l'accueil") && info.linkHref === "/fr/", String(info.linkHref));
  check("FR 404 html lang/dir", info.lang === "fr" && info.dir === "ltr", `${info.lang}/${info.dir}`);
  check("single navbar on 404", info.navs === 1, "navs: " + info.navs);
  check("no Google Fonts request (local Outfit only)", externalFontRequests.length === 0, JSON.stringify(externalFontRequests));
  check("Outfit loaded locally", /Outfit/.test(info.fontFamily) && info.outfitLoaded, info.fontFamily);
  check("dark default on 404", /dark/.test(info.htmlClass), info.htmlClass);
  await page.screenshot({ path: path.join(OUT, "404-fr-dark.png") });

  // light mode on 404
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll("button[aria-label]")).find(
      (el) => el.offsetParent !== null && /mode clair/.test(el.getAttribute("aria-label") || "")
    );
    b?.click();
  });
  await sleep(500);
  const light = await page.evaluate(() => ({
    htmlClass: document.documentElement.className,
    bg: getComputedStyle(document.body).backgroundColor,
  }));
  check("light mode applies on 404", /light/.test(light.htmlClass) && light.bg !== info.bg, JSON.stringify(light));
  await page.screenshot({ path: path.join(OUT, "404-fr-light.png") });
  // reset to dark
  await page.evaluate(() => {
    const b = Array.from(document.querySelectorAll("button[aria-label]")).find(
      (el) => el.offsetParent !== null && /mode sombre/.test(el.getAttribute("aria-label") || "")
    );
    b?.click();
  });
  await sleep(400);

  // button returns to localized home
  await page.click("main a");
  await sleep(1800);
  const home = await page.evaluate(() => ({
    url: location.pathname,
    h1: document.querySelector("h1")?.textContent?.trim(),
    heroImgs: Array.from(document.querySelectorAll("#hero img")).filter((i) => i.complete && i.naturalWidth > 0).length,
  }));
  check("back-home link returns to /fr/ home", home.url === "/fr/" && home.heroImgs === 2, JSON.stringify(home));

  // EN + AR 404
  await page.goto(BASE + "/en/page-inconnue", { waitUntil: "networkidle2", timeout: 60000 });
  await sleep(1000);
  let en = await page.evaluate(() => ({ h1: document.querySelector("h1")?.textContent?.trim(), lang: document.documentElement.lang }));
  check("EN 404 localized", en.h1 === "Page not found" && en.lang === "en", JSON.stringify(en));
  await page.goto(BASE + "/ar/page-inconnue", { waitUntil: "networkidle2", timeout: 60000 });
  await sleep(1000);
  let ar = await page.evaluate(() => ({ h1: document.querySelector("h1")?.textContent?.trim(), dir: document.documentElement.dir, lang: document.documentElement.lang }));
  check("AR 404 localized + rtl", ar.h1 === "الصفحة غير موجودة" && ar.dir === "rtl" && ar.lang === "ar", JSON.stringify(ar));

  // Home FR text checks (cleanup of FR copy)
  await page.goto(BASE + "/fr/", { waitUntil: "networkidle2", timeout: 60000 });
  await sleep(1800);
  const homeText = await page.evaluate(() => document.body.innerText);
  check("no 'Plannification' left on home", !/Plannification/.test(homeText));
  check("'Planification' present on home", /Planification/.test(homeText));
  await page.goto(BASE + "/fr/projects", { waitUntil: "networkidle2", timeout: 60000 });
  await sleep(1200);
  const proj = await page.evaluate(() => ({ title: document.querySelector("h1")?.textContent?.trim(), text: document.body.innerText }));
  check("projects page title is 'Nos projets'", /Nos projets/.test(proj.text) && !/Nos Projets/.test(proj.text), proj.title);
} catch (e) {
  errors.push("script: " + e.message);
}

console.log("\n" + results.join("\n"));
console.log("\nERRORS (" + errors.length + "):");
errors.forEach((e) => console.log("  " + e));
await browser.close();
process.exitCode = results.some((r) => r.startsWith("FAIL")) || errors.length ? 1 : 0;

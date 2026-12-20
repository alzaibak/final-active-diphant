# Diphant — site de l'agence

Site React + Vite (FR / EN / AR) présentant Diphant et ses projets.

## Commandes

```bash
npm run dev       # serveur local
npm run build     # build + pré-rendu 3 langues + sitemap + vérification automatique de dist/
npm run check:dist # vérifie dist/ seul (langues, titres, canonique, hreflang, images OG, sitemap, .htaccess)
npm run og:project -- <slug> [--force]  # (re)génère l'image OG 1200x630 d'un projet (--all pour tous)
npm run preview   # prévisualiser le dossier dist/
```

`npm run build` lance `vite build`, puis `scripts/prerender.js` (pages 3 langues, sitemap,
images OG de projet manquantes ou dont la couverture a changé), puis `npm run check:dist`
(le build échoue si une vérification de `dist/` échoue). Le pré-rendu crée
une page HTML statique par page et par langue dans `dist/` :

- `/en/…`, `/fr/…`, `/ar/…` pour l'accueil, Services, Projets, Équipe et Contact ;
- une page par projet dans chaque langue (ex. `dist/fr/projects/e-tendering/index.html`) ;
- pour chaque page : `<html lang>` (et `dir="rtl"` en arabe), titre et description
  localisés, canonique vers la page elle-même, liens `hreflang` (`en`, `fr`, `ar`,
  `x-default`), Open Graph et données structurées ;
- `dist/sitemap.xml` (toutes les pages × 3 langues, avec `hreflang`) et mise à jour
  de `public/sitemap.xml`.

Le dossier `dist/` contient aussi `.htaccess` (redirections 301 de `http://` et
`www.diphant.fr` vers `https://diphant.fr`, des URL `.../index.html` vers leur URL
propre, vraie page 404 pour les URL inconnues) et `404.html`.

## Mise en ligne sur Hostinger

1. Lance `npm run build` et attends le message « Prerendering complete ».
2. Envoie **tout le contenu de `dist/`** dans `public_html` (pas le dossier `dist`
   lui-même) : `index.html`, `.htaccess` (fichier caché), `404.html`, `robots.txt`,
   `sitemap.xml`, les dossiers `en/`, `fr/`, `ar/`, `assets/`, `images/` et les favicons.
3. Vide le cache Hostinger (hPanel → Avancé → Gestionnaire de cache).
4. Dans Google Search Console, renvoie `https://diphant.fr/sitemap.xml`.

## Ajouter un projet

Chaque projet est un dossier dans `src/content/projects/<slug>/` avec un fichier
`project.json` et ses images. Le site détecte les dossiers automatiquement.

```bash
npm run new-project -- mon-projet "Mon Projet" --url=https://mon-site.com
```

Voir le guide complet : [AJOUTER-UN-PROJET.md](./AJOUTER-UN-PROJET.md).

## Captures d'écran

```bash
npm run screenshot -- <url> <fichier-de-sortie.png> [--full] [--mobile] [--click="Refuser"] [--wait=4000]
```

## Marketing

Voir le plan marketing complet : [PLAN-MARKETING.md](./PLAN-MARKETING.md).

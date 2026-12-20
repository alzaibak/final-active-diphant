# Ajouter un projet au portfolio

Chaque projet est un simple dossier dans `src/content/projects/`.
Le site le détecte tout seul : pas d'import à ajouter, pas de code à modifier.

```
src/content/projects/
├── ai-stories/
│   ├── project.json      ← textes du projet (FR / EN / AR)
│   ├── 01-cover.jpg      ← 1re image = image de couverture
│   ├── 02-arabe.jpg
│   └── ...
├── e-tendering/
├── ecommerce-webapp/
├── architecture-website/
└── online-notes-app/
```

## Méthode rapide (recommandée)

1. Crée le dossier et le fichier `project.json` avec le modèle :

   ```bash
   npm run new-project -- mon-projet "Mon Projet"
   ```

   Pour aussi prendre la capture d'écran de couverture depuis une URL :

   ```bash
   npm run new-project -- mon-projet "Mon Projet" --url=https://mon-site.com
   ```

   Le script crée `src/content/projects/mon-projet/project.json` avec un numéro
   d'ordre automatique. Il refuse d'écraser un dossier existant. Avec `--url`, il
   prend aussi la capture de couverture et génère tout de suite l'image de partage
   `public/og/projects/mon-projet.jpg`.

2. Copie tes captures d'écran dans `src/content/projects/mon-projet/`.
   - La **première image** (ordre alphabétique) sert de couverture.
   - Nomme-les `01-cover.jpg`, `02-page.jpg`, `03-page.jpg`, etc.
   - Formats acceptés : `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`.
   - L'image de partage 1200×630 (`public/og/projects/mon-projet.jpg`) est
     fabriquée à partir de cette couverture : voir « Image de partage (Open Graph) ».

3. Ouvre `project.json` et remplace les textes (FR / EN / AR), les tags, les
   fonctionnalités et, si besoin, l'URL du site en ligne (`liveUrl`).

4. (Re)génère l'image de partage si tu as ajouté ou changé la couverture :

   ```bash
   npm run og:project -- mon-projet
   ```

   `npm run build` le fait aussi automatiquement si elle manque ou si la couverture
   est plus récente.

5. Lance `npm run dev`. Le projet apparaît dans `/fr/projects`, sa page est
   `/fr/projects/mon-projet`. Au prochain `npm run build`, il est pré-rendu en
   anglais, français et arabe (avec son titre et sa description dans chaque langue),
   ajouté au sitemap, et `check:dist` vérifie la page et son image de partage.

## Prendre une capture d'écran propre avec le site

```bash
npm run screenshot -- https://mon-site.com/ src/content/projects/mon-projet/02-home.jpg --wait=4000
```

Options utiles :

| Option | Effet |
| --- | --- |
| `--full` | Capture toute la page (pas seulement l'écran visible) |
| `--mobile` | Format téléphone (390 × 844) |
| `--click="Refuser,Accepter"` | Clique un bouton (bannière cookies, visite guidée...) avant la capture |
| `--scroll=800` | Descend de 800 px avant la capture |
| `--selector=".hero"` | Attend qu'un élément CSS soit affiché |
| `--wait=4000` | Attend 4 secondes de plus après le chargement |
| `--width=1440 --height=900` | Taille de la fenêtre |

Exemple complet :

```bash
npm run screenshot -- http://127.0.0.1:8081/ src/content/projects/mon-projet/01-cover.jpg --click="Refuser,Fermer la visite guidée"
```

## Image de partage (Open Graph)

Chaque page projet utilise une image de partage 1200×630 :
`public/og/projects/<slug>.jpg` (ex. `public/og/projects/mon-projet.jpg`).
Elle sert dans Google, WhatsApp, Facebook, LinkedIn, X, etc. Le visuel reprend la
couverture du projet (recadrée en 1200×630) avec un dégradé sombre, le logo
Diphant, « Diphant » et « diphant.fr ».

**Génération automatique**

- `npm run build` (via `scripts/prerender.js`) crée l'image si elle manque ou si la
  couverture est plus récente que l'image, dans `public/og/projects/<slug>.jpg` et
  `dist/og/projects/<slug>.jpg`.
- `npm run new-project -- mon-projet "Mon Projet" --url=https://mon-site.com` la
  crée tout de suite après la capture de couverture.
- S'il n'y a encore aucune image dans le dossier du projet, une carte Diphant par
  défaut est générée.

**Génération manuelle** (utile après avoir ajouté ou remplacé la couverture)

```bash
npm run og:project -- mon-projet           # un projet (seulement si manquante ou couverture modifiée)
npm run og:project -- mon-projet --force   # force la régénération
npm run og:project -- --all                # tous les projets à mettre à jour
```

Le script utilise la première image du dossier (même ordre que le site, ex.
`01-cover.jpg`). Les images générées sont copiées dans `dist/og/projects/` si le
dossier `dist/` existe. Ne supprime pas `public/og/projects/<slug>.jpg` : sans elle,
`npm run build` échoue à l'étape `check:dist` (elle est normalement recréée avant).

## Le fichier `project.json`

Seul `title` est obligatoire. Tout le reste est facultatif.
Un texte peut être une simple chaîne (identique en FR/EN/AR) ou un objet
`{ "en": "...", "fr": "...", "ar": "..." }`.

```json
{
  "order": 6,
  "title": { "en": "My Project", "fr": "Mon Projet", "ar": "مشروعي" },
  "category": "webapp",
  "description": { "en": "Short text", "fr": "Texte court", "ar": "نص قصير" },
  "fullDescription": { "en": "Long text", "fr": "Texte long", "ar": "نص طويل" },
  "tags": ["React", "Node.js", "MySQL"],
  "client": "Client name",
  "year": "2026",
  "liveUrl": "https://mon-site.com",
  "captions": {
    "01-cover.jpg": { "en": "Homepage", "fr": "Page d'accueil", "ar": "الصفحة الرئيسية" },
    "02-page.jpg": "Page produits"
  },
  "features": [
    {
      "icon": "Sparkles",
      "title": { "en": "Feature", "fr": "Fonctionnalité", "ar": "ميزة" },
      "description": { "en": "What it does", "fr": "Ce qu'elle fait", "ar": "ما تفعله" }
    }
  ],
  "overview": {
    "title": { "en": "Overview", "fr": "Présentation", "ar": "نظرة عامة" },
    "description": { "en": "Overview text", "fr": "Texte de présentation", "ar": "نص التعريف" }
  }
}
```

### Champs

| Champ | Rôle |
| --- | --- |
| `order` | Ordre d'affichage (1 = en premier sur la page d'accueil). Défaut : 999 |
| `title` | Titre du projet (obligatoire) |
| `category` | `website`, `webapp`, `mobileapp`, `marketing` ou `branding` |
| `description` | Texte court affiché sur les cartes |
| `fullDescription` | Texte long de la page projet (défaut : `description`) |
| `tags` | Liste de technologies |
| `client`, `year`, `liveUrl` | Infos affichées en haut de la page projet ; `liveUrl` ajoute le bouton « Voir en direct » |
| `captions` | Légendes des images. Clé = nom du fichier image. Sans légende, le nom du fichier est transformé en texte lisible (`02-page-produits.jpg` → « Page produits ») |
| `features` | Cartes « Fonctionnalités clés ». `icon` = nom d'icône Lucide (ex. `Sparkles`, `Shield`, `CreditCard`, `Users`, `BarChart3`, `BookOpen`, `Smartphone`, `Globe`...). Icône inconnue → icône `Package` |
| `overview` | Bloc « présentation » avec titre, texte et image (par défaut la 1re image) |
| `images` | **Inutile de le remplir** : les images du dossier sont détectées automatiquement |

### Images

- Les images sont triées par nom de fichier (ordre naturel : `2-...` avant `10-...`).
- La première image est la couverture (page d'accueil + page Projets).
- Les légendes suivent le même ordre.
- Garde des images légères (largeur 1440 px, format `.jpg` ou `.webp`) pour un site rapide.

## Category et icônes

- Catégories : `website`, `webapp`, `mobileapp`, `marketing`, `branding`.
- Icônes disponibles dans la page projet : voir `iconMap` dans `src/pages/ProjectDetail.tsx`.
  Pour en ajouter une : importe l'icône depuis `lucide-react` et ajoute-la à `iconMap`.

## Vérifier avant la mise en ligne

```bash
npm run build        # build + pré-rendu 3 langues + images OG + sitemap + vérification de dist/
npm run check:dist   # vérifie dist/ seul (pages, langues, SEO, images OG, sitemap, .htaccess)
```

`npm run build` lance `vite build`, puis `scripts/prerender.js`, puis `npm run check:dist`.
Si une vérification échoue (page manquante, titre, `hreflang`, image OG absente ou
pas en 1200×630, sitemap incohérent, règle `.htaccess`...), le build s'arrête en
erreur. Le pré-rendu génère dans `dist/` :

- une page HTML statique par page et par langue (`/en/…`, `/fr/…`, `/ar/…`), y compris
  une page pour chaque projet (ex. `dist/fr/projects/mon-projet/index.html`) ;
- pour chaque page : `<html lang>` (`dir="rtl"` en arabe), titre et description
  localisés, canonique vers la page elle-même, liens `hreflang` (`en`, `fr`, `ar`,
  `x-default`), Open Graph (image par langue pour les pages fixes, image du projet
  `og/projects/<slug>.jpg` pour les pages projet) ;
- l'image de partage du projet `og/projects/<slug>.jpg` si elle manque ou si la
  couverture a changé (voir « Image de partage (Open Graph) ») ;
- `dist/sitemap.xml` et `public/sitemap.xml` avec toutes les pages × 3 langues ;
- `.htaccess` (redirections 301, vraie page 404 pour les URL inconnues) et `404.html`.

Ensuite, envoie **tout le contenu de `dist/`** sur Hostinger, dans `public_html` :
`index.html`, `.htaccess` (fichier caché), `404.html`, `robots.txt`, `sitemap.xml`,
`logo.png`, `og-image.jpg`, les dossiers `en/`, `fr/`, `ar/`, `assets/`, `images/`,
`og/` et les favicons. N'envoie pas le dossier `dist` lui-même. Vide le cache
Hostinger, puis renvoie
`https://diphant.fr/sitemap.xml` dans Google Search Console.

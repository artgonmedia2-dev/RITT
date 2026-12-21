# LUX BAL — API (Express)

Backend du site LUX BAL / OFEIR LEGACY : catalogue, commandes avec réservation des pièces,
virement bancaire, devis gros & export, comptes clients, contenus, administration avec rôles, connecteur TAJER.

- **Express 5 + TypeScript** (exécuté avec `tsx`), validation **zod**, **JWT** + bcrypt.
- **PostgreSQL** en production (`DATABASE_URL`, ex. Neon / Supabase / Vercel Postgres).
  En local et en test, une base PostgreSQL embarquée (**PGlite**) est utilisée automatiquement.
- Le schéma (`src/db/schema.ts`) est appliqué au démarrage ; les données de départ (paramètres, catégories,
  zones de livraison, devises, pages, FAQ, articles et produits de démonstration) sont insérées si la base est vide.

## Démarrer

```bash
cp .env.example .env   # puis compléter
npm install
npm run dev            # http://localhost:4000
npm test               # 17 tests d'intégration (base en mémoire)
```

Le premier administrateur est créé à partir de `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

## Rôles

| Rôle | Accès |
|---|---|
| `admin` | tout (équipe, paramètres, coordonnées bancaires) |
| `catalog` | produits, catégories, médias, TAJER |
| `orders` | commandes, paiements, devis, livraison, devises |
| `content` | pages, bannières, journal, FAQ, newsletter |

## Points d'entrée principaux

Public : `GET /api/products` (filtres `universe, category, gender, condition, grade, brand, size, color, min_price,
max_price, promo, new_days, featured, q, sort=new|price_asc|price_desc|relevance, page, per_page, lang`) ·
`GET /api/products/:slug` · `GET /api/categories` · `POST /api/shipping/quote` · `POST /api/checkout` ·
`GET /api/orders/track?number=&email=` · `POST /api/orders/:number/payment-sent` · `POST /api/quotes` ·
`GET /api/pages/:slug` · `GET /api/posts[/:slug]` · `GET /api/faqs` · `GET /api/banners` · `GET /api/currencies?country=` ·
`GET /api/shipping-zones` · `GET /api/settings` · `POST /api/newsletter` · `GET /api/sitemap` · `GET /media/:id`.

Compte : `POST /api/auth/register|login|forgot|reset` · `GET|PATCH /api/me` · `GET /api/me/orders`.

Administration (`Authorization: Bearer …`) : `/api/admin/stats`, `/products`, `/categories`, `/media`, `/orders`,
`/quotes`, `/pages`, `/banners`, `/posts`, `/faqs`, `/shipping-zones`, `/currencies`, `/settings/:key`, `/users`,
`/newsletter`, `/tajer`, `/tajer/sync`.

## Réservation & double vente

La validation de commande verrouille chaque produit (`SELECT … FOR UPDATE`) dans une transaction : une pièce unique
passe en **réservée** pendant `RESERVATION_HOURS` (48 h par défaut). Sans paiement, la commande est annulée
automatiquement et la pièce revient en vente. Paiement validé → **vendu** ; annulation / remboursement → remise en stock.

## Déploiement sur Vercel

Créer un projet Vercel avec *Root Directory* = `luxbal-api` (fonction `api/index.ts`, toutes les routes y sont réécrites),
puis définir `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS=https://www.luxbal.com`, `SITE_URL`, `ADMIN_EMAIL`,
`ADMIN_PASSWORD` (et `SMTP_URL`, `MAIL_ADMIN`, `TAJER_*` si besoin). L'API peut aussi tourner sur Render / Railway
avec `npm start`.

Cocher les environnements **Production** et **Preview** pour chaque variable, puis redéployer : une variable ajoutée
ne s'applique qu'aux déploiements suivants. S'il manque une variable obligatoire, toutes les routes répondent
`503 {"error":"configuration","missing":["JWT_SECRET", …]}` (noms seulement, jamais les valeurs). Seul `public/`
est servi en statique, le reste du dossier n'est pas publié.

## TAJER

`src/services/tajer.ts` contient l'interface de synchronisation (correspondance SKU / `tajer_id`, journal `sync_logs`).
L'appel réel à l'API TAJER est à finaliser dès réception de sa documentation et de la clé d'accès.

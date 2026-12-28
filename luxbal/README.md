# LUX BAL · OFEIR LEGACY — site e-commerce (Next.js)

Site public trilingue (FR / EN / AR en RTL) et back-office, branchés sur l'API Express `../luxbal-api`.

## Démarrer en local

```bash
# 1) API (base PostgreSQL embarquée, données de démonstration)
cd ../luxbal-api && npm install && ADMIN_EMAIL=admin@luxbal.com ADMIN_PASSWORD=motdepasse-admin npm run dev
# 2) Site
cd ../luxbal && npm install && API_URL=http://localhost:4000 npm run dev   # http://localhost:3000
```

Back-office : `http://localhost:3000/admin`. Mode d'emploi pour l'équipe : [GUIDE-EQUIPE.md](GUIDE-EQUIPE.md).

## Variables d'environnement (projet Vercel « luxbal »)

| Variable | Rôle |
|---|---|
| `API_URL` | URL publique de l'API Express (ex. `https://luxbal-api.vercel.app`) — `/api/*` et `/media/*` y sont réécrits |
| `NEXT_PUBLIC_SITE_URL` | `https://www.luxbal.com` (canoniques, hreflang, sitemap) |

Si l'API est indisponible, le site reste en ligne : les pages affichent un message de repli et le contact WhatsApp.

## Structure

- `app/[lang]/[...slug]` : toutes les rubriques et sous-rubriques, créées depuis l'admin (`/homme/chemises`…) ; une adresse renommée redirige (308).
- `app/[lang]/…` : pages fixes — accueil, `collections/[slug]`, `produit/[slug]`, `recherche`, `professionnels`, `demande-devis`,
  `ofeir-legacy` (univers sombre), `vente-en-gros`, `export-distribution`, `a-propos`, `contact`, `journal`, `faq`,
  `infos/[slug]` (CGV, livraison…), `panier`, `commande`, `commande/confirmation`, `suivi`, `compte`.
- `components/MainNav.tsx` : mega menu et menu mobile, construits à partir de `/api/menu`.
- `components/shop/ProProvider.tsx` : compte et tarifs professionnels. Ces prix ne sont **jamais** rendus dans les pages (publiques et en cache) :
  le navigateur les demande à `/api/pricing` une fois le compte vérifié.
- `app/admin/…` : back-office (rôles admin / catalogue / commandes / contenus) — produits, catégories, collections, marques et couleurs,
  commandes, devis, clients professionnels et tarifs, contenus, paramètres.
- `proxy.ts` : redirige `/` et les URL sans langue vers `/fr`, `/en` ou `/ar` (cookie puis `Accept-Language`).
- `app/sitemap.ts`, `app/robots.ts`, JSON-LD (Organization, WebSite, Product, BreadcrumbList, Article, FAQPage), hreflang.
- `public/demo/` : visuels de démonstration à remplacer par les vraies photos produits (téléversées depuis l'admin).

Le build utilise webpack (`next build --webpack`) — voir `next.config.ts`.

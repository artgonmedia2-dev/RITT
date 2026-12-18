# LUX BAL · Ofeir Legacy — site vitrine (Next.js 16)

Site de 2 pages construit à partir de la carte de visite de la marque :

- `/` — Accueil : monogrammes LB | Ofeir, slogan « كل قطعة عندها حكاية », nos deux marques, nos services (gros, détail, import & export).
- `/contact` — Téléphones (Marwan, Badr) avec WhatsApp, adresse, sites web, réseaux sociaux, formulaire qui ouvre WhatsApp, carte Google Maps.

## Lancer

```bash
cd luxbal
npm install
npm run dev
```

## Où modifier

- Informations (téléphones, adresse, réseaux) : `lib/site.ts`
- Couleurs de la marque : `app/globals.css` (`@theme`)
- Logos : `public/brand/` (extraits de la carte ; à remplacer par les fichiers originaux haute définition si disponibles)

// Toutes les informations de la marque, extraites de la carte de visite.
export const site = {
  name: "LUX BAL",
  slogan: "Le LUX des vêtements d'occasion",
  tagline: {
    ar: "كل قطعة عندها حكاية",
    en: "Every piece has a story",
    fr: "Chaque pièce a son histoire",
  },
  services: {
    en: ["Wholesale", "Retail", "Import & Export"],
    fr: ["Gros", "Détail", "Importation & Exportation"],
  },
  phones: [
    { name: "Marwan", nameAr: "مروان", display: "+212 (0)663 61 62 28", tel: "+212663616228", wa: "212663616228" },
    { name: "Badr", nameAr: "بدر", display: "+212 (0)630 01 99 92", tel: "+212630019992", wa: "212630019992" },
  ],
  address: {
    fr: "Qorea, Sidi Maarouf 03 rue 06",
    ar: "القريعة، سيدي معروف، زنقة 3، رقم 6",
    mapsQuery: "Sidi Maarouf, Casablanca, Maroc",
  },
  websites: [
    { label: "www.LUXBAL.com", href: "https://www.luxbal.com" },
    { label: "www.OFEIRLEGACY.com", href: "https://www.ofeirlegacy.com" },
  ],
  socials: [
    { network: "tiktok", label: "Mr le Gestionnaire", href: "https://www.tiktok.com/search?q=Mr%20le%20Gestionnaire" },
    { network: "facebook", label: "Le Gestionnaire UK", href: "https://www.facebook.com/search/top?q=Le%20Gestionnaire%20UK" },
    { network: "instagram", label: "Luxbal.ofeirlegacy.qorea", href: "https://www.instagram.com/luxbal.ofeirlegacy.qorea/" },
  ],
} as const;

export type SocialNetwork = (typeof site.socials)[number]["network"];

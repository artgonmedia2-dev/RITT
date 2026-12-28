/**
 * Arborescence officielle (cahier des modifications du 27/12/2026, §2 et §3).
 * Elle est installée une seule fois ; ensuite tout se gère dans l'administration.
 */
import type { Rule } from "../services/taxonomy.ts";

export type T3 = { fr: string; en: string; ar: string };
const t = (fr: string, en: string, ar: string): T3 => ({ fr, en, ar });

export interface Node {
  slug: string;
  name: T3;
  description?: T3;
  /** Slug de l'ancienne catégorie reprise telle quelle (les produits liés sont conservés). */
  legacy?: string;
  universe?: "luxbal" | "ofeir";
  rule?: Rule;
  link?: string;
  filters?: string[];
  in_menu?: boolean;
  children?: Node[];
}

const JEANS = t("Jeans & Pantalons", "Jeans & Trousers", "جينز وسراويل");
const SHORTS = t("Shorts & Bermudas", "Shorts & Bermudas", "شورتات وبرمودا");
const SPORT = t("Vêtements de sport", "Sportswear", "ملابس رياضية");
const SWEATS = t("Sweats & Hoodies", "Sweatshirts & Hoodies", "سويت شيرت وهوديز");
const HOMME = t("Homme", "Men", "رجال");
const FEMME = t("Femme", "Women", "نساء");
const ENFANT = t("Enfant", "Kids", "أطفال");
const CHAUSSURES = t("Chaussures", "Shoes", "أحذية");
const ACCESSOIRES = t("Accessoires", "Accessories", "إكسسوارات");

const WEAR_FILTERS = ["season", "condition", "grade", "size", "brand", "color", "price", "availability", "sale_unit", "origin"];

export const TREE: Node[] = [
  {
    slug: "nouveautes",
    name: t("Nouveautés", "New in", "وصل حديثاً"),
    description: t("Les dernières pièces arrivées en boutique.", "The latest pieces to arrive.", "آخر القطع التي وصلت."),
    rule: { latest: 60 },
    children: [
      { slug: "derniers-arrivages", name: t("Derniers arrivages", "Latest arrivals", "آخر الوافدات"), rule: { latest: 24 } },
      { slug: "nouveaux-produits", name: t("Nouveaux produits", "New products", "منتجات جديدة"), rule: { new_days: 30 } },
      { slug: "nouveaux-lots", name: t("Nouveaux lots", "New lots", "حزم جديدة"), rule: { channel: "wholesale", sale_unit: ["lot"], new_days: 90 } },
    ],
  },
  {
    slug: "homme",
    legacy: "homme",
    name: HOMME,
    description: t(
      "Vestes, chemises, mailles et jeans de grandes marques, sélectionnés pièce par pièce.",
      "Jackets, shirts, knitwear and jeans from leading brands, selected piece by piece.",
      "سترات وقمصان وملابس صوفية وجينز من ماركات كبرى، مختارة قطعة بقطعة.",
    ),
    rule: { gender: ["homme"] },
    filters: WEAR_FILTERS,
    children: [
      { slug: "jeans-pantalons", name: JEANS },
      { slug: "t-shirts-polos", name: t("T-shirts & Polos", "T-shirts & Polos", "تيشيرتات وبولو") },
      { slug: "chemises", name: t("Chemises", "Shirts", "قمصان") },
      { slug: "sweats-hoodies", name: SWEATS },
      { slug: "pulls-maille", name: t("Pulls & Maille", "Sweaters & Knitwear", "كنزات وملابس محبوكة") },
      { slug: "vestes-blousons", name: t("Vestes & Blousons", "Jackets & Bombers", "سترات وجاكيتات") },
      { slug: "manteaux-parkas", name: t("Manteaux & Parkas", "Coats & Parkas", "معاطف وباركا") },
      { slug: "costumes-blazers", name: t("Costumes & Blazers", "Suits & Blazers", "بدلات وبليزر") },
      { slug: "shorts-bermudas", name: SHORTS },
      { slug: "vetements-de-sport", name: SPORT },
      { slug: "sous-vetements-pyjamas", name: t("Sous-vêtements & Pyjamas", "Underwear & Pyjamas", "ملابس داخلية وبيجامات") },
    ],
  },
  {
    slug: "femme",
    legacy: "femme",
    name: FEMME,
    description: t(
      "Manteaux, robes, blouses et mailles premium, contrôlés et classés selon leur état.",
      "Premium coats, dresses, blouses and knitwear, inspected and graded.",
      "معاطف وفساتين وبلوزات فاخرة، مفحوصة ومصنفة حسب حالتها.",
    ),
    rule: { gender: ["femme"] },
    filters: WEAR_FILTERS,
    children: [
      { slug: "jeans-pantalons", name: JEANS },
      { slug: "t-shirts-tops", name: t("T-shirts & Tops", "T-shirts & Tops", "تيشيرتات وتوبات") },
      { slug: "chemises-blouses", name: t("Chemises & Blouses", "Shirts & Blouses", "قمصان وبلوزات") },
      { slug: "robes", name: t("Robes", "Dresses", "فساتين") },
      { slug: "jupes", name: t("Jupes", "Skirts", "تنانير") },
      { slug: "sweats-hoodies", name: SWEATS },
      { slug: "pulls-cardigans", name: t("Pulls & Cardigans", "Sweaters & Cardigans", "كنزات وكارديغان") },
      { slug: "vestes-blazers", name: t("Vestes & Blazers", "Jackets & Blazers", "سترات وبليزر") },
      { slug: "manteaux-doudounes", name: t("Manteaux & Doudounes", "Coats & Puffers", "معاطف وجاكيتات مبطنة") },
      { slug: "ensembles-combinaisons", name: t("Ensembles & Combinaisons", "Sets & Jumpsuits", "أطقم وجمبسوت") },
      { slug: "shorts-bermudas", name: SHORTS },
      { slug: "vetements-de-sport", name: SPORT },
      { slug: "lingerie-pyjamas", name: t("Lingerie & Pyjamas", "Lingerie & Pyjamas", "لانجري وبيجامات") },
    ],
  },
  {
    slug: "enfant",
    legacy: "enfant",
    name: ENFANT,
    description: t("Des vêtements de qualité pour les plus petits, à prix doux.", "Quality clothing for little ones at gentle prices.", "ملابس جيدة للصغار بأسعار مناسبة."),
    rule: { gender: ["enfant", "fille", "garcon"] },
    filters: ["gender", ...WEAR_FILTERS],
    children: [
      { slug: "bebe", name: t("Bébé", "Baby", "رضع") },
      { slug: "fille", name: t("Fille", "Girls", "بنات"), rule: { gender: ["fille"] } },
      { slug: "garcon", name: t("Garçon", "Boys", "أولاد"), rule: { gender: ["garcon"] } },
      { slug: "jeans-pantalons", name: JEANS },
      { slug: "t-shirts-polos", name: t("T-shirts & Polos", "T-shirts & Polos", "تيشيرتات وبولو") },
      { slug: "chemises-blouses", name: t("Chemises & Blouses", "Shirts & Blouses", "قمصان وبلوزات") },
      { slug: "robes-jupes", name: t("Robes & Jupes", "Dresses & Skirts", "فساتين وتنانير") },
      { slug: "sweats-pulls", name: t("Sweats & Pulls", "Sweatshirts & Sweaters", "سويت شيرت وكنزات") },
      { slug: "vestes-manteaux", name: t("Vestes & Manteaux", "Jackets & Coats", "سترات ومعاطف") },
      { slug: "ensembles", name: t("Ensembles", "Outfits", "أطقم") },
      { slug: "pyjamas-sous-vetements", name: t("Pyjamas & Sous-vêtements", "Pyjamas & Underwear", "بيجامات وملابس داخلية") },
    ],
  },
  {
    slug: "chaussures",
    legacy: "chaussures",
    name: CHAUSSURES,
    description: t("Baskets, souliers, bottes et sandales de caractère.", "Sneakers, shoes, boots and sandals with character.", "أحذية رياضية وكلاسيكية وجزمات وصنادل مميزة."),
    filters: ["gender", ...WEAR_FILTERS],
    children: [
      { slug: "sneakers-baskets", name: t("Sneakers & Baskets", "Sneakers & Trainers", "أحذية سنيكرز") },
      { slug: "chaussures-homme", name: t("Chaussures Homme", "Men's shoes", "أحذية رجالية"), rule: { categories: ["chaussures"], gender: ["homme"] } },
      { slug: "chaussures-femme", name: t("Chaussures Femme", "Women's shoes", "أحذية نسائية"), rule: { categories: ["chaussures"], gender: ["femme"] } },
      { slug: "chaussures-enfant", name: t("Chaussures Enfant", "Kids' shoes", "أحذية أطفال"), rule: { categories: ["chaussures"], gender: ["enfant", "fille", "garcon"] } },
      { slug: "sandales", name: t("Sandales", "Sandals", "صنادل") },
      { slug: "bottes-bottines", name: t("Bottes & Bottines", "Boots & Ankle boots", "جزمات وبوتات") },
      { slug: "mocassins", name: t("Mocassins", "Loafers", "موكاسين") },
      { slug: "chaussures-de-sport", name: t("Chaussures de sport", "Sports shoes", "أحذية رياضية") },
      { slug: "chaussures-de-ville", name: t("Chaussures de ville", "Dress shoes", "أحذية كلاسيكية") },
      { slug: "chaussons", name: t("Chaussons", "Slippers", "أحذية منزلية") },
    ],
  },
  {
    slug: "accessoires",
    legacy: "accessoires",
    name: ACCESSOIRES,
    description: t("Sacs, foulards, ceintures et montres pour finir la silhouette.", "Bags, scarves, belts and watches to finish the look.", "حقائب وأوشحة وأحزمة وساعات لإكمال الإطلالة."),
    filters: ["gender", ...WEAR_FILTERS],
    children: [
      { slug: "sacs", legacy: "sacs", name: t("Sacs", "Bags", "حقائب") },
      { slug: "sacs-a-dos", name: t("Sacs à dos", "Backpacks", "حقائب ظهر") },
      { slug: "ceintures", name: t("Ceintures", "Belts", "أحزمة") },
      { slug: "portefeuilles", name: t("Portefeuilles", "Wallets", "محافظ") },
      { slug: "casquettes", name: t("Casquettes", "Caps", "قبعات كاب") },
      { slug: "bonnets", name: t("Bonnets", "Beanies", "قبعات صوفية") },
      { slug: "chapeaux", name: t("Chapeaux", "Hats", "قبعات") },
      { slug: "echarpes-foulards", name: t("Écharpes & Foulards", "Scarves", "أوشحة وشالات") },
      { slug: "lunettes", name: t("Lunettes", "Eyewear", "نظارات") },
      { slug: "montres", name: t("Montres", "Watches", "ساعات") },
      { slug: "cravates", name: t("Cravates", "Ties", "ربطات عنق") },
      { slug: "autres-accessoires", name: t("Autres accessoires", "Other accessories", "إكسسوارات أخرى") },
    ],
  },
  {
    slug: "ofeir-legacy",
    universe: "ofeir",
    name: t("OFEIR LEGACY", "OFEIR LEGACY", "أوفير ليغاسي"),
    description: t("La marque neuve de LUX BAL : jean premium, vestes et essentiels.", "LUX BAL's new-clothing brand: premium jeans, jackets and essentials.", "علامة لوكس بال للملابس الجديدة: جينز فاخر وسترات وأساسيات."),
    rule: { universe: "ofeir" },
    children: [
      { slug: "jeans-homme", legacy: "ofeir-jeans", name: t("Jeans Homme", "Men's jeans", "جينز رجالي") },
      { slug: "jeans-femme", name: t("Jeans Femme", "Women's jeans", "جينز نسائي") },
      { slug: "vestes-en-denim", legacy: "ofeir-vestes", name: t("Vestes en Denim", "Denim jackets", "سترات دنيم") },
      { slug: "t-shirts", legacy: "ofeir-essentiels", name: t("T-shirts", "T-shirts", "تيشيرتات") },
      { slug: "chemises", name: t("Chemises", "Shirts", "قمصان") },
      { slug: "sweats-hoodies", name: SWEATS },
      { slug: "collections", name: t("Collections", "Collections", "المجموعات"), rule: { universe: "ofeir", in_collection: true } },
    ],
  },
  {
    slug: "promotions",
    name: t("Promotions", "Sale", "تخفيضات"),
    description: t("Prix réduits sur une sélection de pièces.", "Reduced prices on a selection of pieces.", "أسعار مخفضة على مجموعة من القطع."),
    rule: { promo: true },
    children: [
      { slug: "homme", name: t("Promotions Homme", "Men's sale", "تخفيضات رجال"), rule: { promo: true, categories: ["homme"] } },
      { slug: "femme", name: t("Promotions Femme", "Women's sale", "تخفيضات نساء"), rule: { promo: true, categories: ["femme"] } },
      { slug: "enfant", name: t("Promotions Enfant", "Kids' sale", "تخفيضات أطفال"), rule: { promo: true, categories: ["enfant"] } },
      { slug: "chaussures", name: t("Promotions Chaussures", "Shoe sale", "تخفيضات أحذية"), rule: { promo: true, categories: ["chaussures"] } },
      { slug: "accessoires", name: t("Promotions Accessoires", "Accessories sale", "تخفيضات إكسسوارات"), rule: { promo: true, categories: ["accessoires"] } },
    ],
  },
  {
    slug: "professionnels",
    name: t("Professionnels", "Trade", "المهنيون"),
    description: t(
      "Achetez en gros, au kilo, par lot ou à la pièce. Les tarifs professionnels sont réservés aux comptes validés.",
      "Buy wholesale by the kilo, by the lot or by the piece. Trade prices are reserved for approved accounts.",
      "اشترِ بالجملة بالكيلو أو بالحزمة أو بالقطعة. أسعار المهنيين مخصصة للحسابات المعتمدة.",
    ),
    rule: { channel: "wholesale" },
    filters: ["category", "sale_unit", "condition", "grade", "season", "gender", "brand", "size", "price", "availability", "origin"],
    children: [
      { slug: "vente-en-gros", name: t("Vente en gros", "Wholesale", "البيع بالجملة"), link: "/vente-en-gros" },
      { slug: "lots-par-categorie", name: t("Lots par catégorie", "Lots by category", "حزم حسب الفئة"), rule: { channel: "wholesale", sale_unit: ["lot"], lot_kind: "category" } },
      { slug: "lots-mixtes", name: t("Lots mixtes", "Mixed lots", "حزم مختلطة"), rule: { channel: "wholesale", sale_unit: ["lot"], lot_kind: "mixed" } },
      { slug: "stock-au-kilo", name: t("Stock au kilo", "Stock by the kilo", "مخزون بالكيلو"), rule: { channel: "wholesale", sale_unit: ["kg"] } },
      { slug: "stock-a-la-piece", name: t("Stock à la pièce", "Stock by the piece", "مخزون بالقطعة"), rule: { channel: "wholesale", sale_unit: ["piece"] } },
      { slug: "export-distribution", name: t("Export & Distribution", "Export & Distribution", "التصدير والتوزيع"), link: "/export-distribution" },
    ],
  },
  {
    // Ancienne rubrique groupée : son adresse reste valable, mais elle quitte le menu.
    slug: "chaussures-accessoires",
    legacy: "chaussures-accessoires",
    name: t("Chaussures & accessoires", "Shoes & accessories", "أحذية وإكسسوارات"),
    description: t("Baskets, souliers, sacs et foulards de caractère.", "Sneakers, shoes, bags and scarves with character.", "أحذية رياضية وكلاسيكية وحقائب ووشاحات مميزة."),
    rule: { categories: ["chaussures", "accessoires"] },
    in_menu: false,
  },
];

export const COLLECTIONS = [
  {
    slug: "ete",
    name: t("Été", "Summer", "الصيف"),
    description: t("Printemps / Été : matières légères, robes, chemises et sandales.", "Spring / Summer: light fabrics, dresses, shirts and sandals.", "ربيع / صيف: أقمشة خفيفة وفساتين وقمصان وصنادل."),
    period_start: "03-15",
    period_end: "09-14",
  },
  {
    slug: "hiver",
    name: t("Hiver", "Winter", "الشتاء"),
    description: t("Automne / Hiver : manteaux, mailles, vestes et bottines.", "Autumn / Winter: coats, knitwear, jackets and boots.", "خريف / شتاء: معاطف وكنزات وسترات وبوتات."),
    period_start: "09-15",
    period_end: "03-14",
  },
  {
    slug: "mi-saison",
    name: t("Mi-saison", "Mid-season", "بين الموسمين"),
    description: t("Les pièces à superposer entre deux saisons.", "Layering pieces for in-between days.", "قطع للتنسيق بين الفصول."),
    period_start: "",
    period_end: "",
  },
  {
    slug: "toute-saison",
    name: t("Toute saison", "All seasons", "كل المواسم"),
    description: t("Les intemporels à porter toute l'année.", "Timeless pieces to wear all year round.", "قطع خالدة تُلبس طوال السنة."),
    period_start: "",
    period_end: "",
  },
];

/** Traductions et teintes des couleurs déjà utilisées au catalogue. */
export const COLORS: [value: string, en: string, ar: string, hex: string][] = [
  ["Noir", "Black", "أسود", "#141414"],
  ["Blanc", "White", "أبيض", "#ffffff"],
  ["Écru", "Ecru", "سكري", "#efe6d2"],
  ["Ivoire", "Ivory", "عاجي", "#f6efdc"],
  ["Beige", "Beige", "بيج", "#d8c3a0"],
  ["Camel", "Camel", "جملي", "#b98a55"],
  ["Cognac", "Cognac", "كونياك", "#9a5a2c"],
  ["Marron", "Brown", "بني", "#6b4428"],
  ["Gris", "Grey", "رمادي", "#8f9297"],
  ["Anthracite", "Charcoal", "فحمي", "#3a3d42"],
  ["Bleu", "Blue", "أزرق", "#2f5fa8"],
  ["Bleu clair", "Light blue", "أزرق فاتح", "#9cc0e4"],
  ["Bleu marine", "Navy", "كحلي", "#14213d"],
  ["Bleu brut", "Raw blue", "أزرق خام", "#27385f"],
  ["Indigo", "Indigo", "نيلي", "#2c3a73"],
  ["Indigo brut", "Raw indigo", "نيلي خام", "#222c57"],
  ["Noir délavé", "Washed black", "أسود باهت", "#3b3b3d"],
  ["Rayé marine", "Navy stripe", "مخطط كحلي", "#33456f"],
  ["Rouge", "Red", "أحمر", "#b3202a"],
  ["Bordeaux", "Burgundy", "عنابي", "#6d1a2d"],
  ["Rose", "Pink", "وردي", "#e39ab1"],
  ["Rose poudré", "Powder pink", "وردي فاتح", "#edc9cf"],
  ["Vert", "Green", "أخضر", "#3b7a4b"],
  ["Vert olive", "Olive green", "أخضر زيتوني", "#5d6237"],
  ["Jaune", "Yellow", "أصفر", "#e6c33a"],
  ["Orange", "Orange", "برتقالي", "#d9772b"],
  ["Violet", "Purple", "بنفسجي", "#6a4a94"],
  ["Or et bleu", "Gold & blue", "ذهبي وأزرق", "#c9a24a"],
  ["Multicolore", "Multicolour", "متعدد الألوان", ""],
];

export const GROUPS = [
  { name: "Revendeurs", kind: "wholesale" },
  { name: "Grossistes", kind: "wholesale" },
  { name: "Export", kind: "export" },
];

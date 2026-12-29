import { getState, MIGRATION_LOCK, setState, type Db, type Queryable } from "./index.ts";
import { COLLECTIONS, COLORS, GROUPS, TREE, type Node, type T3 } from "./taxonomy.ts";
import { config } from "../lib/config.ts";
import { hashPassword } from "../lib/auth.ts";
import { slugify } from "../lib/util.ts";
import { syncVariants } from "../services/catalog.ts";
import { addRedirect, refreshPaths } from "../services/taxonomy.ts";

const t = (fr: string, en: string, ar: string) => ({ fr, en, ar });

const HOURS = t("Lun – Sam · 10h – 19h", "Mon – Sat · 10am – 7pm", "الإثنين – السبت · 10:00 – 19:00");

const SETTINGS: Record<string, unknown> = {
  contact: {
    phones: [
      { name: "Marwan", name_ar: "مروان", display: "+212 (0)663 61 62 28", tel: "+212663616228", wa: "212663616228" },
      { name: "Badr", name_ar: "بدر", display: "+212 (0)630 01 99 92", tel: "+212630019992", wa: "212630019992" },
    ],
    whatsapp: "212663616228",
    email: "contact@luxbal.com",
    address: t("Qorea, Sidi Maarouf 03 rue 06, Casablanca", "Qorea, Sidi Maarouf 03 street 06, Casablanca", "القريعة، سيدي معروف، زنقة 3، رقم 6، الدار البيضاء"),
    hours: HOURS,
    map_query: "Sidi Maarouf Casablanca",
  },
  socials: [
    { network: "tiktok", handle: "Mr le Gestionnaire", url: "https://www.tiktok.com/search?q=Mr%20le%20Gestionnaire" },
    { network: "facebook", handle: "Le Gestionnaire UK", url: "https://www.facebook.com/search/top?q=Le%20Gestionnaire%20UK" },
    { network: "instagram", handle: "Luxbal.ofeirlegacy.qorea", url: "https://www.instagram.com/luxbal.ofeirlegacy.qorea/" },
  ],
  // À compléter dans l'administration avec les coordonnées bancaires réelles
  bank: { holder: "LUX BAL", bank: "À compléter", rib: "À compléter", iban: "", swift: "", note: "Indiquez le numéro de commande en référence du virement." },
  wholesale_min_kg: config.wholesaleMinKg,
  reservation_hours: config.reservationHours,
  announcement: t(
    "Livraison partout au Maroc · Export international sur devis",
    "Delivery across Morocco · International export on quotation",
    "التوصيل لجميع مدن المغرب · التصدير الدولي حسب الطلب",
  ),
};

const ZONES = [
  { name: "Maroc", countries: ["MA"], base_rate: 35, per_kg: 5, free_over: 1500, carrier: "Amana / livreur", delay: "24 – 72 h", to_confirm: false },
  { name: "Europe", countries: ["FR", "BE", "ES", "IT", "DE", "NL", "PT", "GB", "CH", "LU"], base_rate: 250, per_kg: 90, free_over: null, carrier: "DHL / Colissimo", delay: "4 – 8 jours", to_confirm: false },
  { name: "Afrique de l'Ouest", countries: ["SN", "CI", "ML", "GN", "MR", "BF", "NE", "TG", "BJ", "CM", "GA"], base_rate: 300, per_kg: 110, free_over: null, carrier: "Fret / transitaire", delay: "7 – 15 jours", to_confirm: true },
  { name: "Golfe & Moyen-Orient", countries: ["AE", "SA", "QA", "KW", "BH", "OM"], base_rate: 300, per_kg: 120, free_over: null, carrier: "DHL", delay: "5 – 10 jours", to_confirm: true },
  { name: "Reste du monde", countries: ["*"], base_rate: 0, per_kg: 0, free_over: null, carrier: "", delay: "Sur devis", to_confirm: true },
];

// Taux indicatifs (1 MAD = x), modifiables dans l'administration
const CURRENCIES = [
  { code: "MAD", symbol: "DH", rate: 1, countries: ["MA"] },
  { code: "EUR", symbol: "€", rate: 0.092, countries: ["FR", "BE", "ES", "IT", "DE", "NL", "PT", "LU"] },
  { code: "USD", symbol: "$", rate: 0.1, countries: ["US"] },
  { code: "GBP", symbol: "£", rate: 0.079, countries: ["GB"] },
  { code: "CAD", symbol: "C$", rate: 0.137, countries: ["CA"] },
  { code: "AED", symbol: "AED", rate: 0.367, countries: ["AE"] },
  { code: "SAR", symbol: "SAR", rate: 0.375, countries: ["SA"] },
  { code: "XOF", symbol: "FCFA", rate: 60.3, countries: ["SN", "CI", "ML", "BF", "NE", "TG", "BJ"] },
];

type Demo = [sku: string, cat: string, universe: string, gender: string, cond: string, grade: string | null, brand: string, color: string, sizes: string[], price: number, promo: number | null, img: string, name: ReturnType<typeof t>, featured?: boolean, qty?: number];

const DEMO: Demo[] = [
  ["LB-H-001", "homme", "luxbal", "homme", "used", "excellent", "Ralph Lauren", "Bleu marine", ["M"], 390, null, "/demo/chemise.svg", t("Chemise Oxford bleu marine", "Navy Oxford shirt", "قميص أكسفورد كحلي"), true],
  ["LB-H-002", "homme", "luxbal", "homme", "used", "tres_bon", "Barbour", "Vert olive", ["L"], 890, 690, "/demo/veste.svg", t("Veste cirée Barbour", "Barbour waxed jacket", "سترة باربور مشمعة"), true],
  ["LB-H-003", "homme", "luxbal", "homme", "used", "excellent", "Hugo Boss", "Anthracite", ["50"], 1290, null, "/demo/manteau.svg", t("Manteau en laine Hugo Boss", "Hugo Boss wool coat", "معطف صوف هوغو بوس")],
  ["LB-H-004", "homme", "luxbal", "homme", "new", null, "Tommy Hilfiger", "Écru", ["S", "M", "L"], 450, null, "/demo/pull.svg", t("Pull col rond en coton", "Cotton crew-neck sweater", "كنزة قطنية برقبة دائرية"), false, 6],
  ["LB-H-005", "homme", "luxbal", "homme", "used", "bon", "Levi's", "Bleu brut", ["32"], 290, 220, "/demo/jean.svg", t("Jean Levi's 501", "Levi's 501 jeans", "جينز ليفايس 501")],
  ["LB-F-001", "femme", "luxbal", "femme", "used", "excellent", "Max Mara", "Camel", ["38"], 1890, null, "/demo/manteau.svg", t("Manteau camel Max Mara", "Max Mara camel coat", "معطف ماكس مارا بلون الجمل"), true],
  ["LB-F-002", "femme", "luxbal", "femme", "used", "tres_bon", "Zara", "Noir", ["M"], 320, null, "/demo/robe.svg", t("Robe midi plissée", "Pleated midi dress", "فستان ميدي بثنيات")],
  ["LB-F-003", "femme", "luxbal", "femme", "new", null, "Mango", "Ivoire", ["S", "M"], 380, 299, "/demo/chemise.svg", t("Blouse en satin ivoire", "Ivory satin blouse", "بلوزة ساتان عاجية"), false, 4],
  ["LB-F-004", "femme", "luxbal", "femme", "used", "excellent", "Burberry", "Beige", ["40"], 2490, null, "/demo/trench.svg", t("Trench Burberry classique", "Classic Burberry trench", "معطف بربري كلاسيكي"), true],
  ["LB-F-005", "femme", "luxbal", "femme", "used", "tres_bon", "Sézane", "Bordeaux", ["M"], 420, null, "/demo/pull.svg", t("Cardigan en maille bordeaux", "Burgundy knit cardigan", "سترة محبوكة عنابية")],
  ["LB-E-001", "enfant", "luxbal", "enfant", "used", "excellent", "Petit Bateau", "Rayé marine", ["6 ans"], 120, null, "/demo/enfant.svg", t("Marinière enfant", "Kids breton top", "قميص بحري للأطفال")],
  ["LB-E-002", "enfant", "luxbal", "enfant", "new", null, "Jacadi", "Rose poudré", ["4 ans", "6 ans"], 260, 199, "/demo/robe.svg", t("Robe enfant Jacadi", "Jacadi kids dress", "فستان أطفال جاكادي"), false, 3],
  ["LB-A-001", "chaussures", "luxbal", "unisexe", "used", "tres_bon", "Nike", "Blanc", ["42"], 590, null, "/demo/sneakers.svg", t("Baskets Nike Air Force 1", "Nike Air Force 1 sneakers", "حذاء نايك إير فورس 1")],
  ["LB-A-002", "sacs", "luxbal", "femme", "used", "excellent", "Longchamp", "Noir", [], 690, null, "/demo/sac.svg", t("Sac Longchamp Le Pliage", "Longchamp Le Pliage bag", "حقيبة لونشامب لو بلياج"), true],
  ["LB-A-003", "accessoires", "luxbal", "unisexe", "used", "excellent", "Hermès", "Or et bleu", [], 1490, null, "/demo/foulard.svg", t("Carré de soie imprimé", "Printed silk scarf", "وشاح حريري مطبوع")],
  ["LB-A-004", "chaussures", "luxbal", "homme", "used", "bon", "Church's", "Cognac", ["43"], 990, 790, "/demo/chaussure.svg", t("Derbies en cuir Church's", "Church's leather derbies", "حذاء ديربي جلد تشيرشز")],
  ["OF-J-001", "ofeir-jeans", "ofeir", "homme", "new", null, "OFEIR LEGACY", "Indigo brut", ["30", "32", "34", "36"], 690, null, "/demo/jean.svg", t("Jean Legacy coupe droite", "Legacy straight-fit jeans", "جينز ليغاسي بقصة مستقيمة"), true, 12],
  ["OF-J-002", "ofeir-jeans", "ofeir", "homme", "new", null, "OFEIR LEGACY", "Noir délavé", ["30", "32", "34"], 690, null, "/demo/jean.svg", t("Jean Legacy noir délavé", "Legacy washed black jeans", "جينز ليغاسي أسود باهت"), true, 10],
  ["OF-J-003", "ofeir-jeans", "ofeir", "femme", "new", null, "OFEIR LEGACY", "Bleu clair", ["36", "38", "40"], 650, null, "/demo/jean.svg", t("Jean Legacy taille haute", "Legacy high-rise jeans", "جينز ليغاسي بخصر عالٍ"), false, 8],
  ["OF-V-001", "ofeir-vestes", "ofeir", "homme", "new", null, "OFEIR LEGACY", "Indigo", ["M", "L", "XL"], 890, null, "/demo/veste.svg", t("Veste en jean Legacy", "Legacy denim jacket", "سترة جينز ليغاسي"), true, 6],
  ["OF-E-001", "ofeir-essentiels", "ofeir", "unisexe", "new", null, "OFEIR LEGACY", "Noir", ["S", "M", "L", "XL"], 290, null, "/demo/tshirt.svg", t("T-shirt Legacy brodé or", "Legacy gold-embroidered tee", "تيشيرت ليغاسي مطرز بالذهبي"), false, 20],
];

const PAGES: Record<string, Record<string, { title: string; body: string }>> = {
  "a-propos": {
    fr: { title: "À propos", body: "LUX BAL sélectionne des vêtements de seconde main de qualité premium — chaque pièce est contrôlée, classée selon son état et photographiée avec soin. Basés à Qorea, Sidi Maarouf (Casablanca), nous servons les particuliers, les revendeurs et les importateurs.\n\nOFEIR LEGACY est notre ligne de vêtements neufs, pensée autour d'un jean premium et de pièces essentielles.\n\nكل قطعة عندها حكاية — chaque pièce a une histoire." },
    en: { title: "About us", body: "LUX BAL curates premium second-hand clothing — every piece is inspected, graded and carefully photographed. Based in Qorea, Sidi Maarouf (Casablanca), we serve individuals, resellers and importers.\n\nOFEIR LEGACY is our new-clothing line, built around premium jeans and essential pieces.\n\nEvery piece has a story." },
    ar: { title: "من نحن", body: "تختار لوكس بال ملابس مستعملة بجودة عالية — كل قطعة تُفحص وتُصنَّف حسب حالتها وتُصوَّر بعناية. مقرنا في القريعة، سيدي معروف (الدار البيضاء)، ونخدم الأفراد والتجار والمستوردين.\n\nأوفير ليغاسي هي علامتنا للملابس الجديدة، محورها جينز فاخر وقطع أساسية.\n\nكل قطعة عندها حكاية." },
  },
  livraison: {
    fr: { title: "Livraison", body: "Livraison partout au Maroc en 24 à 72 h. Livraison offerte dès 1 500 MAD au Maroc.\n\nInternational : Europe, Afrique de l'Ouest, Golfe. Pour certaines destinations, les frais sont confirmés après la commande, avant tout paiement.\n\nLes commandes sont expédiées après réception du virement." },
    en: { title: "Shipping", body: "Delivery across Morocco within 24–72 h. Free shipping in Morocco from 1,500 MAD.\n\nInternational: Europe, West Africa, Gulf. For some destinations, shipping costs are confirmed after ordering, before any payment.\n\nOrders ship once the bank transfer is received." },
    ar: { title: "التوصيل", body: "التوصيل لجميع مدن المغرب خلال 24 إلى 72 ساعة. التوصيل مجاني ابتداءً من 1500 درهم داخل المغرب.\n\nدولياً: أوروبا، غرب إفريقيا، الخليج. لبعض الوجهات تُؤكَّد تكاليف الشحن بعد الطلب وقبل أي دفع.\n\nتُشحن الطلبات بعد استلام التحويل البنكي." },
  },
  retours: {
    fr: { title: "Retours & échanges", body: "Vous disposez de 7 jours après réception pour demander un retour, pour un article non porté et dans son état d'origine. Contactez-nous par WhatsApp avec votre numéro de commande.\n\nLes pièces de seconde main sont décrites avec précision (état, défauts éventuels) : merci de lire attentivement chaque fiche." },
    en: { title: "Returns & exchanges", body: "You have 7 days after delivery to request a return, for unworn items in original condition. Contact us on WhatsApp with your order number.\n\nSecond-hand pieces are described precisely (condition, any defects): please read each product page carefully." },
    ar: { title: "الإرجاع والاستبدال", body: "لديك 7 أيام بعد الاستلام لطلب الإرجاع، لقطعة غير ملبوسة وبحالتها الأصلية. تواصل معنا عبر واتساب مع رقم الطلب.\n\nالقطع المستعملة موصوفة بدقة (الحالة والعيوب إن وجدت): يرجى قراءة كل صفحة منتج بعناية." },
  },
  cgv: {
    fr: { title: "Conditions générales de vente", body: "Les prix sont indiqués en dirhams marocains (MAD). Les conversions en devises sont indicatives ; le paiement est effectué en MAD par virement bancaire.\n\nToute commande réserve les pièces pendant 48 h. Sans virement reçu dans ce délai, la commande est annulée et les pièces sont remises en vente.\n\nÀ compléter par le service juridique de LUX BAL." },
    en: { title: "Terms of sale", body: "Prices are shown in Moroccan dirhams (MAD). Currency conversions are indicative; payment is made in MAD by bank transfer.\n\nEach order reserves the items for 48 h. Without a transfer within that time, the order is cancelled and the items go back on sale.\n\nTo be completed by LUX BAL's legal counsel." },
    ar: { title: "الشروط العامة للبيع", body: "الأسعار معروضة بالدرهم المغربي. التحويل إلى العملات الأخرى تقريبي، ويتم الدفع بالدرهم عبر تحويل بنكي.\n\nكل طلب يحجز القطع لمدة 48 ساعة. إذا لم يصل التحويل خلال هذه المدة يُلغى الطلب وتعود القطع للبيع.\n\nيُستكمل من طرف المستشار القانوني." },
  },
  "mentions-legales": {
    fr: { title: "Mentions légales", body: "LUX BAL — Qorea, Sidi Maarouf 03 rue 06, Casablanca, Maroc.\nTéléphone : +212 (0)663 61 62 28.\n\nInformations société (RC, ICE, IF) à compléter." },
    en: { title: "Legal notice", body: "LUX BAL — Qorea, Sidi Maarouf 03 street 06, Casablanca, Morocco.\nPhone: +212 (0)663 61 62 28.\n\nCompany details (RC, ICE, IF) to be completed." },
    ar: { title: "إشعار قانوني", body: "لوكس بال — القريعة، سيدي معروف، زنقة 3، رقم 6، الدار البيضاء، المغرب.\nالهاتف: 0663616228 (212+).\n\nمعلومات الشركة تُستكمل لاحقاً." },
  },
  confidentialite: {
    fr: { title: "Politique de confidentialité", body: "Nous collectons uniquement les données nécessaires au traitement de vos commandes et demandes (nom, coordonnées, adresse). Elles ne sont jamais revendues. Vous pouvez demander leur suppression à tout moment.\n\nConformément à la loi 09-08 relative à la protection des données personnelles." },
    en: { title: "Privacy policy", body: "We only collect the data needed to process your orders and requests (name, contact details, address). It is never sold. You can ask for its deletion at any time.\n\nIn accordance with Moroccan law 09-08 on personal data protection." },
    ar: { title: "سياسة الخصوصية", body: "نجمع فقط المعطيات الضرورية لمعالجة طلباتك (الاسم، معلومات الاتصال، العنوان). لا تُباع أبداً، ويمكنك طلب حذفها في أي وقت.\n\nطبقاً للقانون 09-08 المتعلق بحماية المعطيات الشخصية." },
  },
};

const FAQS: [string, ReturnType<typeof t>, ReturnType<typeof t>][] = [
  ["commande", t("Comment payer ma commande ?", "How do I pay for my order?", "كيف أدفع ثمن طلبي؟"),
    t("Par virement bancaire. Après validation, vous recevez nos coordonnées bancaires et votre numéro de commande à indiquer en référence. Vos pièces sont réservées 48 h.", "By bank transfer. After checkout you receive our bank details and your order number to use as reference. Items are reserved for 48 h.", "عن طريق التحويل البنكي. بعد تأكيد الطلب تتوصل بمعلوماتنا البنكية ورقم الطلب لاستعماله كمرجع. تُحجز القطع لمدة 48 ساعة.")],
  ["commande", t("Les pièces sont-elles uniques ?", "Are the pieces unique?", "هل القطع فريدة؟"),
    t("La plupart des articles de seconde main sont des pièces uniques : dès qu'une commande est passée, la pièce est réservée et n'est plus disponible pour d'autres clients.", "Most second-hand items are one-offs: once ordered, the piece is reserved and no longer available to others.", "معظم القطع المستعملة فريدة: بمجرد الطلب تُحجز القطعة ولا تبقى متاحة لغيرك.")],
  ["produits", t("Comment est évalué l'état des vêtements ?", "How is condition graded?", "كيف يتم تقييم حالة الملابس؟"),
    t("Chaque pièce de seconde main est classée Excellent, Très bon ou Bon état, et les éventuels défauts sont indiqués sur la fiche produit.", "Each second-hand piece is graded Excellent, Very good or Good, and any defects are listed on the product page.", "تُصنَّف كل قطعة مستعملة: ممتازة، جيدة جداً أو جيدة، وتُذكر العيوب إن وجدت في صفحة المنتج.")],
  ["gros", t("Quel est le minimum pour la vente en gros ?", "What is the wholesale minimum?", "ما هو الحد الأدنى للبيع بالجملة؟"),
    t("La vente en gros démarre à partir de 20 kg. Envoyez-nous une demande de devis : nous revenons vers vous avec les prix, la composition des lots et les délais.", "Wholesale starts at 20 kg. Send us a quote request and we will reply with prices, lot composition and lead times.", "يبدأ البيع بالجملة من 20 كلغ. أرسل لنا طلب عرض سعر وسنعود إليك بالأسعار وتركيبة الحزم والآجال.")],
  ["livraison", t("Livrez-vous à l'international ?", "Do you ship internationally?", "هل توصلون خارج المغرب؟"),
    t("Oui : Europe, Afrique de l'Ouest et Golfe. Pour l'export en volume, utilisez le formulaire Export & distribution.", "Yes: Europe, West Africa and the Gulf. For volume export, use the Export & distribution form.", "نعم: أوروبا، غرب إفريقيا والخليج. للتصدير بالكميات استعمل استمارة التصدير والتوزيع.")],
  ["livraison", t("Dans quelle devise sont les prix ?", "Which currency are prices in?", "بأي عملة الأسعار؟"),
    t("Les prix sont fixés en dirhams (MAD). Le sélecteur de devise affiche une conversion indicative.", "Prices are set in dirhams (MAD). The currency selector shows an indicative conversion.", "الأسعار محددة بالدرهم، ومحوّل العملات يعرض قيمة تقريبية فقط.")],
];

const POSTS = [
  {
    slug: "bien-choisir-vetement-seconde-main",
    i18n: {
      fr: { title: "Bien choisir un vêtement de seconde main premium", excerpt: "Matières, coutures, étiquettes : nos repères pour reconnaître une belle pièce.", body: "Une belle pièce de seconde main se reconnaît d'abord à sa matière : laine, coton épais, soie, cuir pleine fleur.\n\nRegardez ensuite les coutures et les finitions, puis l'étiquette de composition.\n\nChez LUX BAL, chaque article est classé selon son état et ses éventuels défauts sont décrits." },
      en: { title: "How to choose premium second-hand clothing", excerpt: "Fabrics, seams, labels: our tips to spot a great piece.", body: "A great second-hand piece starts with its fabric: wool, heavy cotton, silk, full-grain leather.\n\nThen check the seams and finishes, and the composition label.\n\nAt LUX BAL, every item is graded and any defects are described." },
      ar: { title: "كيف تختار قطعة مستعملة فاخرة", excerpt: "الأقمشة، الخياطة، الملصقات: نصائحنا للتعرف على قطعة جميلة.", body: "تُعرف القطعة المستعملة الجيدة أولاً من قماشها: صوف، قطن سميك، حرير، جلد طبيعي.\n\nثم انظر إلى الخياطة واللمسات النهائية وملصق التركيبة.\n\nفي لوكس بال تُصنَّف كل قطعة حسب حالتها وتُذكر عيوبها إن وجدت." },
    },
    tags: ["conseils", "seconde-main"],
  },
  {
    slug: "ofeir-legacy-le-jean-premium",
    i18n: {
      fr: { title: "OFEIR LEGACY : la naissance d'un jean premium", excerpt: "Pourquoi nous avons choisi le jean comme pièce fondatrice de notre ligne neuve.", body: "Le jean est la pièce la plus portée au monde. Avec OFEIR LEGACY, nous avons voulu un denim robuste, une coupe nette et des finitions dorées discrètes.\n\nLa collection s'élargit progressivement : vestes, essentiels et pièces de saison." },
      en: { title: "OFEIR LEGACY: the birth of a premium jean", excerpt: "Why denim is the founding piece of our new line.", body: "Jeans are the most worn garment in the world. With OFEIR LEGACY we wanted sturdy denim, a clean cut and subtle gold details.\n\nThe collection grows step by step: jackets, essentials and seasonal pieces." },
      ar: { title: "أوفير ليغاسي: ولادة جينز فاخر", excerpt: "لماذا اخترنا الجينز كقطعة تأسيسية لعلامتنا الجديدة.", body: "الجينز هو القطعة الأكثر ارتداءً في العالم. مع أوفير ليغاسي أردنا قماش دنيم متيناً وقصة أنيقة ولمسات ذهبية هادئة.\n\nتتوسع المجموعة تدريجياً: سترات وأساسيات وقطع موسمية." },
    },
    tags: ["ofeir-legacy", "jean"],
  },
  {
    slug: "acheter-friperie-en-gros-maroc",
    i18n: {
      fr: { title: "Acheter de la friperie en gros au Maroc : le guide", excerpt: "Lots, tri, poids minimum, transport : tout savoir avant votre première commande en gros.", body: "La vente en gros LUX BAL démarre à 20 kg. Les lots sont triés par catégorie (homme, femme, enfant, chaussures) et par qualité.\n\nPour l'export, nous organisons le transport avec nos transitaires partenaires.\n\nDemandez un devis : la réponse précise les prix au kilo, la composition et les délais." },
      en: { title: "Buying wholesale second-hand clothing in Morocco", excerpt: "Lots, sorting, minimum weight, transport: what to know before your first wholesale order.", body: "LUX BAL wholesale starts at 20 kg. Lots are sorted by category (men, women, kids, shoes) and by quality.\n\nFor export, we arrange transport with partner forwarders.\n\nAsk for a quote: our answer details price per kilo, composition and lead times." },
      ar: { title: "شراء الملابس المستعملة بالجملة في المغرب", excerpt: "الحزم، الفرز، الحد الأدنى للوزن، النقل: كل ما يجب معرفته.", body: "يبدأ البيع بالجملة لدى لوكس بال من 20 كلغ. تُفرز الحزم حسب الفئة (رجال، نساء، أطفال، أحذية) وحسب الجودة.\n\nللتصدير ننظم النقل مع شركائنا.\n\nاطلب عرض سعر: نوضح الثمن للكيلو والتركيبة والآجال." },
    },
    tags: ["gros", "export"],
  },
];

const BANNERS = [
  { placement: "home", link: "/nouveautes", image: "", i18n: { fr: { title: "Nouveautés de la semaine", subtitle: "Des pièces uniques ajoutées chaque semaine", cta: "Découvrir" }, en: { title: "New this week", subtitle: "One-off pieces added every week", cta: "Discover" }, ar: { title: "جديد هذا الأسبوع", subtitle: "قطع فريدة تضاف كل أسبوع", cta: "اكتشف" } } },
];

/** Rattachements des produits de démonstration : catégorie principale, autres catégories, collections. */
const DEMO_LINKS: Record<string, { main: string; also?: string[]; seasons: string[]; origin?: string; gender?: string }> = {
  "LB-H-001": { main: "homme/chemises", seasons: ["mi-saison", "toute-saison"] },
  "LB-H-002": { main: "homme/vestes-blousons", seasons: ["hiver", "mi-saison"], origin: "GB" },
  "LB-H-003": { main: "homme/manteaux-parkas", seasons: ["hiver"], origin: "DE" },
  "LB-H-004": { main: "homme/pulls-maille", seasons: ["hiver", "mi-saison"] },
  "LB-H-005": { main: "homme/jeans-pantalons", seasons: ["toute-saison"] },
  "LB-F-001": { main: "femme/manteaux-doudounes", seasons: ["hiver"], origin: "IT" },
  "LB-F-002": { main: "femme/robes", seasons: ["ete", "mi-saison"], origin: "ES" },
  "LB-F-003": { main: "femme/chemises-blouses", seasons: ["ete", "mi-saison"], origin: "ES" },
  "LB-F-004": { main: "femme/manteaux-doudounes", seasons: ["mi-saison"], origin: "GB" },
  "LB-F-005": { main: "femme/pulls-cardigans", seasons: ["hiver", "mi-saison"], origin: "FR" },
  "LB-E-001": { main: "enfant/t-shirts-polos", seasons: ["ete", "toute-saison"], origin: "FR", gender: "garcon" },
  "LB-E-002": { main: "enfant/robes-jupes", seasons: ["ete"], origin: "FR", gender: "fille" },
  "LB-A-001": { main: "chaussures/sneakers-baskets", seasons: ["toute-saison"] },
  "LB-A-002": { main: "accessoires/sacs", seasons: ["toute-saison"], origin: "FR" },
  "LB-A-003": { main: "accessoires/echarpes-foulards", seasons: ["hiver", "mi-saison"], origin: "FR" },
  "LB-A-004": { main: "chaussures/chaussures-de-ville", seasons: ["toute-saison"], origin: "GB" },
  "OF-J-001": { main: "ofeir-legacy/jeans-homme", also: ["homme/jeans-pantalons"], seasons: ["toute-saison"], origin: "MA" },
  "OF-J-002": { main: "ofeir-legacy/jeans-homme", also: ["homme/jeans-pantalons"], seasons: ["toute-saison"], origin: "MA" },
  "OF-J-003": { main: "ofeir-legacy/jeans-femme", also: ["femme/jeans-pantalons"], seasons: ["toute-saison"], origin: "MA" },
  "OF-V-001": { main: "ofeir-legacy/vestes-en-denim", also: ["homme/vestes-blousons"], seasons: ["mi-saison"], origin: "MA" },
  "OF-E-001": { main: "ofeir-legacy/t-shirts", also: ["homme/t-shirts-polos"], seasons: ["ete", "toute-saison"], origin: "MA" },
};

/** Exemples d'offres professionnelles : au kilo, lot par catégorie, lot mixte, prix réservé, sur devis. */
const DEMO_PRO = [
  {
    sku: "LB-K-001", main: "homme/jeans-pantalons", unit: "kg", gender: "homme", grade: "tres_bon", sizes: [], price: 45, mode: "public", wholesale: 38, wholesale_moq: 100,
    qty: 850, moq: 20, step: 5, weight: 1, channels: ["wholesale", "export"], seasons: ["toute-saison"], img: "/demo/jean.svg", low: 100,
    name: t("Jeans homme de marque, au kilo", "Branded men's jeans, by the kilo", "جينز رجالي ماركات، بالكيلو"),
    desc: t("Jeans de seconde main triés, tailles 28 à 40, vendus au kilo.", "Sorted second-hand jeans, sizes 28 to 40, sold by the kilo.", "جينز مستعمل مفروز، مقاسات من 28 إلى 40، يباع بالكيلو."),
  },
  {
    sku: "LB-K-002", main: "femme", unit: "kg", gender: "femme", grade: "excellent", sizes: [], price: 60, mode: "pro", wholesale: null, wholesale_moq: 1,
    qty: 320, moq: 20, step: 5, weight: 1, channels: ["wholesale", "export"], seasons: ["ete"], img: "/demo/robe.svg", low: 60,
    name: t("Mix été femme premium, au kilo", "Premium women's summer mix, by the kilo", "تشكيلة صيفية نسائية فاخرة، بالكيلو"),
    desc: t("Robes, tops et blouses d'été triés grade A.", "Summer dresses, tops and blouses, sorted grade A.", "فساتين وتوبات وبلوزات صيفية، درجة A."),
  },
  {
    sku: "LB-L-001", main: "homme/chemises", unit: "lot", lot_kind: "category", gender: "homme", grade: "excellent", sizes: ["S", "M", "L", "XL"], price: 1500, mode: "public", wholesale: 1250, wholesale_moq: 5,
    qty: 8, moq: 1, step: 1, weight: 7, pieces: 25, channels: ["wholesale"], seasons: ["mi-saison"], img: "/demo/chemise.svg", low: 2,
    name: t("Lot de 25 chemises homme grade A", "Lot of 25 men's shirts, grade A", "حزمة 25 قميصاً رجالياً درجة A"),
    desc: t("Chemises de marques européennes, repassées et contrôlées.", "Shirts from European brands, pressed and inspected.", "قمصان من ماركات أوروبية، مكوية ومفحوصة."),
    composition: t("25 chemises : 5 S, 8 M, 8 L, 4 XL", "25 shirts: 5 S, 8 M, 8 L, 4 XL", "25 قميصاً: 5 S، 8 M، 8 L، 4 XL"),
  },
  {
    sku: "LB-L-002", main: "professionnels", unit: "lot", lot_kind: "mixed", gender: "unisexe", grade: "tres_bon", sizes: [], price: 2900, mode: "public", wholesale: 2600, wholesale_moq: 4,
    qty: 12, moq: 1, step: 1, weight: 45, pieces: 130, channels: ["wholesale", "export"], seasons: ["mi-saison", "hiver"], img: "/demo/pull.svg", low: 3,
    name: t("Balle mixte 45 kg homme, femme, enfant", "45 kg mixed bale: men, women, kids", "بالة مختلطة 45 كلغ: رجال، نساء، أطفال"),
    desc: t("Balle prête à vendre pour boutique ou marché.", "Ready-to-sell bale for shops and markets.", "بالة جاهزة للبيع للمحلات والأسواق."),
    composition: t("Environ 130 pièces : 45 % femme, 35 % homme, 20 % enfant", "About 130 pieces: 45% women, 35% men, 20% kids", "حوالي 130 قطعة: 45٪ نساء، 35٪ رجال، 20٪ أطفال"),
  },
  {
    sku: "LB-L-003", main: "chaussures/sneakers-baskets", unit: "lot", lot_kind: "category", gender: "unisexe", grade: "tres_bon", sizes: [], price: 0, mode: "quote", wholesale: null, wholesale_moq: 1,
    qty: 5, moq: 1, step: 1, weight: 50, pieces: 50, channels: ["wholesale", "export"], seasons: ["toute-saison"], img: "/demo/sneakers.svg", low: 1,
    name: t("Lot export de 50 paires de baskets", "Export lot of 50 pairs of sneakers", "حزمة تصدير 50 زوجاً من السنيكرز"),
    desc: t("Baskets de marque triées par pointure, prix selon destination.", "Branded sneakers sorted by size, price depends on destination.", "سنيكرز ماركات مفروزة حسب المقاس، والسعر حسب الوجهة."),
    composition: t("50 paires, pointures 36 à 45", "50 pairs, sizes 36 to 45", "50 زوجاً، مقاسات من 36 إلى 45"),
  },
];

async function installBase(q: Queryable) {
  for (const [k, v] of Object.entries(SETTINGS)) await q.query(`INSERT INTO settings (key, value) VALUES ($1,$2)`, [k, JSON.stringify(v)]);
  let pos = 0;
  for (const z of ZONES) {
    await q.query(
      `INSERT INTO shipping_zones (name, countries, base_rate, per_kg, free_over, carrier, delay, to_confirm, position) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [z.name, z.countries, z.base_rate, z.per_kg, z.free_over, z.carrier, z.delay, z.to_confirm, pos++],
    );
  }
  pos = 0;
  for (const c of CURRENCIES) {
    await q.query(`INSERT INTO currencies (code, symbol, rate, countries, position) VALUES ($1,$2,$3,$4,$5)`, [c.code, c.symbol, c.rate, c.countries, pos++]);
  }
  for (const [slug, i18n] of Object.entries(PAGES)) await q.query(`INSERT INTO pages (slug, i18n) VALUES ($1,$2)`, [slug, JSON.stringify(i18n)]);
  pos = 0;
  for (const [topic, question, a] of FAQS) {
    const i18n = Object.fromEntries((["fr", "en", "ar"] as const).map((l) => [l, { q: question[l], a: a[l] }]));
    await q.query(`INSERT INTO faqs (topic, i18n, position) VALUES ($1,$2,$3)`, [topic, JSON.stringify(i18n), pos++]);
  }
  for (const b of BANNERS) await q.query(`INSERT INTO banners (placement, link, image, i18n) VALUES ($1,$2,$3,$4)`, [b.placement, b.link, b.image, JSON.stringify(b.i18n)]);
}

/**
 * Installe l'arborescence du cahier des modifications. Sur une base existante, les anciennes
 * catégories sont reprises (mêmes identifiants, donc mêmes produits) au lieu d'être recréées.
 */
async function installTaxonomy(q: Queryable) {
  const { rows } = await q.query(`SELECT id, slug, parent_id FROM categories WHERE path IS NULL`);
  const old = new Map(rows.map((r) => [r.slug as string, r.id as number]));
  const legacy: [string, string][] = [];
  const walk = async (nodes: Node[], parent: number | null, prefix: string, universe: string) => {
    for (const [i, n] of nodes.entries()) {
      const uni = n.universe ?? universe;
      const path = prefix + n.slug;
      const values = [
        n.slug, parent, uni, JSON.stringify(n.name), i, JSON.stringify(n.description ?? {}), JSON.stringify(n.rule ?? {}), n.link ?? "", n.filters ?? null, n.in_menu ?? true, path,
      ];
      // Reprend l'ancienne catégorie, ou celle que l'équipe aurait déjà créée au même endroit
      const reuse = (n.legacy && old.get(n.legacy)) || rows.find((r) => r.slug === n.slug && r.parent_id === parent)?.id;
      const res = reuse
        ? await q.query(
            `UPDATE categories SET slug=$1, parent_id=$2, universe=$3, name=$4, position=$5, description=$6, rule=$7, link=$8, filters=$9, in_menu=$10, path=$11 WHERE id=$12 RETURNING id`,
            [...values, reuse],
          )
        : await q.query(
            `INSERT INTO categories (slug, parent_id, universe, name, position, description, rule, link, filters, in_menu, path) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
            values,
          );
      if (n.legacy && n.legacy !== path) legacy.push([n.legacy, path]);
      if (n.children) await walk(n.children, res.rows[0].id, `${path}/`, uni);
    }
  };
  await walk(TREE, null, "", "luxbal");
  await refreshPaths(q); // calcule aussi l'adresse des catégories ajoutées à la main
  for (const [from, to] of legacy) await addRedirect(q, from, to);

  for (const [i, c] of COLLECTIONS.entries()) {
    await q.query(
      `INSERT INTO collections (slug, kind, name, description, period_start, period_end, auto_feature, position) VALUES ($1,'season',$2,$3,$4,$5,$6,$7) ON CONFLICT (slug) DO NOTHING`,
      [c.slug, JSON.stringify(c.name), JSON.stringify(c.description), c.period_start, c.period_end, c.period_start !== "", i],
    );
  }
  for (const [i, g] of GROUPS.entries()) await q.query(`INSERT INTO customer_groups (name, kind, position) VALUES ($1,$2,$3) ON CONFLICT (name) DO NOTHING`, [g.name, g.kind, i]);
  for (const [i, [value, en, ar, hex]] of COLORS.entries()) {
    await q.query(`INSERT INTO attributes (type, value, name, hex, position) VALUES ('color',$1,$2,$3,$4) ON CONFLICT (type, value) DO NOTHING`, [
      value, JSON.stringify({ fr: value, en, ar }), hex, i,
    ]);
  }
  await q.query(`INSERT INTO settings (key, value) VALUES ('pricing_priority', '["contract","group","volume"]') ON CONFLICT (key) DO NOTHING`);
}

const langs3 = (name: T3, desc: T3) => Object.fromEntries((["fr", "en", "ar"] as const).map((l) => [l, { name: name[l], description: desc[l] }]));

async function installDemo(q: Queryable) {
  let day = 0;
  for (const [sku, , universe, gender, condition, grade, brand, color, sizes, price, promo, img, name, featured, qty] of DEMO) {
    const desc = {
      fr: `${name.fr} — ${brand}, coloris ${color.toLowerCase()}. ${condition === "used" ? "Pièce de seconde main contrôlée par LUX BAL." : "Article neuf."}`,
      en: `${name.en} — ${brand}. ${condition === "used" ? "Second-hand piece inspected by LUX BAL." : "Brand-new item."}`,
      ar: `${name.ar} — ${brand}. ${condition === "used" ? "قطعة مستعملة مفحوصة من طرف لوكس بال." : "قطعة جديدة."}`,
    };
    await q.query(
      `INSERT INTO products (sku, slug, universe, gender, condition, grade, brand, color, sizes, price, promo_price,
         quantity, unique_piece, featured, images, i18n, composition, defects, wholesale_price, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19, now() - ($20 || ' days')::interval)`,
      [
        sku, slugify(`${name.fr}-${sku}`), universe, gender, condition, grade, brand, color, sizes, price, promo,
        qty ?? 1, !qty, Boolean(featured), [img], JSON.stringify(langs3(name, desc)),
        universe === "ofeir" ? "98 % coton, 2 % élasthanne" : "", grade === "bon" ? "Légères traces d'usure, voir photos." : "",
        universe === "ofeir" ? Math.round(price * 0.6) : null, String(day),
      ],
    );
    day += 2;
  }
  const pub = new Date();
  for (const [i, p] of POSTS.entries()) {
    await q.query(`INSERT INTO posts (slug, i18n, tags, published, published_at, cover) VALUES ($1,$2,$3,true,$4,$5) ON CONFLICT (slug) DO NOTHING`, [
      p.slug, JSON.stringify(p.i18n), p.tags, new Date(pub.getTime() - i * 6 * 86400_000).toISOString(), "",
    ]);
  }
}

const linkProduct = async (q: Queryable, id: number, cats: string[], collections: string[]) => {
  await q.query(`INSERT INTO product_categories (product_id, category_id) SELECT $1, id FROM categories WHERE path = ANY($2::text[]) ON CONFLICT DO NOTHING`, [id, cats]);
  await q.query(`INSERT INTO product_collections (product_id, collection_id) SELECT $1, id FROM collections WHERE slug = ANY($2::text[]) ON CONFLICT DO NOTHING`, [id, collections]);
};

/** Nouvelles adresses des anciennes catégories, trop générales pour un classement précis. */
const LEGACY_PATHS = [
  "homme", "femme", "enfant", "chaussures", "accessoires", "accessoires/sacs", "chaussures-accessoires",
  "ofeir-legacy/jeans-homme", "ofeir-legacy/vestes-en-denim", "ofeir-legacy/t-shirts",
];

/** Classe les produits de démonstration ; `fresh` = base neuve (développement, tests). */
async function classifyDemo(q: Queryable, fresh: boolean) {
  for (const [sku, l] of Object.entries(DEMO_LINKS)) {
    const { rows } = await q.query(
      // Un produit déjà reclassé à la main garde sa catégorie
      `UPDATE products SET category_id = CASE WHEN category_id IS NULL OR category_id IN (SELECT id FROM categories WHERE path = ANY($5::text[]))
           THEN (SELECT id FROM categories WHERE path = $2) ELSE category_id END,
         gender = COALESCE($3, gender), origin = $4,
         channels = CASE WHEN wholesale_price IS NOT NULL THEN '{retail,wholesale}'::text[] ELSE channels END,
         wholesale_moq = CASE WHEN wholesale_price IS NOT NULL THEN 10 ELSE wholesale_moq END
       WHERE sku = $1 RETURNING id`,
      [sku, l.main, l.gender ?? null, fresh ? (l.origin ?? "") : "", LEGACY_PATHS],
    );
    if (rows[0]) await linkProduct(q, rows[0].id, l.also ?? [], l.seasons);
  }
  // Sur un site déjà en ligne, ces exemples restent en brouillon : à relire avant publication
  const status = fresh ? "available" : "draft";
  for (const d of DEMO_PRO) {
    const { rows } = await q.query(
      `INSERT INTO products (sku, slug, category_id, gender, condition, grade, sizes, price, price_mode, wholesale_price, wholesale_moq, quantity, moq, qty_step, low_stock,
         unique_piece, weight_kg, sale_unit, channels, lot_kind, lot_pieces, lot_composition, images, i18n, status)
       VALUES ($1,$2,(SELECT id FROM categories WHERE path = $3),$4,'used',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,false,$15,$16,$17,$18,$19,$20,$21,$22,$23)
       ON CONFLICT DO NOTHING RETURNING id`,
      [
        d.sku, slugify(`${d.name.fr}-${d.sku}`), d.main, d.gender, d.grade, d.sizes, d.price, d.mode, d.wholesale, d.wholesale_moq, d.qty, d.moq, d.step, d.low,
        d.weight, d.unit, d.channels, d.lot_kind ?? null, d.pieces ?? null, JSON.stringify(d.composition ?? {}), [d.img], JSON.stringify(langs3(d.name, d.desc)), status,
      ],
    );
    if (rows[0]) await linkProduct(q, rows[0].id, [], d.seasons);
  }
  if (!fresh) return;
  // Un produit à variantes : stock suivi par taille
  const { rows } = await q.query(`SELECT id FROM products WHERE sku = 'OF-J-001'`);
  for (const [i, size] of ["W30/L32", "W32/L32", "W34/L32", "W36/L34"].entries()) {
    await q.query(`INSERT INTO product_variants (product_id, size, color, quantity, position) VALUES ($1,$2,'Indigo brut',3,$3)`, [rows[0].id, size, i]);
  }
  await syncVariants(q, rows[0].id);
}

/** Version des données installées : à changer uniquement pour une nouvelle migration de données. */
const DATA_VERSION = "2026-12-27";

/** Correction de données appliquée une seule fois par base, même si plusieurs instances démarrent ensemble. */
async function once(db: Db, key: string, date: string, fix: (q: Queryable) => Promise<unknown>) {
  if (await getState(db, key)) return;
  await db.tx(async (q) => {
    await q.query(`SELECT pg_advisory_xact_lock(${MIGRATION_LOCK})`);
    if (await getState(q, key)) return;
    await fix(q);
    await setState(q, key, date);
  });
}

/**
 * Passe les produits d'exemple en brouillon : un client pouvait commander un article qui n'existe pas.
 * Réservés et vendus compris : une commande annulée les remettrait en vente.
 * Une fiche dont l'équipe a remplacé le dessin par une photo n'est plus un exemple et reste en ligne.
 */
const hideDemo = (q: Queryable) =>
  q.query(
    `UPDATE products SET status = 'draft', updated_at = now()
     WHERE sku = ANY($1) AND status IN ('available','reserved','sold') AND NOT EXISTS (SELECT 1 FROM unnest(images) i WHERE i NOT LIKE '/demo/%')`,
    [DEMO.map((d) => d[0])],
  );

/** Horaires changés en français par l'équipe : reporte la même information en anglais et en arabe, si ces textes sont encore ceux de départ. */
const translateHours = (q: Queryable) =>
  q.query(
    `UPDATE settings SET value = jsonb_set(value, '{hours}', (value->'hours') || $1::jsonb)
     WHERE key = 'contact' AND value->'hours'->>'fr' = 'Lun – Dim · 09h – 18h / Ven OFF'
       AND value->'hours'->>'en' = $2 AND value->'hours'->>'ar' = $3`,
    [
      JSON.stringify({ en: "Mon – Sun · 9am – 6pm / Closed Friday", ar: "الإثنين – الأحد · 09:00 – 18:00 / مغلق يوم الجمعة" }),
      HOURS.en,
      HOURS.ar,
    ],
  );

export async function seed(db: Db) {
  const live = (await getState(db, "data")) !== null; // base déjà en service, à ne pas confondre avec une installation neuve
  if ((await getState(db, "data")) !== DATA_VERSION) {
    await db.tx(async (q) => {
      await q.query(`SELECT pg_advisory_xact_lock(${MIGRATION_LOCK})`);
      if ((await getState(q, "data")) === DATA_VERSION) return; // une autre instance vient de le faire
      const count = async (table: string) => (await q.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n as number;
      if ((await count("settings")) === 0) await installBase(q);
      await installTaxonomy(q);
      const fresh = (await count("products")) === 0;
      if (config.seedDemo && fresh) await installDemo(q);
      await q.query(`UPDATE products SET colors = ARRAY[color] WHERE color <> '' AND cardinality(colors) = 0`);
      if (config.seedDemo && (await q.query(`SELECT 1 FROM products WHERE sku = 'LB-H-001'`)).rows[0]) await classifyDemo(q, fresh);
      await q.query(
        `INSERT INTO attributes (type, value, name)
         SELECT DISTINCT 'brand', brand, '{}'::jsonb FROM products WHERE brand <> ''
         UNION SELECT DISTINCT 'color', color, jsonb_build_object('fr', color) FROM products WHERE color <> ''
         ON CONFLICT (type, value) DO NOTHING`,
      );
      await setState(q, "data", DATA_VERSION);
    });
  }

  // Une seule fois : les anciennes inscriptions rattachaient les commandes passées sans compte sur la seule
  // foi de l'e-mail. On détache celles antérieures au compte ; le client les ajoute avec leur numéro.
  await once(db, "guest_orders_detached", "2026-12-28", (q) =>
    q.query(`UPDATE orders SET user_id = NULL FROM users u WHERE orders.user_id = u.id AND orders.created_at < u.created_at`),
  );
  // Une installation neuve garde ses exemples publiés, pour voir le site rempli
  await once(db, "demo_products_hidden", "2026-12-29", async (q) => live && hideDemo(q));
  await once(db, "hours_translated", "2026-12-29", translateHours);

  if (config.adminEmail && config.adminPassword) {
    const admins = await db.query(`SELECT 1 FROM users WHERE role = 'admin' LIMIT 1`);
    if (!admins.rows[0]) {
      // Le mot de passe est toujours remplacé : une inscription publique faite avant avec le même
      // e-mail (non vérifié) ne doit pas donner un accès administrateur, session déjà ouverte comprise.
      await db.query(
        `INSERT INTO users (email, password_hash, name, role) VALUES ($1,$2,'Administrateur','admin')
         ON CONFLICT (email) DO UPDATE SET role = 'admin', password_hash = EXCLUDED.password_hash, reset_token = NULL, token_version = users.token_version + 1`,
        [config.adminEmail.toLowerCase(), await hashPassword(config.adminPassword)],
      );
    }
  }
}

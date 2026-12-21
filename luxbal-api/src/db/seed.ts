import type { Db } from "./index.ts";
import { config } from "../lib/config.ts";
import { hashPassword } from "../lib/auth.ts";
import { slugify } from "../lib/util.ts";

const t = (fr: string, en: string, ar: string) => ({ fr, en, ar });

const SETTINGS: Record<string, unknown> = {
  contact: {
    phones: [
      { name: "Marwan", name_ar: "مروان", display: "+212 (0)663 61 62 28", tel: "+212663616228", wa: "212663616228" },
      { name: "Badr", name_ar: "بدر", display: "+212 (0)630 01 99 92", tel: "+212630019992", wa: "212630019992" },
    ],
    whatsapp: "212663616228",
    email: "contact@luxbal.com",
    address: t("Qorea, Sidi Maarouf 03 rue 06, Casablanca", "Qorea, Sidi Maarouf 03 street 06, Casablanca", "القريعة، سيدي معروف، زنقة 3، رقم 6، الدار البيضاء"),
    hours: t("Lun – Sam · 10h – 19h", "Mon – Sat · 10am – 7pm", "الإثنين – السبت · 10:00 – 19:00"),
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

const CATEGORIES: [string, string, ReturnType<typeof t>, string?][] = [
  ["homme", "luxbal", t("Homme", "Men", "رجال")],
  ["femme", "luxbal", t("Femme", "Women", "نساء")],
  ["enfant", "luxbal", t("Enfant", "Kids", "أطفال")],
  ["chaussures-accessoires", "luxbal", t("Chaussures & accessoires", "Shoes & accessories", "أحذية وإكسسوارات")],
  ["chaussures", "luxbal", t("Chaussures", "Shoes", "أحذية"), "chaussures-accessoires"],
  ["sacs", "luxbal", t("Sacs", "Bags", "حقائب"), "chaussures-accessoires"],
  ["accessoires", "luxbal", t("Accessoires", "Accessories", "إكسسوارات"), "chaussures-accessoires"],
  ["ofeir-jeans", "ofeir", t("Jeans", "Jeans", "جينز")],
  ["ofeir-vestes", "ofeir", t("Vestes", "Jackets", "سترات")],
  ["ofeir-essentiels", "ofeir", t("Essentiels", "Essentials", "أساسيات")],
];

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

export async function seed(db: Db) {
  const has = await db.query(`SELECT count(*)::int AS n FROM settings`);
  if (has.rows[0].n === 0) {
    for (const [k, v] of Object.entries(SETTINGS)) await db.query(`INSERT INTO settings (key, value) VALUES ($1,$2)`, [k, JSON.stringify(v)]);
    let pos = 0;
    for (const [slug, universe, name, parent] of CATEGORIES) {
      await db.query(
        `INSERT INTO categories (slug, universe, name, position, parent_id) VALUES ($1,$2,$3,$4,(SELECT id FROM categories WHERE slug = $5))`,
        [slug, universe, JSON.stringify(name), pos++, parent ?? null],
      );
    }
    pos = 0;
    for (const z of ZONES) {
      await db.query(
        `INSERT INTO shipping_zones (name, countries, base_rate, per_kg, free_over, carrier, delay, to_confirm, position) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [z.name, z.countries, z.base_rate, z.per_kg, z.free_over, z.carrier, z.delay, z.to_confirm, pos++],
      );
    }
    pos = 0;
    for (const c of CURRENCIES) {
      await db.query(`INSERT INTO currencies (code, symbol, rate, countries, position) VALUES ($1,$2,$3,$4,$5)`, [c.code, c.symbol, c.rate, c.countries, pos++]);
    }
    for (const [slug, i18n] of Object.entries(PAGES)) await db.query(`INSERT INTO pages (slug, i18n) VALUES ($1,$2)`, [slug, JSON.stringify(i18n)]);
    pos = 0;
    for (const [topic, q, a] of FAQS) {
      const i18n = Object.fromEntries((["fr", "en", "ar"] as const).map((l) => [l, { q: q[l], a: a[l] }]));
      await db.query(`INSERT INTO faqs (topic, i18n, position) VALUES ($1,$2,$3)`, [topic, JSON.stringify(i18n), pos++]);
    }
    for (const b of BANNERS) await db.query(`INSERT INTO banners (placement, link, image, i18n) VALUES ($1,$2,$3,$4)`, [b.placement, b.link, b.image, JSON.stringify(b.i18n)]);
  }

  const products = await db.query(`SELECT count(*)::int AS n FROM products`);
  if (config.seedDemo && products.rows[0].n === 0) {
    let day = 0;
    for (const [sku, cat, universe, gender, condition, grade, brand, color, sizes, price, promo, img, name, featured, qty] of DEMO) {
      const desc = {
        fr: `${name.fr} — ${brand}, coloris ${color.toLowerCase()}. ${condition === "used" ? "Pièce de seconde main contrôlée par LUX BAL." : "Article neuf."}`,
        en: `${name.en} — ${brand}. ${condition === "used" ? "Second-hand piece inspected by LUX BAL." : "Brand-new item."}`,
        ar: `${name.ar} — ${brand}. ${condition === "used" ? "قطعة مستعملة مفحوصة من طرف لوكس بال." : "قطعة جديدة."}`,
      };
      const i18n = Object.fromEntries((["fr", "en", "ar"] as const).map((l) => [l, { name: name[l], description: desc[l] }]));
      await db.query(
        `INSERT INTO products (sku, slug, universe, category_id, gender, condition, grade, brand, color, sizes, price, promo_price,
           quantity, unique_piece, featured, images, i18n, composition, defects, wholesale_price, created_at)
         VALUES ($1,$2,$3,(SELECT id FROM categories WHERE slug=$4),$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20, now() - ($21 || ' days')::interval)`,
        [
          sku, slugify(`${name.fr}-${sku}`), universe, cat, gender, condition, grade, brand, color, sizes, price, promo,
          qty ?? 1, !qty, Boolean(featured), [img], JSON.stringify(i18n),
          universe === "ofeir" ? "98 % coton, 2 % élasthanne" : "", grade === "bon" ? "Légères traces d'usure, voir photos." : "",
          universe === "ofeir" ? Math.round(price * 0.6) : null, String(day),
        ],
      );
      day += 2;
    }
    const pub = new Date();
    for (const [i, p] of POSTS.entries()) {
      await db.query(`INSERT INTO posts (slug, i18n, tags, published, published_at, cover) VALUES ($1,$2,$3,true,$4,$5)`, [
        p.slug, JSON.stringify(p.i18n), p.tags, new Date(pub.getTime() - i * 6 * 86400_000).toISOString(), "",
      ]);
    }
  }

  if (config.adminEmail && config.adminPassword) {
    const admins = await db.query(`SELECT 1 FROM users WHERE role = 'admin' LIMIT 1`);
    if (!admins.rows[0]) {
      await db.query(
        `INSERT INTO users (email, password_hash, name, role) VALUES ($1,$2,'Administrateur','admin')
         ON CONFLICT (email) DO UPDATE SET role = 'admin'`,
        [config.adminEmail.toLowerCase(), await hashPassword(config.adminPassword)],
      );
    }
  }
}

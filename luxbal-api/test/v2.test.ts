/** Critères de recette du cahier des modifications (27/12/2026, §11), côté API. */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import type { Express } from "express";

process.env.QUIET_MAIL = "1";
process.env.ADMIN_EMAIL = "admin@test.local";
process.env.ADMIN_PASSWORD = "admin-password-123";

const { createDb, migrate } = await import("../src/db/index.ts");
const { seed } = await import("../src/db/seed.ts");
const { buildApp } = await import("../src/app.ts");
const { inPeriod } = await import("../src/services/collections.ts");

const db = createDb({ memory: true });
let app: Express;
let admin: Record<string, string>;
const customer = { name: "Client Test", phone: "+212600000000", address: "1 rue Test", city: "Casablanca", country: "MA" };

const get = (url: string, h: Record<string, string> = {}) => request(app).get(url).set(h);
const post = (url: string, body: object, h: Record<string, string> = {}) => request(app).post(url).set(h).send(body);
const patch = (url: string, body: object, h: Record<string, string> = admin) => request(app).patch(url).set(h).send(body);
const skus = async (q: string) => ((await get(`/api/products?per_page=60&${q}`)).body.items as any[]).map((p) => p.sku).sort();
const bySku = async (sku: string) => (await get(`/api/products/${sku}`)).body.product;
const cat = async (path: string) => ((await get("/api/admin/categories", admin)).body as any[]).find((c) => c.path === path);
const col = async (slug: string) => ((await get("/api/admin/collections", admin)).body as any[]).find((c) => c.slug === slug);

async function client(email: string, extra: object = {}) {
  const r = await post("/api/auth/register", { email, password: "motdepasse1", name: "Client Pro", ...extra });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return { id: r.body.user.id as number, user: r.body.user, h: { Authorization: `Bearer ${r.body.token}` } };
}
const price = async (product_id: number, qty: number, h: Record<string, string> = {}) => (await post("/api/pricing", { items: [{ product_id, qty }] }, h)).body.items[0];

before(async () => {
  await migrate(db);
  await seed(db);
  app = buildApp(db, { rateLimit: false });
  const res = await post("/api/auth/login", { email: "admin@test.local", password: "admin-password-123" });
  admin = { Authorization: `Bearer ${res.body.token}` };
});
after(() => db.close());

describe("menu et catégories", () => {
  it("propose les 9 rubriques du cahier et les 4 saisons, dans les trois langues", async () => {
    const fr = (await get("/api/menu?lang=fr")).body;
    assert.deepEqual(fr.items.map((i: any) => i.label), ["Nouveautés", "Homme", "Femme", "Enfant", "Chaussures", "Accessoires", "OFEIR LEGACY", "Promotions", "Professionnels"]);
    assert.deepEqual(fr.items.map((i: any) => i.children.length), [3, 11, 13, 11, 10, 12, 7, 5, 6]);
    assert.equal(fr.collections.length, 4);
    for (const lang of ["en", "ar"]) {
      const m = (await get(`/api/menu?lang=${lang}`)).body;
      const labels = m.items.flatMap((i: any) => [i.label, ...i.children.map((c: any) => c.label)]);
      assert.ok(labels.every(Boolean));
      if (lang === "ar") assert.ok(labels.filter((l: string) => l !== "OFEIR LEGACY").every((l: string) => /[\u0600-\u06ff]/.test(l)), "tous les libellés sont en arabe");
    }
  });

  it("une catégorie et une sous-catégorie créées dans l'administration apparaissent dans le menu", async () => {
    const c = await post("/api/admin/categories", { name: { fr: "Maison", en: "Home", ar: "المنزل" } }, admin);
    assert.equal(c.status, 201, JSON.stringify(c.body));
    const s = await post("/api/admin/categories", { name: { fr: "Linge de lit" }, parent_id: c.body.id }, admin);
    assert.equal(s.body.path, "maison/linge-de-lit");
    const ss = await post("/api/admin/categories", { name: { fr: "Draps" }, parent_id: s.body.id }, admin);
    assert.equal(ss.body.path, "maison/linge-de-lit/draps", "plusieurs niveaux possibles");
    const menu = (await get("/api/menu?lang=ar")).body.items;
    const maison = menu.find((i: any) => i.href === "/maison");
    assert.equal(maison.label, "المنزل");
    assert.equal(maison.children[0].children[0].href, "/maison/linge-de-lit/draps");

    // Masquer le parent masque toute la branche
    await patch(`/api/admin/categories/${c.body.id}`, { active: false });
    assert.equal((await get("/api/menu")).body.items.some((i: any) => i.href === "/maison"), false);
    assert.equal((await get("/api/resolve?path=maison/linge-de-lit")).status, 404);
    await patch(`/api/admin/categories/${c.body.id}`, { active: true });

    // Changer l'adresse laisse une redirection
    await patch(`/api/admin/categories/${s.body.id}`, { slug: "literie" });
    assert.deepEqual((await get("/api/resolve?path=maison/linge-de-lit/draps")).body, { type: "redirect", to: "/maison/literie/draps" });
  });

  it("change l'ordre, refuse les boucles et les adresses réservées", async () => {
    const [h, f] = [await cat("homme"), await cat("femme")];
    await post("/api/admin/categories/reorder", { ids: [f.id, h.id] }, admin);
    const hrefs = (await get("/api/menu")).body.items.map((i: any) => i.href);
    assert.ok(hrefs.indexOf("/femme") < hrefs.indexOf("/homme"));
    const child = await cat("homme/chemises");
    assert.equal((await patch(`/api/admin/categories/${h.id}`, { parent_id: child.id })).status, 400);
    assert.equal((await post("/api/admin/categories", { name: { fr: "Panier" } }, admin)).status, 400);
    assert.equal((await post("/api/admin/categories", { name: { fr: "Chemises" }, parent_id: h.id }, admin)).status, 409);
  });

  it("une modification partielle ne touche pas aux autres champs", async () => {
    const before = await cat("homme/chemises");
    const res = await patch(`/api/admin/categories/${before.id}`, { in_menu: false });
    assert.equal(res.body.parent_id, before.parent_id);
    assert.equal(res.body.position, before.position);
    await patch(`/api/admin/categories/${before.id}`, { in_menu: true });
    const eur = await patch("/api/admin/currencies/EUR", { rate: 0.09 });
    assert.ok(eur.body.countries.includes("FR"), "les pays de la devise sont conservés");
  });

  it("contrôle les produits liés avant suppression", async () => {
    const c = await cat("homme/costumes-blazers");
    const p = await bySku("LB-H-002");
    await patch(`/api/admin/products/${p.id}`, { category_ids: [c.id] });
    const refused = await request(app).delete(`/api/admin/categories/${c.id}`).set(admin);
    assert.equal(refused.status, 409);
    assert.equal(refused.body.details.products, 1);
    assert.equal((await request(app).delete(`/api/admin/categories/${(await cat("homme")).id}`).set(admin)).status, 409, "contient des sous-catégories");
    const target = await cat("homme/vestes-blousons");
    assert.equal((await request(app).delete(`/api/admin/categories/${c.id}?move_to=${target.id}`).set(admin)).status, 204);
    assert.equal((await get("/api/resolve?path=homme/costumes-blazers")).body.to, "/homme/vestes-blousons");
  });

  it("conserve les anciennes adresses", async () => {
    assert.equal((await get("/api/resolve?path=homme")).body.type, "category");
    assert.equal((await get("/api/resolve?path=chaussures-accessoires")).body.type, "category");
    assert.deepEqual((await get("/api/resolve?path=ofeir-jeans")).body, { type: "redirect", to: "/ofeir-legacy/jeans-homme" });
    assert.deepEqual((await get("/api/resolve?path=professionnels/vente-en-gros")).body, { type: "redirect", to: "/vente-en-gros" });
    assert.ok((await skus("category=ofeir-jeans")).includes("OF-J-001"));
  });
});

describe("produit unique, plusieurs rayons et saisons", () => {
  it("apparaît dans chaque catégorie sans dupliquer la fiche ni le stock", async () => {
    const before = (await db.query(`SELECT count(*)::int AS n FROM products`)).rows[0].n;
    for (const c of ["ofeir-legacy", "ofeir-legacy/jeans-homme", "homme", "homme/jeans-pantalons"]) assert.ok((await skus(`category=${c}`)).includes("OF-J-001"), c);
    const p = await bySku("OF-J-001");
    const order = await post("/api/checkout", { email: "m@test.local", customer, items: [{ product_id: p.id, qty: 1, size: "W32/L32" }], accept_terms: true });
    assert.equal(order.status, 201, JSON.stringify(order.body));
    const seen = await Promise.all(["ofeir-legacy/jeans-homme", "homme/jeans-pantalons"].map(async (c) => (await get(`/api/products?per_page=60&category=${c}`)).body.items.find((x: any) => x.sku === "OF-J-001").quantity));
    assert.deepEqual(seen, [11, 11], "un seul stock partagé");
    const fresh = await bySku("OF-J-001");
    assert.equal(fresh.variants.find((v: any) => v.size === "W32/L32").quantity, 2);
    assert.equal((await db.query(`SELECT count(*)::int AS n FROM products`)).rows[0].n, before);
    // Annulation : la variante retrouve son stock
    await patch(`/api/admin/orders/${order.body.order.id}`, { status: "cancelled" });
    assert.equal((await bySku("OF-J-001")).variants.find((v: any) => v.size === "W32/L32").quantity, 3);
  });

  it("une saison s'ajoute sans quitter la catégorie d'origine, même si la collection est masquée", async () => {
    const [ete, hiver, p] = [await col("ete"), await col("hiver"), await bySku("LB-H-001")];
    await patch(`/api/admin/products/${p.id}`, { collection_ids: [ete.id, hiver.id] });
    for (const q of ["collection=ete", "collection=hiver", "category=homme/chemises", "category=homme&season=ete"]) assert.ok((await skus(q)).includes("LB-H-001"), q);
    await patch(`/api/admin/collections/${ete.id}`, { active: false });
    assert.equal((await get("/api/collections/ete")).status, 404);
    assert.deepEqual(await skus("collection=ete"), []);
    assert.ok((await skus("category=homme/chemises")).includes("LB-H-001"));
    assert.equal((await get("/api/menu")).body.collections.some((c: any) => c.slug === "ete"), false);
    await patch(`/api/admin/collections/${ete.id}`, { active: true });
  });

  it("l'administrateur choisit la collection à la une, ou la laisse suivre le calendrier", async () => {
    const [ete, hiver] = [await col("ete"), await col("hiver")];
    await patch(`/api/admin/collections/${hiver.id}`, { auto_feature: false, featured: false });
    await patch(`/api/admin/collections/${ete.id}`, { auto_feature: false, featured: true });
    const list = (await get("/api/collections")).body;
    assert.equal(list[0].slug, "ete");
    assert.deepEqual(list.filter((c: any) => c.featured).map((c: any) => c.slug), ["ete"]);
    assert.equal(inPeriod("09-15", "03-14", new Date("2026-12-27")), true);
    assert.equal(inPeriod("09-15", "03-14", new Date("2026-06-01")), false);
    assert.equal(inPeriod("03-15", "09-14", new Date("2026-06-01")), true);
    const custom = await post("/api/admin/collections", { name: { fr: "Rentrée" }, kind: "custom" }, admin);
    assert.equal(custom.body.slug, "rentree", "nouvelles collections possibles");
  });

  it("actions groupées sur plusieurs fiches", async () => {
    const c = await col("mi-saison");
    const p = await bySku("LB-A-002");
    assert.equal((await skus("collection=mi-saison")).includes("LB-A-002"), false);
    await post("/api/admin/products/bulk", { ids: [p.id], add_collection: c.id }, admin);
    assert.ok((await skus("collection=mi-saison")).includes("LB-A-002"));
  });
});

describe("filtres", () => {
  it("se combinent et ne proposent jamais une valeur sans résultat", async () => {
    const combos = ["", "category=homme", "category=femme&season=hiver", "category=homme&season=hiver&condition=used", "collection=hiver", "category=promotions", "category=professionnels", "category=chaussures&gender=homme", "category=homme&brand=__none__"];
    const params: Record<string, string> = { category: "cat" };
    for (const base of combos) {
      const f = (await get(`/api/products?${base}`)).body.facets;
      for (const key of ["category", "gender", "season", "condition", "grade", "size", "brand", "color", "sale_unit", "origin", "availability"]) {
        for (const v of f[key]) {
          assert.ok(v.count > 0);
          const own = new URLSearchParams(base);
          own.set(params[key] ?? key, v.value);
          const r = await get(`/api/products?${own}`);
          assert.equal(r.body.total, v.count, `${base} + ${key}=${v.value}`);
        }
      }
    }
  });

  it("sélection multiple, grades A/B/C, prix en devise et ordre des tailles", async () => {
    const f = (await get("/api/products?category=homme")).body.facets;
    const brands = f.brand.slice(0, 2);
    const both = await get(`/api/products?category=homme&brand=${encodeURIComponent(brands.map((b: any) => b.value).join(","))}`);
    assert.equal(both.body.total, brands[0].count + brands[1].count);
    assert.equal((await get("/api/products?grade=A")).body.total, (await get("/api/products?grade=excellent")).body.total);
    const mad = (await get("/api/products?min_price=500")).body.total;
    await patch("/api/admin/currencies/EUR", { rate: 0.1 });
    assert.equal((await get("/api/products?min_price=50&currency=EUR")).body.total, mad);
    const alpha = f.size.filter((s: any) => s.group === "alpha").map((s: any) => s.value);
    assert.deepEqual(alpha, ["XS", "S", "M", "L", "XL", "XXL"].filter((s) => alpha.includes(s)));
  });

  it("les filtres utiles se règlent par catégorie", async () => {
    const c = await cat("accessoires/montres");
    await patch(`/api/admin/categories/${c.id}`, { filters: ["brand", "price"] });
    assert.deepEqual((await get("/api/products?category=accessoires/montres")).body.facets.filters, ["brand", "price"]);
    const parent = await cat("accessoires");
    assert.deepEqual((await get("/api/products?category=accessoires/sacs")).body.facets.filters, ["gender", "season", "condition", "grade", "size", "brand", "color", "price", "availability", "sale_unit", "origin"]);
    assert.ok(parent.filters.length > 2);
  });
});

describe("prix personnalisés", () => {
  const SECRET = /wholesale_price|wholesale_moq|export_price|tajer_id|price_rules|pricing_priority/;

  it("aucun tarif professionnel ne sort dans les réponses publiques", async () => {
    const p = await bySku("LB-K-002"); // réservé aux professionnels
    assert.equal(p.price, null);
    assert.equal(p.effective_price, null);
    assert.equal(p.price_hidden, true);
    for (const url of [
      "/api/products?per_page=60", "/api/products?per_page=60&universe=ofeir", "/api/products?per_page=60&channel=wholesale", "/api/products/OF-J-001", "/api/products/LB-L-001",
      "/api/settings", "/api/menu", "/api/collections", "/api/categories", "/api/sitemap",
    ]) {
      const r = await get(url);
      assert.equal(r.status, 200, url);
      assert.doesNotMatch(JSON.stringify(r.body), SECRET, url);
    }
    // Un prix masqué ne se devine ni par le filtre ni par la fourchette de prix
    assert.equal((await skus("channel=wholesale&min_price=59&max_price=61")).includes("LB-K-002"), false);
    const pub = await price(p.id, 20);
    assert.deepEqual([pub.unit_price, pub.source, pub.tiers.length, pub.orderable], [null, "quote", 0, false]);
    for (const url of ["/api/admin/price-rules", "/api/admin/customers", "/api/admin/customer-groups", "/api/admin/pricing-priority"]) assert.equal((await get(url)).status, 401, url);
  });

  it("applique contrat → groupe → volume → devis, uniquement après validation du compte", async () => {
    const jean = await bySku("OF-J-001");
    const pro = await client("pro@test.local", { company: { name: "Boutique Atlas", tax_id: "ICE001" } });
    assert.equal(pro.user.pro_status, "pending");
    const publicUnit = (await price(jean.id, 1)).unit_price;
    assert.equal((await price(jean.id, 10, pro.h)).unit_price, publicUnit, "compte en attente = prix public");

    const groups = (await get("/api/admin/customer-groups", admin)).body;
    const g = groups.find((x: any) => x.name === "Grossistes");
    await patch(`/api/admin/customers/${pro.id}`, { pro_status: "approved" });
    // Volume : prix professionnel de la fiche dès 10 pièces
    assert.equal((await price(jean.id, 1, pro.h)).source, "public");
    const vol = await price(jean.id, 10, pro.h);
    assert.equal(vol.source, "volume");
    assert.ok(vol.unit_price < publicUnit);
    assert.deepEqual(vol.tiers.map((t: any) => t.min_qty), [1, 10]);

    // Groupe : remise sur le prix public
    await patch(`/api/admin/customer-groups/${g.id}`, { discount_percent: 20 });
    await patch(`/api/admin/customers/${pro.id}`, { group_id: g.id });
    const grp = await price(jean.id, 1, pro.h);
    assert.deepEqual([grp.source, grp.unit_price], ["group", Math.round(jean.price * 0.8 * 100) / 100]);

    // Contrat : prioritaire sur le groupe, même s'il est plus cher
    assert.equal((await get("/api/admin/pricing-targets?q=OL-")).status, 401);
    const targets = (await get(`/api/admin/pricing-targets?q=${jean.sku}`, admin)).body;
    assert.deepEqual(targets.products.map((p: any) => p.id), [jean.id]);
    assert.ok(targets.categories.some((c: any) => c.label === "Homme › Chemises"));
    const rule = await post("/api/admin/price-rules", { user_id: pro.id, product_id: jean.id, price: Math.round(jean.price * 0.9) }, admin);
    assert.equal(rule.status, 201, JSON.stringify(rule.body));
    assert.equal((await price(jean.id, 1, pro.h)).source, "contract");

    // L'ordre se change dans l'administration
    await request(app).put("/api/admin/settings/pricing_priority").set(admin).send(["group", "contract", "volume"]);
    assert.equal((await price(jean.id, 1, pro.h)).source, "group");
    await request(app).put("/api/admin/settings/pricing_priority").set(admin).send(["contract", "group", "volume"]);

    // Un autre client, même professionnel, ne voit pas ce contrat
    const other = await client("autre-pro@test.local");
    await patch(`/api/admin/customers/${other.id}`, { pro_status: "approved" });
    assert.equal((await price(jean.id, 1, other.h)).source, "public");

    // La commande est facturée au tarif du client, recalculé par le serveur
    const order = await post("/api/checkout", { email: "pro@test.local", customer, items: [{ product_id: jean.id, qty: 2, size: "W34/L32" }], accept_terms: true }, pro.h);
    assert.equal(order.status, 201, JSON.stringify(order.body));
    assert.equal(order.body.order.subtotal, Math.round(jean.price * 0.9) * 2);

    // Retirer la validation coupe l'accès immédiatement, sans attendre une reconnexion
    await patch(`/api/admin/customers/${pro.id}`, { pro_status: "refused" });
    assert.equal((await price(jean.id, 1, pro.h)).unit_price, publicUnit);
  });

  it("tarif export pour un groupe export, remise par catégorie et dates de validité", async () => {
    const p = await bySku("LB-H-003");
    await patch(`/api/admin/products/${p.id}`, { export_price: 100 });
    const exp = await client("export@test.local");
    const g = (await get("/api/admin/customer-groups", admin)).body.find((x: any) => x.kind === "export");
    await patch(`/api/admin/customers/${exp.id}`, { pro_status: "approved", group_id: g.id });
    assert.equal((await price(p.id, 1, exp.h)).unit_price, 100);

    const homme = await cat("homme");
    const r = await post("/api/admin/price-rules", { user_id: exp.id, category_id: homme.id, discount_percent: 50, ends_on: "2020-01-01" }, admin);
    assert.equal((await price(p.id, 1, exp.h)).unit_price, 100, "contrat expiré ignoré");
    await patch(`/api/admin/price-rules/${r.body.id}`, { ends_on: null });
    assert.deepEqual((await price(p.id, 1, exp.h)).source, "contract", "s'applique aux sous-catégories");
    assert.equal((await post("/api/admin/price-rules", { user_id: exp.id, category_id: homme.id, price: 10 }, admin)).status, 400);
  });
});

describe("pièce, kilo, lot", () => {
  it("la fiche refuse les incohérences d'unité", async () => {
    const base = { price: 40, i18n: { fr: { name: "Essai" } } };
    assert.equal((await post("/api/admin/products", { ...base, sku: "U-1", sale_unit: "lot", quantity: 2.5 }, admin)).status, 400);
    const kg = await post("/api/admin/products", { ...base, sku: "U-2", sale_unit: "kg", quantity: 120.5, moq: 10, qty_step: 0.5, channels: ["wholesale"] }, admin);
    assert.equal(kg.status, 201, JSON.stringify(kg.body));
    assert.deepEqual([kg.body.quantity, kg.body.unique_piece, kg.body.weight_kg], [120.5, false, 1]);
    assert.equal((await post("/api/admin/products", { ...base, sku: "U-3", price: 0 }, admin)).status, 400);
    assert.equal((await post("/api/admin/products", { ...base, sku: "U-4", price: 0, price_mode: "quote" }, admin)).status, 201);
    assert.equal((await patch(`/api/admin/products/${kg.body.id}`, { wholesale_price: 99 })).status, 400, "prix pro supérieur au prix public");
  });

  it("commande au kilo : minimum, multiples, stock et total", async () => {
    const pro = await client("kilo@test.local");
    const p = await bySku("LB-K-001");
    const buy = (qty: number, h = pro.h) => post("/api/checkout", { email: "kilo@test.local", customer, items: [{ product_id: p.id, qty }], accept_terms: true }, h);
    assert.equal((await buy(20)).status, 403, "compte non validé");
    await patch(`/api/admin/customers/${pro.id}`, { pro_status: "approved" });
    const low = await buy(10);
    assert.equal(low.status, 400);
    assert.match(low.body.error, /20 kg/);
    assert.equal((await buy(22)).status, 400, "par multiples de 5 kg");
    assert.equal((await buy(9000)).status, 409);
    const ok = await buy(100);
    assert.equal(ok.status, 201, JSON.stringify(ok.body));
    const line = ok.body.order.items[0];
    assert.deepEqual([line.unit, line.qty, line.unit_price, ok.body.order.subtotal], ["kg", 100, 38, 3800]);
    assert.match(decodeURIComponent(ok.body.whatsapp_url), /100 kg — 38 MAD\/kg/);
    assert.equal((await bySku("LB-K-001")).quantity, 750);
  });

  it("commande par lot : entier, prix du lot, sur devis non commandable", async () => {
    const pro = await client("lot@test.local");
    await patch(`/api/admin/customers/${pro.id}`, { pro_status: "approved" });
    const lot = await bySku("LB-L-001");
    assert.equal(lot.lot_pieces, 25);
    assert.match(lot.lot_composition_text, /25 chemises/);
    const buy = (id: number, qty: number) => post("/api/checkout", { email: "lot@test.local", customer, items: [{ product_id: id, qty }], accept_terms: true }, pro.h);
    assert.equal((await buy(lot.id, 1.5)).status, 400);
    const ok = await buy(lot.id, 2);
    assert.equal(ok.body.order.subtotal, 3000);
    const quote = await bySku("LB-L-003");
    assert.equal((await buy(quote.id, 1)).status, 400);
  });

  it("les catégories professionnelles trient par unité de vente", async () => {
    assert.deepEqual(await skus("category=professionnels/stock-au-kilo&brand="), ["LB-K-001", "LB-K-002", "U-2"]);
    assert.deepEqual(await skus("category=professionnels/lots-mixtes"), ["LB-L-002"]);
    assert.ok((await skus("category=professionnels/stock-a-la-piece")).includes("OF-J-001"));
    assert.equal((await skus("category=homme")).includes("LB-K-001"), false, "les offres de gros restent hors du catalogue grand public");
  });
});

describe("devis multi-produits et export", () => {
  it("demande, offre chiffrée puis réponse du client", async () => {
    const pro = await client("devis@test.local");
    const [a, b] = [await bySku("LB-L-003"), await bySku("LB-K-001")];
    const base = { kind: "export", name: "Awa", company: "Dakar Mode", phone: "+221700000000", email: "devis@test.local", items: [{ product_id: a.id, qty: 2 }, { product_id: b.id, qty: 200 }] };
    assert.equal((await post("/api/quotes", base, pro.h)).status, 400, "pays de destination requis");
    const q = await post("/api/quotes", { ...base, destination_country: "Sénégal" }, pro.h);
    assert.equal(q.status, 201, JSON.stringify(q.body));
    assert.match(decodeURIComponent(q.body.whatsapp_url), /2 lots[\s\S]*200 kg[\s\S]*Sénégal/);

    const id = q.body.quote.id;
    const saved = (await get("/api/admin/quotes", admin)).body.find((x: any) => x.id === id);
    assert.equal(saved.sale_mode, "mixed");
    await patch(`/api/admin/quotes/${id}`, { offer_prices: [2500, 35], status: "in_progress" });
    let mine = (await get("/api/me/quotes", pro.h)).body[0];
    assert.equal(mine.items[0].offer_price, undefined, "un brouillon d'offre reste interne");
    await patch(`/api/admin/quotes/${id}`, { status: "sent", offer_note: "Départ Casablanca" });
    mine = (await get("/api/me/quotes", pro.h)).body[0];
    assert.deepEqual([mine.items[0].offer_price, mine.offer_note, mine.internal_notes], [2500, "Départ Casablanca", undefined]);

    const stranger = await client("intrus@test.local");
    assert.equal((await get("/api/me/quotes", stranger.h)).body.length, 0);
    assert.equal((await post(`/api/me/quotes/${id}/answer`, { accept: true }, stranger.h)).status, 409);
    assert.equal((await post(`/api/me/quotes/${id}/answer`, { accept: true }, pro.h)).body.status, "accepted");
  });
});

describe("marques, couleurs, référencement, statistiques", () => {
  it("renommer une marque met à jour les fiches ; suppression contrôlée", async () => {
    const brands = (await get("/api/admin/attributes?type=brand", admin)).body;
    const b = brands.find((x: any) => x.linked_count > 0);
    const res = await patch(`/api/admin/attributes/${b.id}`, { value: "Marque Test" });
    assert.equal(res.status, 200);
    assert.equal((await get("/api/products?brand=Marque Test&include_sold=1")).body.total > 0, true);
    assert.equal((await request(app).delete(`/api/admin/attributes/${b.id}`).set(admin)).status, 409);
  });

  it("le plan du site n'inclut que des catégories et collections non vides", async () => {
    const s = (await get("/api/sitemap")).body;
    const paths = s.categories.map((c: any) => c.path);
    assert.ok(paths.includes("homme/chemises"));
    assert.equal(paths.includes("femme/jupes"), false);
    assert.equal(s.collections.some((c: any) => c.slug === "rentree"), false);
  });

  it("un brouillon reste invisible et les consultations sont comptées", async () => {
    const p = await bySku("LB-H-005");
    await patch(`/api/admin/products/${p.id}`, { status: "draft" });
    assert.equal((await get(`/api/products/${p.slug}`)).status, 404);
    await patch(`/api/admin/products/${p.id}`, { status: "available" });
    for (const ref of ["homme", "homme", "inconnue"]) await post("/api/views", { kind: "category", ref });
    const v = (await get("/api/admin/views", admin)).body;
    assert.deepEqual(v.categories, [{ ref: "homme", views: 2, name: "Homme" }]);
  });
});

describe("migration d'une base déjà en ligne", () => {
  it("reprend les anciennes catégories et le travail de l'équipe sans rien perdre", async () => {
    const old = createDb({ memory: true });
    await old.exec(`
      CREATE TABLE settings (key TEXT PRIMARY KEY, value JSONB NOT NULL DEFAULT '{}');
      CREATE TABLE categories (id SERIAL PRIMARY KEY, slug TEXT NOT NULL UNIQUE, parent_id INT REFERENCES categories(id) ON DELETE SET NULL,
        universe TEXT NOT NULL DEFAULT 'luxbal', name JSONB NOT NULL DEFAULT '{}', position INT NOT NULL DEFAULT 0);
      INSERT INTO settings VALUES ('bank', '{"holder":"Mon compte"}');
      INSERT INTO categories (slug, name) VALUES ('homme','{"fr":"Homme"}'), ('chaussures-accessoires','{"fr":"Ch"}'), ('vintage','{"fr":"Vintage"}'), ('promotions','{"fr":"Mes promos"}');
      INSERT INTO categories (slug, name, parent_id) VALUES ('sacs','{"fr":"Sacs"}',2), ('chemises','{"fr":"Chemises"}',1);`);
    await migrate(old);
    await old.query(`INSERT INTO products (sku, slug, category_id, price, color) VALUES ('LB-H-001','a',3,100,'Kaki'), ('MINE','b',5,100,'Noir')`);
    await seed(old);
    await migrate(old);
    await seed(old);
    const cats = (await old.query(`SELECT id, path FROM categories WHERE id <= 6 ORDER BY id`)).rows.map((r) => r.path);
    assert.deepEqual(cats, ["homme", "chaussures-accessoires", "vintage", "promotions", "accessoires/sacs", "homme/chemises"]);
    assert.equal((await old.query(`SELECT value->>'holder' AS h FROM settings WHERE key = 'bank'`)).rows[0].h, "Mon compte");
    const p = (await old.query(`SELECT sku, category_id, colors, status FROM products ORDER BY id`)).rows;
    assert.equal(p[0].category_id, 3, "un classement fait à la main est conservé");
    assert.deepEqual(p[1].colors, ["Noir"]);
    assert.ok(p.slice(2).every((x) => x.status === "draft"), "les exemples ajoutés restent en brouillon");
    assert.equal((await old.query(`SELECT 1 FROM attributes WHERE value = 'Kaki'`)).rows.length, 1);
    await old.close();
  });
});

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

const db = createDb({ memory: true });
let app: Express;
let adminToken = "";

const customer = { name: "Client Test", phone: "+212600000000", address: "1 rue Test", city: "Casablanca", country: "MA" };

before(async () => {
  await migrate(db);
  await seed(db);
  await migrate(db); // idempotent
  await seed(db);
  app = buildApp(db, { rateLimit: false });
  const res = await request(app).post("/api/auth/login").send({ email: "admin@test.local", password: "admin-password-123" });
  assert.equal(res.status, 200);
  adminToken = res.body.token;
});
after(() => db.close());

const firstProduct = async (q = "") => (await request(app).get(`/api/products?${q}`)).body.items[0];

describe("catalogue", () => {
  it("liste, filtre et trie les produits", async () => {
    const all = await request(app).get("/api/products?per_page=50");
    assert.equal(all.status, 200);
    assert.ok(all.body.total >= 20);
    assert.ok(all.body.facets.brand.length > 0);

    const ofeir = await request(app).get("/api/products?universe=ofeir");
    assert.ok(ofeir.body.items.every((p: any) => p.universe === "ofeir"));

    const asc = await request(app).get("/api/products?sort=price_asc&per_page=50");
    const prices = asc.body.items.map((p: any) => p.effective_price);
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));

    const promo = await request(app).get("/api/products?promo=1");
    assert.ok(promo.body.items.length > 0 && promo.body.items.every((p: any) => p.on_sale));

    const parent = await request(app).get("/api/products?category=chaussures-accessoires&per_page=50");
    assert.ok(parent.body.items.length >= 4, "la catégorie parente inclut ses sous-catégories");
  });

  it("recherche plein texte et langues", async () => {
    const r = await request(app).get("/api/products?q=burberry&lang=en");
    assert.equal(r.body.items.length, 1);
    assert.match(r.body.items[0].name, /trench/i);
    const ar = await request(app).get(`/api/products/${r.body.items[0].slug}?lang=ar`);
    assert.equal(ar.status, 200);
    assert.match(ar.body.product.name, /بربري/);
    assert.ok(Array.isArray(ar.body.similar));
  });

  it("renvoie 404 pour un produit inconnu et 400 pour un filtre invalide", async () => {
    assert.equal((await request(app).get("/api/products/nope")).status, 404);
    assert.equal((await request(app).get("/api/products?sort=bad")).status, 400);
  });
});

describe("commande & réservation", () => {
  it("réserve une pièce unique et empêche la double vente", async () => {
    const p = await firstProduct("universe=luxbal&condition=used");
    const body = { email: "client@test.local", customer, items: [{ product_id: p.id, qty: 1 }], accept_terms: true };
    const first = await request(app).post("/api/checkout").send(body);
    assert.equal(first.status, 201, JSON.stringify(first.body));
    assert.match(first.body.order.number, /^LB-\d{8}-[0-9A-F]{6}$/);
    assert.equal(first.body.order.payment_status, "pending");
    assert.match(first.body.whatsapp_url, /^https:\/\/wa\.me\//);

    const second = await request(app).post("/api/checkout").send(body);
    assert.equal(second.status, 409);

    const after = await request(app).get(`/api/products/${p.slug}`);
    assert.equal(after.body.product.status, "reserved");
  });

  it("deux commandes simultanées sur la même pièce : une seule réussit", async () => {
    const p = await firstProduct("universe=luxbal&condition=used&sort=price_desc");
    const body = { email: "a@test.local", customer, items: [{ product_id: p.id, qty: 1 }], accept_terms: true };
    const results = await Promise.all([request(app).post("/api/checkout").send(body), request(app).post("/api/checkout").send(body)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  });

  it("calcule la livraison et signale les frais à confirmer", async () => {
    const p = await firstProduct("universe=ofeir");
    const ma = await request(app).post("/api/shipping/quote").send({ country: "MA", items: [{ product_id: p.id, qty: 1 }] });
    assert.equal(ma.body.to_confirm, false);
    assert.ok(ma.body.cost > 0);
    const sn = await request(app).post("/api/shipping/quote").send({ country: "SN", items: [{ product_id: p.id, qty: 1 }] });
    assert.equal(sn.body.to_confirm, true);
    const xx = await request(app).post("/api/shipping/quote").send({ country: "JP", items: [{ product_id: p.id, qty: 1 }] });
    assert.equal(xx.body.zone, "Reste du monde");
  });

  it("suivi invité, déclaration de virement, validation admin → vendu", async () => {
    const p = await firstProduct("universe=luxbal&condition=used&sort=price_asc");
    const c = await request(app).post("/api/checkout").send({ email: "suivi@test.local", customer, items: [{ product_id: p.id, qty: 1 }], accept_terms: true });
    const number = c.body.order.number;

    assert.equal((await request(app).get(`/api/orders/track?number=${number}&email=autre@test.local`)).status, 404);
    const track = await request(app).get(`/api/orders/track?number=${number}&email=SUIVI@test.local`);
    assert.equal(track.status, 200);
    assert.equal(track.body.order.internal_notes, undefined);

    const sent = await request(app).post(`/api/orders/${number}/payment-sent`).send({ email: "suivi@test.local", reference: "VIR-1" });
    assert.equal(sent.body.order.payment_status, "to_verify");

    const patch = await request(app)
      .patch(`/api/admin/orders/${c.body.order.id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ payment_status: "paid", status: "confirmed", internal_notes: "OK" });
    assert.equal(patch.status, 200);
    assert.equal(patch.body.history.length >= 3, true);
    const prod = await request(app).get(`/api/products/${p.slug}`);
    assert.equal(prod.body.product.status, "sold");
  });

  it("l'annulation remet la pièce en vente", async () => {
    const p = await firstProduct("universe=luxbal&condition=used");
    const c = await request(app).post("/api/checkout").send({ email: "x@test.local", customer, items: [{ product_id: p.id, qty: 1 }], accept_terms: true });
    await request(app).patch(`/api/admin/orders/${c.body.order.id}`).set("Authorization", `Bearer ${adminToken}`).send({ status: "cancelled" });
    const prod = await request(app).get(`/api/products/${p.slug}`);
    assert.equal(prod.body.product.status, "available");
  });

  it("les réservations expirées sont libérées", async () => {
    const p = await firstProduct("universe=luxbal&condition=used");
    const c = await request(app).post("/api/checkout").send({ email: "exp@test.local", customer, items: [{ product_id: p.id, qty: 1 }], accept_terms: true });
    await db.query(`UPDATE orders SET reserved_until = now() - interval '1 minute' WHERE id = $1`, [c.body.order.id]);
    await db.query(`UPDATE products SET reserved_until = now() - interval '1 minute' WHERE id = $1`, [p.id]);
    const prod = await request(app).get(`/api/products?q=${encodeURIComponent(p.sku)}`);
    assert.equal(prod.body.items[0].status, "available");
    const o = await request(app).get(`/api/admin/orders/${c.body.order.id}`).set("Authorization", `Bearer ${adminToken}`);
    assert.equal(o.body.status, "cancelled");
  });

  it("refuse une commande sans acceptation des CGV", async () => {
    const p = await firstProduct();
    const r = await request(app).post("/api/checkout").send({ email: "x@test.local", customer, items: [{ product_id: p.id, qty: 1 }] });
    assert.equal(r.status, 400);
  });
});

describe("devis, contenus, devises", () => {
  it("enregistre une demande de devis gros et renvoie un lien WhatsApp", async () => {
    const r = await request(app).post("/api/quotes").send({ kind: "wholesale", name: "Import SARL", phone: "+221700000000", country: "Sénégal", quantity: "500 kg" });
    assert.equal(r.status, 201);
    assert.match(r.body.quote.number, /^DV-/);
    assert.match(decodeURIComponent(r.body.whatsapp_url), /500 kg/);
    const spam = await request(app).post("/api/quotes").send({ name: "Bot", phone: "0000000", website: "http://spam" });
    assert.equal(spam.status, 400);
    const list = await request(app).get("/api/admin/quotes").set("Authorization", `Bearer ${adminToken}`);
    const patched = await request(app).patch(`/api/admin/quotes/${list.body[0].id}`).set("Authorization", `Bearer ${adminToken}`).send({ status: "sent" });
    assert.equal(patched.body.status, "sent");
  });

  it("sert pages, FAQ, articles, devises et paramètres", async () => {
    assert.equal((await request(app).get("/api/pages/livraison?lang=en")).body.title, "Shipping");
    assert.ok((await request(app).get("/api/faqs?lang=ar")).body[0].q);
    const posts = await request(app).get("/api/posts");
    assert.ok(posts.body.length >= 3);
    assert.equal((await request(app).get(`/api/posts/${posts.body[0].slug}`)).status, 200);
    const cur = await request(app).get("/api/currencies?country=FR");
    assert.equal(cur.body.suggested, "EUR");
    const s = await request(app).get("/api/settings");
    assert.equal(s.body.wholesale_min_kg, 20);
    assert.equal(s.body.contact.phones.length, 2);
  });
});

describe("comptes & rôles", () => {
  it("inscription, connexion, profil et historique", async () => {
    const reg = await request(app).post("/api/auth/register").send({ email: "client@test.local", password: "motdepasse1", name: "Client" });
    assert.equal(reg.status, 201);
    const dup = await request(app).post("/api/auth/register").send({ email: "client@test.local", password: "motdepasse1", name: "Client" });
    assert.equal(dup.status, 409);
    const t = reg.body.token;
    const orders = await request(app).get("/api/me/orders").set("Authorization", `Bearer ${t}`);
    assert.deepEqual(orders.body, [], "l'e-mail seul ne donne pas accès aux commandes passées sans compte");
    const upd = await request(app).patch("/api/me").set("Authorization", `Bearer ${t}`).send({ phone: "0611111111" });
    assert.equal(upd.body.user.phone, "0611111111");
    assert.equal((await request(app).post("/api/auth/login").send({ email: "client@test.local", password: "faux" })).status, 401);
    assert.equal((await request(app).get("/api/admin/stats").set("Authorization", `Bearer ${t}`)).status, 403);
    assert.equal((await request(app).get("/api/admin/stats")).status, 401);
  });

  it("réinitialisation du mot de passe", async () => {
    await request(app).post("/api/auth/forgot").send({ email: "client@test.local" });
    const { rows } = await db.query(`SELECT reset_token FROM users WHERE email = 'client@test.local'`);
    const r = await request(app).post("/api/auth/reset").send({ token: rows[0].reset_token, password: "nouveau-mdp-1" });
    assert.equal(r.status, 200);
    assert.equal((await request(app).post("/api/auth/login").send({ email: "client@test.local", password: "nouveau-mdp-1" })).status, 200);
  });

  it("un gestionnaire catalogue gère les produits mais pas les commandes", async () => {
    const staff = await request(app)
      .post("/api/admin/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ email: "cat@test.local", name: "Catalogue", password: "catalogue-123", role: "catalog" });
    assert.equal(staff.status, 201);
    const t = (await request(app).post("/api/auth/login").send({ email: "cat@test.local", password: "catalogue-123" })).body.token;
    const created = await request(app)
      .post("/api/admin/products")
      .set("Authorization", `Bearer ${t}`)
      .send({ sku: "TEST-1", price: 500, promo_price: 400, i18n: { fr: { name: "Veste test" } }, sizes: ["M"] });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.slug, "veste-test-test-1");
    const upd = await request(app).patch(`/api/admin/products/${created.body.id}`).set("Authorization", `Bearer ${t}`).send({ price: 450 });
    assert.equal(upd.body.price, 450);
    assert.equal(upd.body.promo_price, 400);
    assert.equal((await request(app).get("/api/admin/orders").set("Authorization", `Bearer ${t}`)).status, 403);
    assert.equal((await request(app).delete(`/api/admin/products/${created.body.id}`).set("Authorization", `Bearer ${t}`)).status, 204);
    assert.equal((await request(app).get(`/api/products/${created.body.slug}`)).status, 404);
  });

  it("téléverse une image et la sert", async () => {
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==", "base64");
    const up = await request(app).post("/api/admin/media").set("Authorization", `Bearer ${adminToken}`).attach("file", png, { filename: "a.png", contentType: "image/png" });
    assert.equal(up.status, 201);
    const get = await request(app).get(up.body.url);
    assert.equal(get.status, 200);
    assert.equal(get.headers["content-type"], "image/png");
  });

  it("statistiques, CRUD contenus et TAJER non configuré", async () => {
    const auth = { Authorization: `Bearer ${adminToken}` };
    const stats = await request(app).get("/api/admin/stats").set(auth);
    assert.equal(stats.status, 200);
    assert.ok(stats.body.recent_orders.length > 0);
    const faq = await request(app).post("/api/admin/faqs").set(auth).send({ i18n: { fr: { q: "Q ?", a: "R." } } });
    assert.equal(faq.status, 201);
    const cur = await request(app).patch("/api/admin/currencies/eur").set(auth).send({ rate: 0.095 });
    assert.equal(cur.status, 404, "la clé primaire est sensible à la casse");
    const cur2 = await request(app).patch("/api/admin/currencies/EUR").set(auth).send({ rate: 0.095 });
    assert.equal(cur2.body.rate, 0.095);
    const sync = await request(app).post("/api/admin/tajer/sync").set(auth);
    assert.equal(sync.body.status, "skipped");
    const put = await request(app).put("/api/admin/settings/bank").set(auth).send({ holder: "LUX BAL SARL", rib: "123" });
    assert.equal(put.status, 200);
    assert.equal((await request(app).get("/api/settings")).body.bank.holder, "LUX BAL SARL");
  });
});

/** Commandes passées sans compte : connaître l'e-mail d'une personne ne doit donner accès à rien. */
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
const PASSWORD = "motdepasse1";
const customer = { name: "Victime", phone: "+212600000000", address: "1 rue Privée", city: "Casablanca", country: "MA" };
type Auth = Record<string, string>;

const get = (url: string, h: Auth = {}) => request(app).get(url).set(h);
const post = (url: string, body: object, h: Auth = {}) => request(app).post(url).set(h).send(body);
const bearer = (r: { body: { token: string } }): Auth => ({ Authorization: `Bearer ${r.body.token}` });
const login = async (email: string, password = PASSWORD) => bearer(await post("/api/auth/login", { email, password }));
const numbers = async (h: Auth) => ((await get("/api/me/orders", h)).body as { number: string }[]).map((o) => o.number);

async function register(email: string) {
  const r = await post("/api/auth/register", { email, password: PASSWORD, name: "Client" });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return bearer(r);
}
async function order(email: string, h: Auth = {}): Promise<string> {
  const p = (await get("/api/products?universe=luxbal&condition=used&per_page=1")).body.items[0];
  const r = await post("/api/checkout", { email, customer, items: [{ product_id: p.id, qty: 1 }], accept_terms: true }, h);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.order.number;
}

before(async () => {
  await migrate(db);
  await seed(db);
  app = buildApp(db, { rateLimit: false });
});
after(() => db.close());

describe("commandes passées sans compte", () => {
  it("s'inscrire avec l'e-mail d'une autre personne ne montre pas ses commandes", async () => {
    await order("victime@test.local");
    const intruder = await register("victime@test.local");
    assert.deepEqual(await numbers(intruder), []);
    await order("victime@test.local");
    assert.deepEqual(await numbers(intruder), [], "ni celles passées après l'inscription");
    assert.deepEqual(await numbers(await login("victime@test.local")), [], "ni après une nouvelle connexion");
  });

  it("le client ajoute sa commande avec son numéro, une seule fois et sans notes internes", async () => {
    const number = await order("Cliente@Test.local");
    const h = await register("cliente@test.local");
    assert.equal((await post("/api/me/orders/link", { number: "LB-20260101-ABCDEF" }, h)).status, 404);
    const r = await post("/api/me/orders/link", { number: ` ${number.toLowerCase()} ` }, h);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.order.number, number);
    assert.ok(!("internal_notes" in r.body.order));
    assert.equal((await post("/api/me/orders/link", { number }, h)).status, 200, "la rajouter ne gêne pas");
    assert.deepEqual(await numbers(h), [number]);
  });

  it("le numéro seul ne suffit pas : l'e-mail de la commande doit être celui du compte", async () => {
    const number = await order("quelquun@test.local");
    const other = await register("curieux@test.local");
    const r = await post("/api/me/orders/link", { number }, other);
    const unknown = await post("/api/me/orders/link", { number: "LB-20260101-ABCDEF" }, other);
    assert.equal(r.status, 404);
    assert.deepEqual(r.body, unknown.body, "la réponse ne révèle pas que la commande existe");
    assert.equal((await post("/api/me/orders/link", { number })).status, 401);
    assert.deepEqual(await numbers(other), []);
  });

  it("une commande passée en étant connecté apparaît directement, même avec un autre e-mail", async () => {
    const h = await register("connecte@test.local");
    const number = await order("cadeau@test.local", h);
    assert.deepEqual(await numbers(h), [number]);
    const recipient = await register("cadeau@test.local");
    assert.equal((await post("/api/me/orders/link", { number }, recipient)).status, 404, "déjà liée à un autre compte");
  });

  it("le suivi par numéro et e-mail fonctionne toujours sans compte", async () => {
    const number = await order("suivi@test.local");
    assert.equal((await get(`/api/orders/track?number=${number}&email=suivi@test.local`)).status, 200);
    assert.equal((await get(`/api/orders/track?number=${number}&email=autre@test.local`)).status, 404);
  });

  it("sans envoi d'e-mails, le compte n'est pas vérifiable mais le suivi et l'ajout par numéro fonctionnent", async () => {
    const email = "sansmail@test.local";
    const number = await order(email);
    const h = await register(email);
    const { user } = (await get("/api/me", h)).body;
    assert.deepEqual([user.email_verified, user.can_verify_email], [false, false]);
    assert.equal((await post("/api/me/verify-email", { lang: "fr" }, h)).status, 503);
    assert.deepEqual(await numbers(h), []);
    assert.equal((await get(`/api/orders/track?number=${number}&email=${email}`)).status, 200);
    assert.equal((await post("/api/me/orders/link", { number }, h)).status, 200);
    assert.deepEqual(await numbers(h), [number]);
  });

  it("limite les essais de numéros sur toutes les routes qui en acceptent un", async () => {
    const limited = buildApp(db);
    const h = await register("essais@test.local");
    const tries = [
      () => request(limited).get("/api/orders/track?number=LB-20260101-ABCDEF&email=a@test.local"),
      () => request(limited).post("/api/orders/LB-20260101-ABCDEF/payment-sent").send({ email: "a@test.local" }),
      () => request(limited).post("/api/me/orders/link").set(h).send({ number: "LB-20260101-ABCDEF" }),
    ];
    for (let i = 0; i < 30; i++) assert.equal((await tries[i % 3]()).status, 404);
    for (const t of tries) assert.equal((await t()).status, 429);
  });
});

describe("sessions", () => {
  it("réinitialiser le mot de passe ferme les sessions ouvertes par quelqu'un d'autre", async () => {
    const email = "reprise@test.local";
    const intruder = await register(email);
    assert.equal((await get("/api/me", intruder)).status, 200);
    await post("/api/auth/forgot", { email });
    const { rows } = await db.query(`SELECT reset_token FROM users WHERE email = $1`, [email]);
    assert.equal((await post("/api/auth/reset", { token: rows[0].reset_token, password: "nouveau-mdp-1" })).status, 200);
    const owner = await login(email, "nouveau-mdp-1");
    const number = await order(email, owner);
    assert.deepEqual(await numbers(owner), [number]);
    assert.equal((await get("/api/me", intruder)).status, 401);
    assert.equal((await get("/api/me/orders", intruder)).status, 401);
  });

  it("un rôle retiré ou un compte supprimé perd l'accès aussitôt", async () => {
    const admin = await login("admin@test.local", "admin-password-123");
    const staff = await post("/api/admin/users", { email: "ex@test.local", name: "Ex employé", password: "employe-1234", role: "orders" }, admin);
    const h = await login("ex@test.local", "employe-1234");
    assert.equal((await get("/api/admin/orders", h)).status, 200);
    await request(app).patch(`/api/admin/users/${staff.body.id}`).set(admin).send({ role: "customer" });
    assert.equal((await get("/api/admin/orders", h)).status, 403);
    await db.query(`DELETE FROM users WHERE id = $1`, [staff.body.id]);
    assert.equal((await get("/api/me", h)).status, 401);
  });

  it("une inscription faite avec l'e-mail de l'administrateur avant lui n'ouvre pas l'administration", async () => {
    const fresh = createDb({ memory: true });
    await migrate(fresh);
    const early = buildApp(fresh, { rateLimit: false });
    const r = await request(early).post("/api/auth/register").send({ email: "admin@test.local", password: PASSWORD, name: "Intrus" });
    await seed(fresh);
    assert.equal((await request(early).get("/api/admin/stats").set(bearer(r))).status, 401);
    const ok = await request(early).post("/api/auth/login").send({ email: "admin@test.local", password: "admin-password-123" });
    assert.equal((await request(early).get("/api/admin/stats").set(bearer(ok))).status, 200);
    await fresh.close();
  });
});

describe("base déjà en ligne", () => {
  it("détache une seule fois les commandes antérieures au compte", async () => {
    const old = createDb({ memory: true });
    await migrate(old);
    await old.query(`INSERT INTO users (email, password_hash, created_at) VALUES ('a@test.local','x','2026-12-20')`);
    await old.query(
      `INSERT INTO orders (number, user_id, email, customer, items, subtotal, total, created_at)
       VALUES ('AVANT',1,'a@test.local','{}','[]',1,1,'2026-12-19'), ('APRES',1,'a@test.local','{}','[]',1,1,'2026-12-21')`,
    );
    const linked = async () => (await old.query(`SELECT number FROM orders WHERE user_id = 1 ORDER BY number`)).rows.map((r) => r.number);
    await seed(old);
    assert.deepEqual(await linked(), ["APRES"]);
    await old.query(`UPDATE orders SET user_id = 1 WHERE number = 'AVANT'`); // le client l'ajoute avec son numéro
    await seed(old);
    assert.deepEqual(await linked(), ["APRES", "AVANT"], "le redémarrage suivant n'y touche plus");
    await old.close();
  });
});

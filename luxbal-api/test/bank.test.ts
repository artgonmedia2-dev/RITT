/** Coordonnées bancaires : rien d'incomplet ne doit être montré au client. */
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
let admin: Record<string, string>;
const START = { holder: "LUX BAL", bank: "À compléter", rib: "À compléter", iban: "", swift: "", note: "Indiquez le numéro." };

async function shown() {
  const p = (await request(app).get("/api/products?universe=luxbal&condition=used&per_page=1")).body.items[0];
  const customer = { name: "Client", phone: "+212600000000", address: "1 rue Test", city: "Casablanca", country: "MA" };
  const o = await request(app).post("/api/checkout").send({ email: "a@test.local", customer, items: [{ product_id: p.id, qty: 1 }], accept_terms: true });
  assert.equal(o.status, 201, JSON.stringify(o.body));
  const track = await request(app).get(`/api/orders/track?number=${o.body.order.number}&email=a@test.local`);
  const settings = await request(app).get("/api/settings");
  assert.deepEqual(track.body.bank, o.body.bank, "même réponse au suivi");
  assert.deepEqual(settings.body.bank, o.body.bank, "même réponse dans les paramètres publics");
  return o.body.bank;
}
const save = async (bank: object) => assert.equal((await request(app).put("/api/admin/settings/bank").set(admin).send(bank)).status, 200);

before(async () => {
  await migrate(db);
  await seed(db);
  app = buildApp(db, { rateLimit: false });
  const r = await request(app).post("/api/auth/login").send({ email: "admin@test.local", password: "admin-password-123" });
  admin = { Authorization: `Bearer ${r.body.token}` };
});
after(() => db.close());

describe("coordonnées bancaires", () => {
  it("n'affiche rien tant que le RIB et l'IBAN sont vides, mais l'administration garde la saisie", async () => {
    assert.deepEqual(await shown(), {});
    assert.equal((await request(app).get("/api/admin/settings").set(admin)).body.bank.rib, "À compléter");
    await save({ ...START, rib: "à compléter plus tard", bank: "Banque Test" });
    assert.deepEqual(await shown(), {}, "le nom de la banque seul ne permet pas de payer");
  });

  it("les affiche dès que le RIB ou l'IBAN est rempli, sans les champs restés à compléter", async () => {
    await save({ ...START, rib: "007 780 0001234567890123 45" });
    assert.deepEqual(await shown(), { holder: "LUX BAL", rib: "007 780 0001234567890123 45", note: "Indiquez le numéro." });
    await save({ ...START, bank: "Banque Test", iban: "MA64 0077 8000" });
    assert.deepEqual(await shown(), { holder: "LUX BAL", bank: "Banque Test", iban: "MA64 0077 8000", note: "Indiquez le numéro." });
  });
});

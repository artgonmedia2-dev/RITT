/** Corrections de données appliquées une seule fois sur une base déjà en service. */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.QUIET_MAIL = "1";
const { createDb, migrate } = await import("../src/db/index.ts");
const { seed } = await import("../src/db/seed.ts");
const { buildApp } = await import("../src/app.ts");

const db = createDb({ memory: true });
const status = async () => Object.fromEntries((await db.query(`SELECT sku, status FROM products`)).rows.map((r) => [r.sku, r.status]));
const hours = async () => (await db.query(`SELECT value->'hours' AS h, value->>'email' AS email FROM settings WHERE key = 'contact'`)).rows[0];
const setHours = (h: object) => db.query(`UPDATE settings SET value = jsonb_set(value, '{hours}', $1::jsonb) WHERE key = 'contact'`, [JSON.stringify(h)]);
/** Remet la base dans l'état d'avant cette version. */
const forget = () => db.query(`DELETE FROM schema_state WHERE key IN ('demo_products_hidden','hours_translated')`);
const TEAM = "Lun – Dim · 09h – 18h / Ven OFF";

before(async () => {
  await migrate(db);
  await seed(db);
});
after(() => db.close());

describe("mise à jour unique d'une base en service", () => {
  it("une installation neuve garde ses exemples publiés", async () => {
    assert.equal(Object.values(await status()).filter((s) => s === "available").length > 20, true);
  });

  it("masque les exemples restés avec leur dessin, et rien d'autre", async () => {
    await forget();
    await db.query(`UPDATE products SET images = '{/media/12,/demo/veste.svg}' WHERE sku = 'LB-H-002'`);
    await db.query(`UPDATE products SET status = 'reserved' WHERE sku = 'LB-H-003'`);
    await db.query(`UPDATE products SET status = 'sold' WHERE sku = 'LB-F-001'`);
    await db.query(`UPDATE products SET status = 'archived' WHERE sku = 'LB-F-002'`);
    await db.query(`INSERT INTO products (sku, slug, price, images) VALUES ('VRAI-1','vrai-1',100,'{/media/9}'), ('VRAI-2','vrai-2',100,'{}')`);
    await seed(db);
    const s = await status();
    const retail = Object.entries(s).filter(([k]) => /^(LB|OF)-[HFAEJV]-/.test(k));
    assert.equal(retail.length, 21);
    assert.deepEqual(retail.filter(([, v]) => v !== "draft").sort(), [["LB-F-002", "archived"], ["LB-H-002", "available"]]);
    assert.deepEqual([s["VRAI-1"], s["VRAI-2"]], ["available", "available"]);
  });

  it("un exemple masqué ne s'achète plus, même resté dans un panier", async () => {
    const app = buildApp(db);
    const customer = { name: "Client", phone: "+212600000000", address: "1 rue Test", city: "Casablanca", country: "MA" };
    const buy = async (sku: string) => {
      const { id } = (await db.query(`SELECT id FROM products WHERE sku = $1`, [sku])).rows[0];
      return (await request(app).post("/api/checkout").send({ email: "a@test.local", customer, items: [{ product_id: id, qty: 1 }], accept_terms: true })).status;
    };
    assert.equal(await buy("LB-A-002"), 409);
    assert.equal(await buy("VRAI-1"), 201);
    const list = (await request(app).get("/api/products?per_page=60")).body.items.map((p: { sku: string }) => p.sku);
    assert.equal(list.includes("LB-A-002"), false);
  });

  it("n'y revient pas : un exemple republié par l'équipe reste en ligne", async () => {
    await db.query(`UPDATE products SET status = 'available' WHERE sku = 'OF-J-001'`);
    await seed(db);
    assert.equal((await status())["OF-J-001"], "available");
  });

  it("reporte les horaires de l'équipe en anglais et en arabe sans toucher au reste", async () => {
    const start = (await hours()).h;
    await forget();
    await setHours({ ...start, fr: TEAM });
    await seed(db);
    const { h, email } = await hours();
    assert.equal(h.fr, TEAM);
    assert.equal(h.en, "Mon – Sun · 9am – 6pm / Closed Friday");
    assert.match(h.ar, /09:00 – 18:00.*الجمعة/);
    assert.equal(email, "contact@luxbal.com");

    for (const kept of [{ ...start }, { ...start, fr: TEAM, en: "By appointment" }]) {
      await forget();
      await setHours(kept);
      await seed(db);
      assert.deepEqual((await hours()).h, kept, "un texte déjà changé, ou un autre horaire français, est conservé");
    }
  });
});

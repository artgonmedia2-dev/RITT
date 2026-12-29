/** Vérification de l'e-mail : elle seule fait apparaître les commandes passées sans compte. */
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createServer, type AddressInfo } from "node:net";
import request from "supertest";
import type { Express } from "express";

/** Serveur SMTP minimal : garde les messages reçus et refuse les adresses « refuse@… ». */
const inbox: { to: string; text: string }[] = [];
const smtp = createServer((socket) => {
  let buffer = "";
  let to = "";
  let inData = false;
  socket.setEncoding("utf8");
  socket.write("220 test\r\n");
  socket.on("error", () => undefined);
  socket.on("data", (chunk) => {
    buffer += chunk;
    for (;;) {
      const eol = inData ? "\r\n.\r\n" : "\r\n";
      const end = buffer.indexOf(eol);
      if (end < 0) return;
      const part = buffer.slice(0, end);
      buffer = buffer.slice(end + eol.length);
      if (inData) {
        inbox.push({ to, text: decode(part) });
        inData = false;
        socket.write("250 ok\r\n");
      } else if (/^RCPT/i.test(part)) {
        to = part.match(/<(.+)>/)![1];
        socket.write(to.startsWith("refuse@") ? "550 non\r\n" : "250 ok\r\n");
      } else if (/^DATA/i.test(part)) {
        inData = true;
        socket.write("354 go\r\n");
      } else if (/^QUIT/i.test(part)) socket.end("221 bye\r\n");
      else socket.write("250 ok\r\n");
    }
  });
});
/** Corps d'un message texte : base64 (arabe) ou quoted-printable. */
function decode(raw: string) {
  const [head, ...body] = raw.split("\r\n\r\n");
  const text = body.join("\r\n\r\n");
  if (/transfer-encoding: base64/i.test(head)) return Buffer.from(text, "base64").toString("utf8");
  const bytes = text.replace(/=\r\n/g, "").replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
  return Buffer.from(bytes, "latin1").toString("utf8");
}
await new Promise<void>((ok) => smtp.listen(0, "127.0.0.1", ok));

process.env.SMTP_URL = `smtp://127.0.0.1:${(smtp.address() as AddressInfo).port}`;
process.env.SITE_URL = "https://site.test";
process.env.ADMIN_EMAIL = "admin@test.local";
process.env.ADMIN_PASSWORD = "admin-password-123";

const { createDb, migrate } = await import("../src/db/index.ts");
const { SCHEMA } = await import("../src/db/schema.ts");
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
const numbers = async (h: Auth) => ((await get("/api/me/orders", h)).body as { number: string }[]).map((o) => o.number).sort();
const confirm = (token: string, h: Auth = {}) => post("/api/me/verify-email/confirm", { token }, h);
const mailsTo = (email: string) => inbox.filter((m) => m.to === email);

async function register(email: string) {
  const r = await post("/api/auth/register", { email, password: PASSWORD, name: "Client" });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.user.email_verified, false);
  assert.equal(r.body.user.can_verify_email, true);
  return bearer(r);
}
async function order(email: string, h: Auth = {}): Promise<string> {
  const p = (await get("/api/products?universe=luxbal&condition=used&per_page=1")).body.items[0];
  const r = await post("/api/checkout", { email, customer, items: [{ product_id: p.id, qty: 1 }], accept_terms: true }, h);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.order.number;
}
/** Demande un lien et renvoie le jeton contenu dans l'e-mail reçu. */
async function askLink(email: string, h: Auth, lang = "fr") {
  const r = await post("/api/me/verify-email", { lang }, h);
  assert.deepEqual([r.status, r.body], [200, { ok: true }], "la réponse ne contient pas le jeton");
  const link = mailsTo(email).at(-1)!.text.match(new RegExp(`https://site\\.test/${lang}/compte\\?verifier=([0-9a-f]{48})\\b`));
  assert.ok(link, "lien absent de l'e-mail");
  return link[1];
}

before(async () => {
  await migrate(db);
  await seed(db);
  app = buildApp(db, { rateLimit: false });
});
after(async () => {
  await db.close();
  smtp.close();
});

describe("commandes d'invité et e-mail vérifié", () => {
  it("montre les commandes d'invité après vérification, jamais avant", async () => {
    const email = "cliente@test.local";
    const earlier = await order("Cliente@Test.local");
    const h = await register(email);
    const connected = await order(email, h);
    const later = await order(email);
    assert.deepEqual(await numbers(h), [connected], "seule la commande passée en étant connecté");

    const token = await askLink(email, h);
    assert.deepEqual(await numbers(h), [connected], "demander le lien ne suffit pas");
    const r = await confirm(token, h);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual([r.body.user.email_verified, r.body.user.can_verify_email], [true, false]);
    assert.deepEqual(await numbers(h), [earlier, connected, later].sort());

    const next = await order(email);
    assert.deepEqual(await numbers(h), [earlier, connected, later, next].sort(), "y compris les suivantes");
    const list = (await get("/api/me/orders", h)).body;
    assert.ok(list.every((o: object) => !("internal_notes" in o)));
    assert.equal(typeof list[0].total, "number");
    assert.deepEqual(await numbers(await login(email)), [earlier, connected, later, next].sort());

    const admin = await login("admin@test.local", "admin-password-123");
    const seen = await get(`/api/admin/customers?q=${email}`, admin);
    assert.equal(seen.body.items[0].orders_count, 4, "l'équipe voit le même nombre que le client");
  });

  it("n'affiche ni les commandes d'un autre e-mail ni celles liées à un autre compte", async () => {
    const giver = await register("offrant@test.local");
    const gift = await order("destinataire@test.local", giver);
    await order("inconnu@test.local");
    const h = await register("destinataire@test.local");
    assert.equal((await confirm(await askLink("destinataire@test.local", h), h)).status, 200);
    assert.deepEqual(await numbers(h), []);
    assert.deepEqual(await numbers(giver), [gift]);
  });

  it("le propriétaire de l'adresse qui ouvre le lien ne donne pas accès à l'intrus", async () => {
    const email = "victime@test.local";
    const number = await order(email);
    const intruder = await register(email);
    const token = await askLink(email, intruder);
    assert.equal((await confirm(token)).status, 401, "sans connexion au compte");
    const own = await register("victime.autre@test.local");
    assert.equal((await confirm(token, own)).status, 400, "connecté à un autre compte");
    assert.deepEqual(await numbers(intruder), []);

    // La victime reprend le compte : le lien de réinitialisation prouve l'adresse et ferme la session de l'intrus
    await post("/api/auth/forgot", { email });
    const reset = mailsTo(email).at(-1)!.text.match(/reinitialiser\?token=([0-9a-f]+)/)![1];
    assert.equal((await post("/api/auth/reset", { token: reset, password: "nouveau-mdp-1" })).status, 200);
    const owner = await login(email, "nouveau-mdp-1");
    assert.equal((await get("/api/me", owner)).body.user.email_verified, true);
    assert.deepEqual(await numbers(owner), [number]);
    assert.equal((await get("/api/me/orders", intruder)).status, 401);
  });
});

describe("lien de vérification", () => {
  it("est à usage unique et remplacé par le suivant", async () => {
    const email = "unique@test.local";
    const h = await register(email);
    const first = await askLink(email, h);
    const second = await askLink(email, h);
    assert.equal((await confirm(first, h)).status, 400, "ancien lien");
    assert.equal((await confirm(second, h)).status, 200);
    const { rows } = await db.query(`SELECT verify_token, verify_expires FROM users WHERE email = $1`, [email]);
    assert.deepEqual(rows[0], { verify_token: null, verify_expires: null });
    assert.equal((await confirm(second, h)).status, 200, "rouvrir le lien n'affiche pas d'erreur");
    assert.equal((await post("/api/me/verify-email", { lang: "fr" }, h)).status, 409, "plus rien à vérifier");
    await db.query(`UPDATE users SET email_verified_at = NULL WHERE email = $1`, [email]);
    assert.equal((await confirm(second, h)).status, 400, "le jeton utilisé ne vérifie plus rien");
  });

  it("expire après 24 heures", async () => {
    const email = "expire@test.local";
    await order(email);
    const h = await register(email);
    const token = await askLink(email, h);
    const left = await db.query(`SELECT extract(epoch FROM verify_expires - now())::float8 / 3600 AS hours FROM users WHERE email = $1`, [email]);
    assert.ok(left.rows[0].hours > 23.9 && left.rows[0].hours <= 24);
    await db.query(`UPDATE users SET verify_expires = now() - interval '1 second' WHERE email = $1`, [email]);
    assert.equal((await confirm(token, h)).status, 400);
    assert.deepEqual(await numbers(h), []);
  });

  it("part dans la langue du client, et seulement si l'on est connecté", async () => {
    const email = "langues@test.local";
    const h = await register(email);
    assert.equal(mailsTo(email).length, 0, "rien n'est envoyé sans l'avoir demandé");
    for (const [lang, word] of [["fr", "connectez-vous"], ["en", "sign in"], ["ar", "سجّل الدخول"]]) {
      await askLink(email, h, lang);
      assert.ok(mailsTo(email).at(-1)!.text.includes(word), lang);
    }
    assert.equal((await post("/api/me/verify-email", { lang: "../x" }, h)).status, 400);
    assert.equal((await post("/api/me/verify-email", { lang: "fr" })).status, 401);
  });

  it("signale un envoi refusé, sans rien vérifier", async (t) => {
    t.mock.method(console, "error", () => undefined);
    const h = await register("refuse@test.local");
    assert.equal((await post("/api/me/verify-email", { lang: "fr" }, h)).status, 503);
    assert.equal((await get("/api/me", h)).body.user.email_verified, false);
  });

  it("limite les envois et les essais", async () => {
    const limited = buildApp(db);
    const h = await register("limite@test.local");
    const tries = [
      () => request(limited).post("/api/me/verify-email").set(h).send({ lang: "xx" }),
      () => request(limited).post("/api/me/verify-email/confirm").set(h).send({ token: "0".repeat(48) }),
    ];
    for (let i = 0; i < 30; i++) assert.equal((await tries[i % 2]()).status, 400);
    for (const t of tries) assert.equal((await t()).status, 429);
  });
});

describe("base déjà en ligne", () => {
  it("les comptes existants sont non vérifiés et ne voient que leurs commandes liées", async () => {
    const old = createDb({ memory: true });
    const previous = SCHEMA.split("\n").filter((l) => !/email_verified_at|verify_/.test(l)).join("\n");
    assert.notEqual(previous, SCHEMA);
    await old.exec(previous);
    await old.query(`INSERT INTO users (email, password_hash) VALUES ('ancien@test.local','x')`);
    await assert.rejects(old.query(`SELECT email_verified_at FROM users`));
    await migrate(old);
    await seed(old);
    await old.query(
      `INSERT INTO orders (number, user_id, email, customer, items, subtotal, total)
       VALUES ('LIEE',1,'ancien@test.local','{}','[]',1,1), ('INVITE',NULL,'ancien@test.local','{}','[]',1,1)`,
    );
    const upgraded = buildApp(old, { rateLimit: false });
    const { signToken } = await import("../src/lib/auth.ts");
    const h = { Authorization: `Bearer ${signToken({ id: 1, email: "ancien@test.local", role: "customer", name: "", token_version: 0 })}` };
    const me = await request(upgraded).get("/api/me").set(h);
    assert.equal(me.body.user.email_verified, false);
    const list = async () => (await request(upgraded).get("/api/me/orders").set(h)).body.map((o: { number: string }) => o.number).sort();
    assert.deepEqual(await list(), ["LIEE"]);
    await old.query(`UPDATE users SET email_verified_at = now() WHERE id = 1`);
    assert.deepEqual(await list(), ["INVITE", "LIEE"]);
    await old.close();
  });
});

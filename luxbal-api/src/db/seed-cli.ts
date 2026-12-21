import { init } from "../app.ts";
const { db } = await init();
console.info("Base initialisée.");
await db.close();

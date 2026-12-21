import { init } from "./app.ts";
import { config } from "./lib/config.ts";
import { releaseExpired } from "./services/catalog.ts";

const { app, db } = await init();
app.listen(config.port, () => {
  console.info(`LUX BAL API → http://localhost:${config.port}  (${config.databaseUrl ? "PostgreSQL" : "PGlite local"})`);
});
// Libère régulièrement les réservations expirées
setInterval(() => void releaseExpired(db).catch(console.error), 10 * 60_000).unref();

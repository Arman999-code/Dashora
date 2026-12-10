import { createAuthApp } from './auth.js';
import { registerCatalogRoutes } from './catalog.js';

const port = Number(process.env.API_PORT || 3001);
const app = createAuthApp({ routeExtensions: [(serverApp, database) => {
  registerCatalogRoutes(serverApp, database);
}] });
const server = app.listen(port, '127.0.0.1', () => {
  console.info(`Dashora account API listening on http://127.0.0.1:${port}`);
});

function shutdown() {
  server.close(() => {
    app.locals.database.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

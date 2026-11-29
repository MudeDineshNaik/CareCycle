import { loadServerConfig } from '../server/config.js';
import { createDatabase } from '../server/db.js';
import { createPushService } from '../server/pushScheduler.js';
import { createServerApp } from '../server/app.js';

let cachedApp = null;

function getVercelApp() {
  if (!cachedApp) {
    const config = loadServerConfig();
    const db = createDatabase(config.databasePath);
    const pushService = createPushService(config);
    cachedApp = createServerApp({ db, config, pushService });
  }
  return cachedApp;
}

// Vercel Serverless Function handler for /api/* routes
export default function handler(req, res) {
  const app = getVercelApp();
  return app(req, res);
}

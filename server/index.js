import { loadServerConfig } from './config.js';
import { createDatabase } from './db.js';
import { createPushService, runDuePushCheck } from './pushScheduler.js';
import { createServerApp } from './app.js';

const config = loadServerConfig();
const db = createDatabase(config.databasePath);
const pushService = createPushService(config);
const app = createServerApp({ db, config, pushService });

const server = app.listen(config.port, () => {
  console.log(`CareCycle API server running on http://localhost:${config.port}`);
  if (!pushService.isConfigured) {
    console.log(
      'Web Push is disabled (set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in .env to enable closed-browser push).'
    );
  }
});

// Check due Web Push reminders every 60 seconds
const pushInterval = setInterval(() => {
  runDuePushCheck(db, pushService).catch((err) => {
    console.error('Background push check failed:', err);
  });
}, 60_000);

process.on('SIGTERM', () => {
  clearInterval(pushInterval);
  server.close(() => db.close());
});


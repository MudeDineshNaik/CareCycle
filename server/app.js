import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import {
  hashPassword,
  verifyPassword,
  signAuthToken,
  createAuthMiddleware,
} from './auth.js';

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function createServerApp({ db, config, pushService }) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Safe CORS headers when frontend is hosted separately
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', config.corsOrigin || '*');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization'
    );
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  const requireAuth = createAuthMiddleware(db, config.authSecret);

  const insertUserStmt = db.prepare(
    'INSERT INTO users (email, name, password_hash, created_at) VALUES (?, ?, ?, ?)'
  );
  const findUserByEmailStmt = db.prepare(
    'SELECT id, email, name, password_hash, created_at FROM users WHERE email = ?'
  );
  const getUserStateStmt = db.prepare(
    `SELECT tasks_json, shampoo_schedule_json, completions_json, history_json,
            preferences_json, notification_settings_json, updated_at
     FROM user_state WHERE user_id = ?`
  );
  const upsertUserStateStmt = db.prepare(
    `INSERT INTO user_state (
       user_id, tasks_json, shampoo_schedule_json, completions_json,
       history_json, preferences_json, notification_settings_json, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       tasks_json = excluded.tasks_json,
       shampoo_schedule_json = excluded.shampoo_schedule_json,
       completions_json = excluded.completions_json,
       history_json = excluded.history_json,
       preferences_json = excluded.preferences_json,
       notification_settings_json = excluded.notification_settings_json,
       updated_at = excluded.updated_at`
  );

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      database: 'sqlite',
      pushConfigured: Boolean(pushService?.isConfigured),
    });
  });

  // Register a new user account
  app.post('/api/auth/register', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const name = String(req.body?.name || '').trim();

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters.' });
    }

    const existing = findUserByEmailStmt.get(email);
    if (existing) {
      return res
        .status(409)
        .json({ error: 'An account with this email already exists.' });
    }

    const nowIso = new Date().toISOString();
    const passwordHash = hashPassword(password);
    const result = insertUserStmt.run(email, name, passwordHash, nowIso);
    const userId = Number(result.lastInsertRowid);

    const user = { id: userId, email, name, created_at: nowIso };
    const token = signAuthToken({ userId, email }, config.authSecret);

    return res.status(201).json({ token, user });
  });

  // Log in to an existing user account
  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const userRow = findUserByEmailStmt.get(email);
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signAuthToken(
      { userId: userRow.id, email: userRow.email },
      config.authSecret
    );

    return res.json({
      token,
      user: {
        id: userRow.id,
        email: userRow.email,
        name: userRow.name,
        created_at: userRow.created_at,
      },
    });
  });

  // Verify current session
  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  // Fetch isolated data for the signed-in user
  app.get('/api/sync', requireAuth, (req, res) => {
    const row = getUserStateStmt.get(req.user.id);
    if (!row) {
      return res.json({ hasServerData: false, data: null });
    }

    return res.json({
      hasServerData: true,
      updatedAt: row.updated_at,
      data: {
        tasks: JSON.parse(row.tasks_json),
        shampooSchedule: JSON.parse(row.shampoo_schedule_json),
        completionsByDate: JSON.parse(row.completions_json),
        historyByDate: JSON.parse(row.history_json),
        appPreferences: JSON.parse(row.preferences_json),
        notificationSettings: JSON.parse(row.notification_settings_json),
      },
    });
  });

  // Save isolated data for the signed-in user
  app.put('/api/sync', requireAuth, (req, res) => {
    const body = req.body || {};
    if (!Array.isArray(body.tasks)) {
      return res.status(400).json({ error: 'Invalid sync payload: tasks must be an array.' });
    }

    const updatedAt = new Date().toISOString();
    upsertUserStateStmt.run(
      req.user.id,
      JSON.stringify(body.tasks),
      JSON.stringify(body.shampooSchedule || {}),
      JSON.stringify(body.completionsByDate || {}),
      JSON.stringify(body.historyByDate || {}),
      JSON.stringify(body.appPreferences || {}),
      JSON.stringify(body.notificationSettings || {}),
      updatedAt
    );

    return res.json({ ok: true, updatedAt });
  });

  // Export downloadable JSON backup for the signed-in user
  app.get('/api/backup', requireAuth, (req, res) => {
    const row = getUserStateStmt.get(req.user.id);
    if (!row) {
      return res.status(404).json({ error: 'No saved cloud backup found yet.' });
    }

    return res.json({
      app: 'CareCycle',
      version: 1,
      exportedAt: new Date().toISOString(),
      accountEmail: req.user.email,
      data: {
        tasks: JSON.parse(row.tasks_json),
        shampooSchedule: JSON.parse(row.shampoo_schedule_json),
        completionsByDate: JSON.parse(row.completions_json),
        historyByDate: JSON.parse(row.history_json),
        appPreferences: JSON.parse(row.preferences_json),
        notificationSettings: JSON.parse(row.notification_settings_json),
      },
    });
  });

  // Restore a validated JSON backup into the signed-in user's account
  app.post('/api/backup/restore', requireAuth, (req, res) => {
    const payload = req.body?.data || req.body;
    if (!payload || !Array.isArray(payload.tasks)) {
      return res
        .status(400)
        .json({ error: 'Invalid backup file: tasks array is required.' });
    }

    const updatedAt = new Date().toISOString();
    upsertUserStateStmt.run(
      req.user.id,
      JSON.stringify(payload.tasks),
      JSON.stringify(payload.shampooSchedule || {}),
      JSON.stringify(payload.completionsByDate || {}),
      JSON.stringify(payload.historyByDate || {}),
      JSON.stringify(payload.appPreferences || {}),
      JSON.stringify(payload.notificationSettings || {}),
      updatedAt
    );

    return res.json({ ok: true, updatedAt, data: payload });
  });

  // Public VAPID key for browser PushManager.subscribe
  app.get('/api/push/vapid-public-key', (_req, res) => {
    if (!pushService?.isConfigured) {
      return res.status(503).json({
        error: 'Web Push VAPID keys are not configured on this server.',
      });
    }
    return res.json({ publicKey: pushService.publicKey });
  });

  // Save browser push subscription for closed-browser reminders
  app.post('/api/push/subscribe', requireAuth, (req, res) => {
    const subscription = req.body?.subscription;
    const timezoneOffsetMinutes = Number(req.body?.timezoneOffsetMinutes) || 0;

    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ error: 'Valid push subscription is required.' });
    }

    db.prepare(
      `INSERT INTO push_subscriptions (
         user_id, endpoint, subscription_json, timezone_offset_minutes, created_at
       ) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user_id, endpoint) DO UPDATE SET
         subscription_json = excluded.subscription_json,
         timezone_offset_minutes = excluded.timezone_offset_minutes`
    ).run(
      req.user.id,
      subscription.endpoint,
      JSON.stringify(subscription),
      timezoneOffsetMinutes,
      new Date().toISOString()
    );

    return res.json({ ok: true });
  });

  // Send a test Web Push notification to all saved subscriptions for this user
  app.post('/api/push/test', requireAuth, async (req, res) => {
    if (!pushService?.isConfigured) {
      return res.status(503).json({
        error: 'Web Push VAPID keys are not configured on this server.',
      });
    }

    const subs = db
      .prepare('SELECT subscription_json FROM push_subscriptions WHERE user_id = ?')
      .all(req.user.id);

    if (subs.length === 0) {
      return res
        .status(404)
        .json({ error: 'No push subscription registered for this device yet.' });
    }

    let delivered = 0;
    for (const row of subs) {
      try {
        await pushService.sendNotification(JSON.parse(row.subscription_json), {
          title: 'CareCycle Background Push Test',
          body: 'Background push notifications are connected for your account.',
          tag: 'carecycle-push-test',
        });
        delivered += 1;
      } catch {
        // Ignore individual failed endpoints
      }
    }

    return res.json({ ok: delivered > 0, delivered });
  });

  // Serve built frontend in standalone production Node server (Vercel serves dist/ via CDN)
  if (!process.env.VERCEL) {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distIndex = path.join(distDir, 'index.html');
    if (fs.existsSync(distIndex)) {
      app.use(express.static(distDir));
      app.get(/^(?!\/api).*/, (_req, res) => {
        res.sendFile(distIndex);
      });
    }
  }

  return app;
}


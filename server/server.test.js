// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createDatabase } from './db.js';
import { createServerApp } from './app.js';
import { loadServerConfig } from './config.js';
import { runDuePushCheck } from './pushScheduler.js';
import { INITIAL_TASKS } from '../src/data/initialRoutine.js';

describe('CareCycle Stage 10 Backend, Database Isolation, Recovery & Push', () => {
  let db;
  let server;
  let baseUrl;
  let sentPushes;

  beforeEach(async () => {
    db = createDatabase(':memory:');
    sentPushes = [];

    const mockPushService = {
      isConfigured: true,
      publicKey: 'test-public-vapid-key',
      async sendNotification(subscription, payload) {
        sentPushes.push({ subscription, payload });
      },
    };

    const app = createServerApp({
      db,
      config: {
        authSecret: 'test-only-secret-key-123456',
        corsOrigin: '*',
      },
      pushService: mockPushService,
    });

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  async function api(path, { method = 'GET', token, body } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, json };
  }

  it('rejects unauthenticated sync requests and validates registration', async () => {
    const unauth = await api('/api/sync');
    expect(unauth.status).toBe(401);

    const badEmail = await api('/api/auth/register', {
      method: 'POST',
      body: { email: 'not-an-email', password: 'secret123' },
    });
    expect(badEmail.status).toBe(400);

    const shortPw = await api('/api/auth/register', {
      method: 'POST',
      body: { email: 'user@example.com', password: '123' },
    });
    expect(shortPw.status).toBe(400);
  });

  it('isolates data strictly between separate user accounts', async () => {
    // Register Alice and Bob
    const aliceReg = await api('/api/auth/register', {
      method: 'POST',
      body: { email: 'alice@example.com', password: 'password123', name: 'Alice' },
    });
    const bobReg = await api('/api/auth/register', {
      method: 'POST',
      body: { email: 'bob@example.com', password: 'password456', name: 'Bob' },
    });

    expect(aliceReg.status).toBe(201);
    expect(bobReg.status).toBe(201);

    // Alice saves her custom tasks
    const aliceTasks = [{ ...INITIAL_TASKS[0], name: 'Alice Secret Lotion' }];
    const aliceSave = await api('/api/sync', {
      method: 'PUT',
      token: aliceReg.json.token,
      body: {
        tasks: aliceTasks,
        shampooSchedule: { mode: 'alternate', startDate: '2026-11-29', intervalDays: 2 },
        completionsByDate: { '2026-11-29': { 'treatment-product-1': { completed: true } } },
        historyByDate: {},
        appPreferences: { userName: 'Alice' },
        notificationSettings: { enabled: true },
      },
    });
    expect(aliceSave.status).toBe(200);

    // Bob should have NO data yet (cannot see Alice's data)
    const bobSync = await api('/api/sync', { token: bobReg.json.token });
    expect(bobSync.status).toBe(200);
    expect(bobSync.json.hasServerData).toBe(false);

    // Bob saves his own tasks
    const bobTasks = [{ ...INITIAL_TASKS[1], name: 'Bob Only Tablet' }];
    await api('/api/sync', {
      method: 'PUT',
      token: bobReg.json.token,
      body: { tasks: bobTasks },
    });

    // Re-login as Alice and verify Alice still sees only Alice's data
    const aliceLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'alice@example.com', password: 'password123' },
    });
    expect(aliceLogin.status).toBe(200);

    const aliceFetched = await api('/api/sync', { token: aliceLogin.json.token });
    expect(aliceFetched.json.data.tasks).toHaveLength(1);
    expect(aliceFetched.json.data.tasks[0].name).toBe('Alice Secret Lotion');
  });

  it('exports a JSON backup and recovers user state after data loss', async () => {
    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: { email: 'recover@example.com', password: 'password123' },
    });
    const token = reg.json.token;

    await api('/api/sync', {
      method: 'PUT',
      token,
      body: {
        tasks: [{ ...INITIAL_TASKS[0], name: 'Original Saved Routine' }],
        historyByDate: { '2026-11-28': { date: '2026-11-28', completedCount: 1, totalTasks: 1 } },
      },
    });

    const backupRes = await api('/api/backup', { token });
    expect(backupRes.status).toBe(200);
    expect(backupRes.json.app).toBe('CareCycle');
    const exportedBackup = backupRes.json;

    // Overwrite state to simulate accidental overwrite
    await api('/api/sync', {
      method: 'PUT',
      token,
      body: { tasks: [], historyByDate: {} },
    });

    // Restore from backup
    const restoreRes = await api('/api/backup/restore', {
      method: 'POST',
      token,
      body: exportedBackup,
    });
    expect(restoreRes.status).toBe(200);

    const syncedAfter = await api('/api/sync', { token });
    expect(syncedAfter.json.data.tasks[0].name).toBe('Original Saved Routine');
    expect(syncedAfter.json.data.historyByDate['2026-11-28'].completedCount).toBe(1);

    // Reject malformed backup restore
    const badRestore = await api('/api/backup/restore', {
      method: 'POST',
      token,
      body: { data: { tasks: 'not-an-array' } },
    });
    expect(badRestore.status).toBe(400);
  });

  it('triggers background Web Push reminders without duplicates or completed tasks', async () => {
    const reg = await api('/api/auth/register', {
      method: 'POST',
      body: { email: 'push@example.com', password: 'password123' },
    });
    const token = reg.json.token;

    await api('/api/sync', {
      method: 'PUT',
      token,
      body: {
        tasks: INITIAL_TASKS,
        shampooSchedule: { mode: 'alternate', startDate: '2026-11-29', intervalDays: 2 },
        completionsByDate: {
          // Treatment Product 1 (08:30) is already completed -> should NOT push
          '2026-11-29': { 'treatment-product-1': { completed: true } },
        },
        notificationSettings: { enabled: true },
      },
    });

    await api('/api/push/subscribe', {
      method: 'POST',
      token,
      body: {
        subscription: { endpoint: 'https://push.example/device-1', keys: {} },
        timezoneOffsetMinutes: 0, // UTC
      },
    });

    // Run push check at 15:02 UTC -> Treatment Product 2 (15:00) is due and uncompleted!
    const nowDue = new Date(Date.UTC(2026, 10, 29, 15, 2, 0));
    const firstCheck = await runDuePushCheck(
      db,
      {
        isConfigured: true,
        async sendNotification(sub, payload) {
          sentPushes.push({ sub, payload });
        },
      },
      nowDue
    );
    expect(firstCheck.sentCount).toBe(1);
    expect(sentPushes[0].payload.title).toContain('Treatment Product 2');

    // Second check 1 minute later -> must NOT send duplicate notification!
    const secondCheck = await runDuePushCheck(
      db,
      {
        isConfigured: true,
        async sendNotification(sub, payload) {
          sentPushes.push({ sub, payload });
        },
      },
      new Date(Date.UTC(2026, 10, 29, 15, 3, 0))
    );
    expect(secondCheck.sentCount).toBe(0);
  });

  it('uses /tmp/carecycle.db automatically when running in Vercel serverless environment', () => {
    const prevVercel = process.env.VERCEL;
    const prevDb = process.env.DATABASE_PATH;
    const prevSecret = process.env.AUTH_SECRET;
    try {
      process.env.VERCEL = '1';
      delete process.env.DATABASE_PATH;
      process.env.AUTH_SECRET = 'vercel-test-secret';
      const cfg = loadServerConfig();
      expect(cfg.databasePath).toBe('/tmp/carecycle.db');
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
      if (prevDb === undefined) delete process.env.DATABASE_PATH;
      else process.env.DATABASE_PATH = prevDb;
      if (prevSecret === undefined) delete process.env.AUTH_SECRET;
      else process.env.AUTH_SECRET = prevSecret;
    }
  });
});


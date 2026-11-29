import { createRequire } from 'node:module';
import { getScheduledTasksForDate } from '../src/utils/routineScheduler.js';
import { toIsoDate } from '../src/utils/shampooSchedule.js';

const require = createRequire(import.meta.url);
const webpush = require('web-push');

export function createPushService(config) {
  const isConfigured = Boolean(
    config.vapidPublicKey && config.vapidPrivateKey && config.vapidSubject
  );

  if (isConfigured) {
    webpush.setVapidDetails(
      config.vapidSubject,
      config.vapidPublicKey,
      config.vapidPrivateKey
    );
  }

  return {
    isConfigured,
    publicKey: config.vapidPublicKey,
    async sendNotification(subscription, payload) {
      if (!isConfigured) {
        throw new Error('VAPID keys are not configured on the server.');
      }
      return webpush.sendNotification(subscription, JSON.stringify(payload));
    },
  };
}

// Evaluates due reminders for all users with saved push subscriptions
export async function runDuePushCheck(db, pushService, now = new Date()) {
  if (!pushService.isConfigured) {
    return { sentCount: 0, skipped: true };
  }

  const subRows = db
    .prepare(
      `SELECT ps.id, ps.user_id, ps.endpoint, ps.subscription_json, ps.timezone_offset_minutes,
              us.tasks_json, us.shampoo_schedule_json, us.completions_json, us.notification_settings_json
       FROM push_subscriptions ps
       JOIN user_state us ON us.user_id = ps.user_id`
    )
    .all();

  const checkSentStmt = db.prepare(
    'SELECT 1 FROM sent_push_log WHERE user_id = ? AND occurrence_key = ?'
  );
  const insertSentStmt = db.prepare(
    'INSERT OR IGNORE INTO sent_push_log (user_id, occurrence_key, sent_at) VALUES (?, ?, ?)'
  );
  const deleteSubStmt = db.prepare('DELETE FROM push_subscriptions WHERE id = ?');

  let sentCount = 0;

  for (const row of subRows) {
    let tasks = [];
    let shampooSchedule = {};
    let completionsByDate = {};
    let notificationSettings = { enabled: true };
    let subscription = null;

    try {
      tasks = JSON.parse(row.tasks_json);
      shampooSchedule = JSON.parse(row.shampoo_schedule_json);
      completionsByDate = JSON.parse(row.completions_json);
      notificationSettings = JSON.parse(row.notification_settings_json);
      subscription = JSON.parse(row.subscription_json);
    } catch {
      continue;
    }

    if (!notificationSettings.enabled || !subscription) {
      continue;
    }

    // Adjust UTC now by the user's browser timezone offset (minutes behind UTC)
    // and map its UTC fields into a local Date so server timezone never skews user wall-clock time.
    const shifted = new Date(
      now.getTime() - (Number(row.timezone_offset_minutes) || 0) * 60_000
    );
    const userNow = new Date(
      shifted.getUTCFullYear(),
      shifted.getUTCMonth(),
      shifted.getUTCDate(),
      shifted.getUTCHours(),
      shifted.getUTCMinutes(),
      0,
      0
    );
    const todayIso = toIsoDate(userNow);

    const { scheduledTasks } = getScheduledTasksForDate({
      tasks,
      shampooSchedule,
      targetDate: userNow,
      completionsByDate,
      now: userNow,
    });

    const userMinutes = userNow.getHours() * 60 + userNow.getMinutes();

    for (const task of scheduledTasks) {
      if (task.status === 'completed') continue;
      const [h, m] = (task.time || '09:00').split(':').map(Number);
      const taskMinutes = (h || 0) * 60 + (m || 0);

      if (userMinutes < taskMinutes || userMinutes > taskMinutes + 15) {
        continue;
      }

      const occurrenceKey = `${todayIso}:${task.id}:${task.time}`;
      if (checkSentStmt.get(row.user_id, occurrenceKey)) {
        continue;
      }

      try {
        await pushService.sendNotification(subscription, {
          title: `CareCycle: ${task.name}`,
          body: `${task.timeLabel} (${task.time}) reminder.`,
          tag: occurrenceKey,
        });
        insertSentStmt.run(row.user_id, occurrenceKey, now.toISOString());
        sentCount += 1;
      } catch (err) {
        // Remove expired/unsubscribed endpoints cleanly
        if (err && (err.statusCode === 404 || err.statusCode === 410)) {
          deleteSubStmt.run(row.id);
        }
      }
    }
  }

  return { sentCount, skipped: false };
}

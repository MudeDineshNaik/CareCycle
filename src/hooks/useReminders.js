import { useState, useEffect, useCallback, useRef } from 'react';
import { getScheduledTasksForDate } from '../utils/routineScheduler.js';
import { toIsoDate } from '../utils/shampooSchedule.js';
import {
  getNotificationPermissionStatus,
  requestBrowserNotificationPermission,
  registerReminderServiceWorker,
  showSystemNotification,
} from '../utils/notifications.js';
import {
  loadSnoozes,
  saveSnoozes,
  loadNotifiedLog,
  saveNotifiedLog,
} from '../utils/storage.js';

const REMINDER_GRACE_MS = 15 * 60 * 1000; // Fire scheduled reminders up to 15 minutes past due

function getScheduledTimeMs(timeStr, baseDate) {
  const [hours, mins] = (timeStr || '09:00').split(':').map(Number);
  return new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    hours || 0,
    mins || 0,
    0,
    0
  ).getTime();
}

export function useReminders({
  tasks,
  shampooSchedule,
  completionsByDate,
  notificationSettings,
}) {
  const [permissionStatus, setPermissionStatus] = useState(() =>
    getNotificationPermissionStatus()
  );
  const [snoozesByTask, setSnoozesByTask] = useState(() => loadSnoozes());
  const [notifiedLog, setNotifiedLog] = useState(() => loadNotifiedLog());
  const [activeReminders, setActiveReminders] = useState([]);
  const swRegistrationRef = useRef(null);

  // Register Service Worker once on mount
  useEffect(() => {
    let mounted = true;
    registerReminderServiceWorker().then((reg) => {
      if (mounted) {
        swRegistrationRef.current = reg;
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    saveSnoozes(snoozesByTask);
  }, [snoozesByTask]);

  useEffect(() => {
    saveNotifiedLog(notifiedLog);
  }, [notifiedLog]);

  // Clear open banners or snoozes automatically if a task is marked completed
  useEffect(() => {
    const todayIso = toIsoDate(new Date());
    const { scheduledTasks } = getScheduledTasksForDate({
      tasks,
      shampooSchedule,
      targetDate: new Date(),
      completionsByDate,
      now: new Date(),
    });
    const completedIds = new Set(
      scheduledTasks.filter((t) => t.status === 'completed').map((t) => t.id)
    );

    if (completedIds.size === 0) return;

    setActiveReminders((prev) =>
      prev.filter((item) => item.isTest || !completedIds.has(item.taskId))
    );

    setSnoozesByTask((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const id of completedIds) {
        if (next[id] && next[id].dateIso === todayIso) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [tasks, shampooSchedule, completionsByDate]);

  const checkDueReminders = useCallback(() => {
    if (!notificationSettings.enabled) {
      return;
    }

    const now = new Date();
    const nowMs = now.getTime();
    const todayIso = toIsoDate(now);

    const { scheduledTasks } = getScheduledTasksForDate({
      tasks,
      shampooSchedule,
      targetDate: now,
      completionsByDate,
      now,
    });

    const newlyDue = [];
    const nextNotified = { ...notifiedLog };
    const nextSnoozes = { ...snoozesByTask };
    let notifiedChanged = false;
    let snoozeChanged = false;

    for (const task of scheduledTasks) {
      if (task.status === 'completed') {
        continue;
      }

      const snoozeRecord = nextSnoozes[task.id];
      const hasActiveSnoozeForToday =
        snoozeRecord && snoozeRecord.dateIso === todayIso;

      // Case A: Task is snoozed for today
      if (hasActiveSnoozeForToday) {
        if (nowMs < snoozeRecord.untilMs) {
          continue; // Still snoozed
        }

        const snoozeKey = `${todayIso}:${task.id}:snooze:${snoozeRecord.untilMs}`;
        if (!nextNotified[snoozeKey]) {
          nextNotified[snoozeKey] = true;
          notifiedChanged = true;
          delete nextSnoozes[task.id];
          snoozeChanged = true;

          newlyDue.push({
            id: snoozeKey,
            taskId: task.id,
            taskName: task.name,
            timeLabel: task.timeLabel,
            scheduledTime: task.time,
            isSnoozedReminder: true,
            isTest: false,
          });
        }
        continue;
      }

      // Case B: Regular scheduled reminder time
      const scheduledMs = getScheduledTimeMs(task.time, now);
      const isDueNow =
        nowMs >= scheduledMs && nowMs <= scheduledMs + REMINDER_GRACE_MS;

      if (!isDueNow) {
        continue;
      }

      const occurrenceKey = `${todayIso}:${task.id}:${task.time}`;
      if (!nextNotified[occurrenceKey]) {
        nextNotified[occurrenceKey] = true;
        notifiedChanged = true;

        newlyDue.push({
          id: occurrenceKey,
          taskId: task.id,
          taskName: task.name,
          timeLabel: task.timeLabel,
          scheduledTime: task.time,
          isSnoozedReminder: false,
          isTest: false,
        });
      }
    }

    if (notifiedChanged) {
      setNotifiedLog(nextNotified);
    }
    if (snoozeChanged) {
      setSnoozesByTask(nextSnoozes);
    }

    if (newlyDue.length > 0) {
      setActiveReminders((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const filtered = newlyDue.filter((item) => !existingIds.has(item.id));
        return [...prev, ...filtered];
      });

      for (const item of newlyDue) {
        showSystemNotification({
          title: `CareCycle: ${item.taskName}`,
          body: `${item.timeLabel} (${item.scheduledTime}) reminder.`,
          tag: item.id,
          soundEnabled: notificationSettings.soundEnabled,
          swRegistration: swRegistrationRef.current,
        });
      }
    }
  }, [
    notificationSettings.enabled,
    notificationSettings.soundEnabled,
    tasks,
    shampooSchedule,
    completionsByDate,
    notifiedLog,
    snoozesByTask,
  ]);

  // Evaluate reminders on change + every 15 seconds + on tab focus
  useEffect(() => {
    checkDueReminders();
    const intervalId = window.setInterval(checkDueReminders, 15_000);
    const handleVisibility = () => {
      if (!document.hidden) {
        checkDueReminders();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [checkDueReminders]);

  const requestPermission = async () => {
    const result = await requestBrowserNotificationPermission();
    setPermissionStatus(result);
    return result;
  };

  const snoozeTask = (task, minutes = notificationSettings.defaultSnoozeMinutes) => {
    const now = new Date();
    const todayIso = toIsoDate(now);
    const snoozeMinutes = Math.max(1, Number(minutes) || 10);
    const untilMs = now.getTime() + snoozeMinutes * 60 * 1000;

    setSnoozesByTask((prev) => ({
      ...prev,
      [task.id]: {
        dateIso: todayIso,
        untilMs,
      },
    }));

    // Prevent regular occurrence from re-firing while snoozed
    const regularKey = `${todayIso}:${task.id}:${task.time}`;
    setNotifiedLog((prev) => ({
      ...prev,
      [regularKey]: true,
    }));

    setActiveReminders((prev) =>
      prev.filter((item) => item.taskId !== task.id)
    );
  };

  const clearSnooze = (taskId) => {
    setSnoozesByTask((prev) => {
      if (!prev[taskId]) return prev;
      const next = { ...prev };
      delete next[taskId];
      return next;
    });
  };

  const dismissReminder = (reminderId) => {
    setActiveReminders((prev) => prev.filter((item) => item.id !== reminderId));
  };

  const triggerTestReminder = () => {
    const testId = `test-${Date.now()}`;
    setActiveReminders((prev) => [
      ...prev,
      {
        id: testId,
        taskId: 'test',
        taskName: 'Sample CareCycle Reminder',
        timeLabel: 'Test notification',
        scheduledTime: new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        isSnoozedReminder: false,
        isTest: true,
      },
    ]);

    showSystemNotification({
      title: 'CareCycle Test Reminder',
      body: 'In-app and browser notifications are configured.',
      tag: testId,
      soundEnabled: notificationSettings.soundEnabled,
      swRegistration: swRegistrationRef.current,
    });
  };

  return {
    permissionStatus,
    snoozesByTask,
    activeReminders,
    requestPermission,
    snoozeTask,
    clearSnooze,
    dismissReminder,
    triggerTestReminder,
  };
}


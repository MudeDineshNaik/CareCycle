import {
  isShampooDate,
  addDays,
  toIsoDate,
  formatShortDate,
} from './shampooSchedule.js';
import { isEntryCompleted, getEntryCompletedAt } from './completionStats.js';

// Determines whether a task is scheduled to appear on targetDate,
// and attaches dynamic conditional explanations, completion timestamps, and status.

const ACTIVE_WINDOW_MINUTES = 120; // A task stays 'pending' for 2 hours after scheduled time before becoming 'missed'

function parseMinutesFromHHMM(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return 9 * 60;
  const [hours, mins] = timeStr.split(':').map(Number);
  return (hours || 0) * 60 + (mins || 0);
}

export function computeTaskStatus(taskTime, isCompleted, targetDate, now = new Date()) {
  if (isCompleted) {
    return 'completed';
  }

  const targetDay = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate(),
    0,
    0,
    0,
    0
  );
  const todayDay = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  );

  if (targetDay > todayDay) {
    return 'upcoming';
  }

  if (targetDay < todayDay) {
    return 'missed';
  }

  // Same calendar day: compare minutes since midnight
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const scheduledMinutes = parseMinutesFromHHMM(taskTime);

  if (nowMinutes < scheduledMinutes) {
    return 'upcoming';
  }

  if (nowMinutes <= scheduledMinutes + ACTIVE_WINDOW_MINUTES) {
    return 'pending';
  }

  return 'missed';
}

export function getScheduledTasksForDate({
  tasks,
  shampooSchedule,
  targetDate = new Date(),
  completionsByDate = {},
  now = new Date(),
}) {
  const targetIso = toIsoDate(targetDate);
  const tomorrowDate = addDays(targetDate, 1);
  const completionsForDay = completionsByDate[targetIso] || {};

  const shampooTask = tasks.find((t) => t.id === 'hair-shampoo');
  const isShampooEnabled = Boolean(shampooTask && shampooTask.enabled);
  const isTodayShampooDay =
    isShampooEnabled && isShampooDate(targetDate, shampooSchedule);
  const isTomorrowShampooDay =
    isShampooEnabled && isShampooDate(tomorrowDate, shampooSchedule);
  const isShampooCompletedToday = isEntryCompleted(
    completionsForDay['hair-shampoo']
  );

  const scheduledTasks = [];

  for (const task of tasks) {
    if (!task.enabled) {
      continue;
    }

    const entry = completionsForDay[task.id];
    const isCompleted = isEntryCompleted(entry);
    const completedAt = getEntryCompletedAt(entry);

    // Rule 1: Shampoo appears only on scheduled shampoo days
    if (task.id === 'hair-shampoo') {
      if (!isTodayShampooDay) continue;
      scheduledTasks.push({
        ...task,
        conditionalReason: `Scheduled shampoo day (${formatShortDate(targetDate)}).`,
        completedAt,
        status: computeTaskStatus(task.time, isCompleted, targetDate, now),
      });
      continue;
    }

    // Rule 2: Overnight Lotion appears only on the night BEFORE a scheduled shampoo day
    if (task.id === 'hair-overnight-lotion') {
      if (!isTomorrowShampooDay) continue;
      scheduledTasks.push({
        ...task,
        conditionalReason: `Appears tonight because Shampoo is scheduled for tomorrow (${formatShortDate(
          tomorrowDate
        )}).`,
        completedAt,
        status: computeTaskStatus(task.time, isCompleted, targetDate, now),
      });
      continue;
    }

    // Rule 3: Dandrid Hair Lotion appears ONLY on the night of a COMPLETED shampoo day
    if (task.id === 'hair-dandrid-lotion') {
      if (!isTodayShampooDay || !isShampooCompletedToday) {
        continue;
      }
      scheduledTasks.push({
        ...task,
        conditionalReason: `Appears tonight because you completed today's Shampoo (${formatShortDate(
          targetDate
        )}).`,
        completedAt,
        status: computeTaskStatus(task.time, isCompleted, targetDate, now),
      });
      continue;
    }

    // Rule 4: Daily Care Lotion & all other daily/weekly/custom tasks
    const recurrence = task.recurrence || 'daily';
    let isScheduledToday = true;

    if (recurrence === 'weekly' || recurrence === 'custom') {
      const days = Array.isArray(task.daysOfWeek) ? task.daysOfWeek : [];
      isScheduledToday = days.includes(targetDate.getDay());
    }

    if (!isScheduledToday) {
      continue;
    }

    const extraReason =
      task.id === 'hair-daily-care-lotion'
        ? isTodayShampooDay
          ? 'Appears after your morning shampoo/bath.'
          : 'Appears daily after your morning bath.'
        : task.conditionalReason;

    scheduledTasks.push({
      ...task,
      conditionalReason: extraReason,
      completedAt,
      status: computeTaskStatus(task.time, isCompleted, targetDate, now),
    });
  }

  return {
    scheduledTasks,
    meta: {
      targetIso,
      isShampooEnabled,
      isTodayShampooDay,
      isTomorrowShampooDay,
      isShampooCompletedToday,
    },
  };
}

import { getScheduledTasksForDate } from './routineScheduler.js';
import { toIsoDate, parseIsoDate } from './shampooSchedule.js';

// Checks whether a completion entry is truthy (supports both boolean true and { completed: true })
export function isEntryCompleted(entry) {
  if (!entry) return false;
  if (typeof entry === 'boolean') return entry;
  return Boolean(entry.completed);
}

export function getEntryCompletedAt(entry) {
  if (!entry || typeof entry !== 'object') return null;
  return entry.completedAt || null;
}

// Calculates progress metrics from a list of scheduled tasks
export function calculateDayProgress(scheduledTasks) {
  const totalCount = scheduledTasks.length;
  const completedCount = scheduledTasks.filter(
    (task) => task.status === 'completed'
  ).length;
  const missedCount = scheduledTasks.filter(
    (task) => task.status === 'missed'
  ).length;
  const pendingCount = scheduledTasks.filter(
    (task) => task.status === 'pending'
  ).length;
  const upcomingCount = scheduledTasks.filter(
    (task) => task.status === 'upcoming'
  ).length;

  const completionPercentage =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return {
    totalCount,
    completedCount,
    missedCount,
    pendingCount,
    upcomingCount,
    completionPercentage,
  };
}

// Builds an accurate historical snapshot for a specific calendar date (no fabricated data)
export function buildDailyHistoryRecord({
  dateIso,
  tasks,
  shampooSchedule,
  completionsByDate,
  referenceNow = new Date(),
  isFinalizedDay = false,
}) {
  const targetDate = parseIsoDate(dateIso);
  // If finalizing a past day, ensure evalNow is after targetDate so all uncompleted tasks count as missed
  const nextDayAfterTarget = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate() + 1,
    0,
    0,
    0,
    0
  );
  const evalNow = isFinalizedDay
    ? referenceNow > nextDayAfterTarget
      ? referenceNow
      : nextDayAfterTarget
    : referenceNow;

  const { scheduledTasks, meta } = getScheduledTasksForDate({
    tasks,
    shampooSchedule,
    targetDate,
    completionsByDate,
    now: evalNow,
  });

  const progress = calculateDayProgress(scheduledTasks);
  const completedTasks = scheduledTasks.filter((t) => t.status === 'completed');
  const missedTasks = scheduledTasks.filter((t) => t.status === 'missed');

  return {
    date: dateIso,
    totalTasks: progress.totalCount,
    completedCount: progress.completedCount,
    missedCount: progress.missedCount,
    completionPercentage: progress.completionPercentage,
    completedTaskIds: completedTasks.map((t) => t.id),
    completedTaskNames: completedTasks.map((t) => t.name),
    missedTaskIds: missedTasks.map((t) => t.id),
    missedTaskNames: missedTasks.map((t) => t.name),
    shampooScheduled: meta.isTodayShampooDay,
    shampooCompleted: meta.isShampooCompletedToday,
    updatedAt: new Date().toISOString(),
  };
}

// Archives previous active date when rolling over to a new calendar date
export function archivePreviousDayIfChanged({
  lastActiveDateIso,
  currentDate,
  tasks,
  shampooSchedule,
  completionsByDate,
  historyByDate,
}) {
  const todayIso = toIsoDate(currentDate);
  if (!lastActiveDateIso || lastActiveDateIso === todayIso) {
    return {
      changed: false,
      nextHistoryByDate: historyByDate,
      nextActiveDateIso: todayIso,
    };
  }

  const archivedSnapshot = buildDailyHistoryRecord({
    dateIso: lastActiveDateIso,
    tasks,
    shampooSchedule,
    completionsByDate,
    referenceNow: currentDate,
    isFinalizedDay: true,
  });

  return {
    changed: true,
    nextHistoryByDate: {
      ...historyByDate,
      [lastActiveDateIso]: archivedSnapshot,
    },
    nextActiveDateIso: todayIso,
  };
}

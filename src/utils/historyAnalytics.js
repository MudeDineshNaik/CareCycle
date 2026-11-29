import { toIsoDate, addDays, parseIsoDate, isShampooDate } from './shampooSchedule.js';

// Summarizes real recorded history entries within [startIso, endIso] inclusive.
// Never fabricates data for days without recorded entries.
export function calculatePeriodStats(historyByDate = {}, startIso, endIso) {
  const records = Object.values(historyByDate).filter(
    (rec) =>
      rec &&
      rec.date &&
      rec.date >= startIso &&
      rec.date <= endIso &&
      rec.totalTasks > 0
  );

  const trackedDays = records.length;
  const totalCompleted = records.reduce(
    (sum, rec) => sum + (rec.completedCount || 0),
    0
  );
  const totalMissed = records.reduce(
    (sum, rec) => sum + (rec.missedCount || 0),
    0
  );
  const totalScheduled = records.reduce(
    (sum, rec) => sum + (rec.totalTasks || 0),
    0
  );

  const percentage =
    totalScheduled > 0 ? Math.round((totalCompleted / totalScheduled) * 100) : 0;

  return {
    trackedDays,
    totalCompleted,
    totalMissed,
    totalScheduled,
    percentage,
  };
}

// Rolling 7-day weekly statistics ending on referenceDate
export function calculateWeeklyStats(historyByDate = {}, referenceDate = new Date()) {
  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );
  const start = addDays(end, -6);
  const stats = calculatePeriodStats(
    historyByDate,
    toIsoDate(start),
    toIsoDate(end)
  );

  const dailyBars = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    const iso = toIsoDate(d);
    const record = historyByDate[iso] || null;
    return {
      isoDate: iso,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dateNumber: d.getDate(),
      record,
      percentage: record ? record.completionPercentage : null,
    };
  });

  return { ...stats, dailyBars };
}

// Calendar-month statistics for the given monthDate
export function calculateMonthlyStats(historyByDate = {}, monthDate = new Date()) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  return calculatePeriodStats(
    historyByDate,
    toIsoDate(firstDay),
    toIsoDate(lastDay)
  );
}

function isFullCompletionDay(record) {
  return Boolean(
    record &&
      record.totalTasks > 0 &&
      record.completedCount === record.totalTasks
  );
}

// Computes current streak (consecutive 100% days ending today or yesterday)
// and best streak across all recorded history.
export function calculateStreaks(historyByDate = {}, referenceDate = new Date()) {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    0,
    0,
    0,
    0
  );
  const todayIso = toIsoDate(today);
  const yesterday = addDays(today, -1);
  const yesterdayIso = toIsoDate(yesterday);

  let currentStreak = 0;
  let cursor = isFullCompletionDay(historyByDate[todayIso])
    ? today
    : isFullCompletionDay(historyByDate[yesterdayIso])
      ? yesterday
      : null;

  while (cursor) {
    const iso = toIsoDate(cursor);
    if (isFullCompletionDay(historyByDate[iso])) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  // Compute best streak across all sorted recorded full-completion dates
  const fullDates = Object.values(historyByDate)
    .filter(isFullCompletionDay)
    .map((r) => r.date)
    .sort();

  let bestStreak = 0;
  let run = 0;
  let prevDate = null;

  for (const iso of fullDates) {
    const d = parseIsoDate(iso);
    if (prevDate) {
      const diffDays = Math.round(
        (d.getTime() - prevDate.getTime()) / (24 * 60 * 60 * 1000)
      );
      run = diffDays === 1 ? run + 1 : 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) {
      bestStreak = run;
    }
    prevDate = d;
  }

  return { currentStreak, bestStreak };
}

// Builds Monday-first calendar cells for the given monthDate
export function buildMonthCalendar(
  monthDate,
  historyByDate = {},
  shampooSchedule,
  todayDate = new Date()
) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayIso = toIsoDate(todayDate);

  // Monday = 0 ... Sunday = 6
  const startWeekday = (firstOfMonth.getDay() + 6) % 7;
  const cells = [];

  for (let i = 0; i < startWeekday; i += 1) {
    cells.push({ type: 'empty', key: `empty-${i}` });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateObj = new Date(year, month, day, 0, 0, 0, 0);
    const isoDate = toIsoDate(dateObj);
    const record = historyByDate[isoDate] || null;
    const isShampooDay = shampooSchedule
      ? isShampooDate(dateObj, shampooSchedule)
      : false;

    cells.push({
      type: 'day',
      key: isoDate,
      dateObj,
      isoDate,
      dayNumber: day,
      isToday: isoDate === todayIso,
      isFuture: isoDate > todayIso,
      isShampooDay,
      record,
    });
  }

  return cells;
}


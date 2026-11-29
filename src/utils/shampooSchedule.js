// Pure local-date utilities for Shampoo scheduling:
// Supports 'alternate' (every 2 days from startDate), 'weekly' (chosen weekdays), and 'daily'.

export function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(isoString) {
  if (!isoString || typeof isoString !== 'string') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }
  const [year, month, day] = isoString.split('-').map(Number);
  if (!year || !month || !day) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

export function addDays(date, offsetDays) {
  const next = new Date(date);
  next.setDate(date.getDate() + offsetDays);
  return next;
}

// Returns true if the given calendar Date is a scheduled Shampoo day
export function isShampooDate(date, shampooSchedule) {
  if (!shampooSchedule) return false;

  const target = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    0,
    0,
    0,
    0
  );
  const start = parseIsoDate(shampooSchedule.startDate);
  const msPerDay = 24 * 60 * 60 * 1000;
  const diffDays = Math.round((target.getTime() - start.getTime()) / msPerDay);

  if (diffDays < 0) {
    return false;
  }

  const mode = shampooSchedule.mode || 'alternate';

  if (mode === 'daily') {
    return true;
  }

  if (mode === 'weekly') {
    const daysOfWeek = Array.isArray(shampooSchedule.daysOfWeek)
      ? shampooSchedule.daysOfWeek
      : [];
    return daysOfWeek.includes(target.getDay());
  }

  // Default: 'alternate' (every 2 days starting from startDate)
  const intervalDays = Number(shampooSchedule.intervalDays) || 2;
  return diffDays % intervalDays === 0;
}

// Calculates the next `count` shampoo dates on or after `fromDate`
export function getUpcomingShampooDates(
  shampooSchedule,
  fromDate = new Date(),
  count = 4
) {
  const mode = shampooSchedule?.mode || 'alternate';
  if (mode === 'weekly' && (!shampooSchedule.daysOfWeek || shampooSchedule.daysOfWeek.length === 0)) {
    return [];
  }

  const start = parseIsoDate(shampooSchedule?.startDate);
  const base = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate(),
    0,
    0,
    0,
    0
  );
  const searchStart = base > start ? base : start;

  const results = [];
  for (let offset = 0; offset < 120 && results.length < count; offset += 1) {
    const candidate = addDays(searchStart, offset);
    if (isShampooDate(candidate, shampooSchedule)) {
      results.push(candidate);
    }
  }
  return results;
}

export function formatShortDate(date) {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

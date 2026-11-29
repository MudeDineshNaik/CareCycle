export const WEEKDAY_OPTIONS = [
  { index: 1, short: 'Mon' },
  { index: 2, short: 'Tue' },
  { index: 3, short: 'Wed' },
  { index: 4, short: 'Thu' },
  { index: 5, short: 'Fri' },
  { index: 6, short: 'Sat' },
  { index: 0, short: 'Sun' },
];

// Creates a readable schedule summary like "Every day" or "Weekly: Mon, Wed, Fri"
export function formatScheduleLabel(recurrence, daysOfWeek = []) {
  if (recurrence === 'daily') {
    return 'Every day';
  }

  const orderedLabels = WEEKDAY_OPTIONS.filter((day) =>
    daysOfWeek.includes(day.index)
  ).map((day) => day.short);

  if (orderedLabels.length === 0) {
    return recurrence === 'custom' ? 'Custom schedule' : 'Weekly';
  }

  const prefix = recurrence === 'custom' ? 'Custom' : 'Weekly';
  return `${prefix}: ${orderedLabels.join(', ')}`;
}

// Finds which days of the week are marked as Shampoo days for the WeeklyDateStrip
export function getShampooDays(tasks) {
  const shampooTask = tasks.find(
    (task) =>
      task.id === 'hair-shampoo' ||
      task.name.trim().toLowerCase() === 'shampoo'
  );

  if (!shampooTask || !shampooTask.enabled) {
    return [];
  }

  if (shampooTask.recurrence === 'daily') {
    return [0, 1, 2, 3, 4, 5, 6];
  }

  return Array.isArray(shampooTask.daysOfWeek) ? shampooTask.daysOfWeek : [];
}


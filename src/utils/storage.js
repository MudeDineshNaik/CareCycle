import { INITIAL_TASKS } from '../data/initialRoutine.js';
import { toIsoDate } from './shampooSchedule.js';

const TASKS_STORAGE_KEY = 'carecycle_tasks_v1';
const SHAMPOO_SCHEDULE_KEY = 'carecycle_shampoo_schedule_v2';
const COMPLETIONS_STORAGE_KEY = 'carecycle_completions_v1';
const HISTORY_STORAGE_KEY = 'carecycle_history_v1';
const LAST_ACTIVE_DATE_KEY = 'carecycle_last_active_date_v1';
const NOTIFICATION_SETTINGS_KEY = 'carecycle_notification_settings_v1';
const SNOOZES_STORAGE_KEY = 'carecycle_snoozes_v1';
const NOTIFIED_LOG_KEY = 'carecycle_notified_v1';
const APP_PREFERENCES_KEY = 'carecycle_preferences_v1';
const AUTH_SESSION_KEY = 'carecycle_auth_v1';

// Loads tasks from browser localStorage, falling back to INITIAL_TASKS on first visit.
// Limitation: localStorage stays on this single browser/device (backend sync is built in Stage 10).
export function loadTasks() {
  try {
    const raw = window.localStorage.getItem(TASKS_STORAGE_KEY);
    if (!raw) {
      return INITIAL_TASKS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return INITIAL_TASKS;
    }
    return parsed;
  } catch {
    return INITIAL_TASKS;
  }
}

export function saveTasks(tasks) {
  try {
    window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getDefaultShampooSchedule(referenceDate = new Date()) {
  return {
    mode: 'alternate', // 'alternate' | 'weekly' | 'daily'
    startDate: toIsoDate(referenceDate),
    intervalDays: 2,
    daysOfWeek: [1, 3, 5],
  };
}

export function loadShampooSchedule(referenceDate = new Date()) {
  const defaults = getDefaultShampooSchedule(referenceDate);
  try {
    const raw = window.localStorage.getItem(SHAMPOO_SCHEDULE_KEY);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.startDate) {
      return defaults;
    }
    return {
      mode: parsed.mode || 'alternate',
      startDate: parsed.startDate,
      intervalDays: Number(parsed.intervalDays) || 2,
      daysOfWeek: Array.isArray(parsed.daysOfWeek)
        ? parsed.daysOfWeek
        : defaults.daysOfWeek,
    };
  } catch {
    return defaults;
  }
}

export function saveShampooSchedule(schedule) {
  try {
    window.localStorage.setItem(SHAMPOO_SCHEDULE_KEY, JSON.stringify(schedule));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

// Loads completion records keyed by date: { '2026-11-29': { 'hair-shampoo': { completed: true, completedAt: '...' } } }
export function loadCompletionsByDate() {
  try {
    const raw = window.localStorage.getItem(COMPLETIONS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveCompletionsByDate(completionsByDate) {
  try {
    window.localStorage.setItem(
      COMPLETIONS_STORAGE_KEY,
      JSON.stringify(completionsByDate)
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadHistoryByDate() {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveHistoryByDate(historyByDate) {
  try {
    window.localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify(historyByDate)
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadLastActiveDate(fallbackDate = new Date()) {
  try {
    const saved = window.localStorage.getItem(LAST_ACTIVE_DATE_KEY);
    return saved || toIsoDate(fallbackDate);
  } catch {
    return toIsoDate(fallbackDate);
  }
}

export function saveLastActiveDate(dateIso) {
  try {
    window.localStorage.setItem(LAST_ACTIVE_DATE_KEY, dateIso);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getDefaultNotificationSettings() {
  return {
    enabled: true,
    soundEnabled: true,
    defaultSnoozeMinutes: 10,
    permissionDismissed: false,
  };
}

export function loadNotificationSettings() {
  const defaults = getDefaultNotificationSettings();
  try {
    const raw = window.localStorage.getItem(NOTIFICATION_SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
  } catch {
    return defaults;
  }
}

export function saveNotificationSettings(settings) {
  try {
    window.localStorage.setItem(
      NOTIFICATION_SETTINGS_KEY,
      JSON.stringify(settings)
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSnoozes() {
  try {
    const raw = window.localStorage.getItem(SNOOZES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveSnoozes(snoozes) {
  try {
    window.localStorage.setItem(SNOOZES_STORAGE_KEY, JSON.stringify(snoozes));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadNotifiedLog() {
  try {
    const raw = window.localStorage.getItem(NOTIFIED_LOG_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveNotifiedLog(log) {
  try {
    window.localStorage.setItem(NOTIFIED_LOG_KEY, JSON.stringify(log));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getDefaultAppPreferences() {
  return {
    userName: '',
    defaultTimerSeconds: 300,
    timerSoundEnabled: true,
  };
}

export function loadAppPreferences() {
  const defaults = getDefaultAppPreferences();
  try {
    const raw = window.localStorage.getItem(APP_PREFERENCES_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
  } catch {
    return defaults;
  }
}

export function saveAppPreferences(preferences) {
  try {
    window.localStorage.setItem(
      APP_PREFERENCES_KEY,
      JSON.stringify(preferences)
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadAuthSession() {
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.token && parsed.user ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(session) {
  try {
    window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearAuthSession() {
  try {
    window.localStorage.removeItem(AUTH_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

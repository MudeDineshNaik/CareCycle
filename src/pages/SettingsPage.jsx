import { useState } from 'react';
import {
  Bell,
  Info,
  Sparkles,
  Timer,
  RotateCcw,
  Cloud,
  Download,
  Upload,
  LogOut,
} from 'lucide-react';
import { WEEKDAY_OPTIONS } from '../utils/taskHelpers.js';
import './SettingsPage.css';

const PERMISSION_LABELS = {
  granted: 'Allowed in browser',
  denied: 'Blocked in browser settings',
  default: 'Not requested yet',
  unsupported: 'Browser notifications unavailable',
};

function SettingsPage({
  appPreferences,
  onUpdateAppPreferences,
  shampooSchedule,
  onUpdateShampooSchedule,
  onApplyDefaultTimerToAll,
  onResetRoutineToDefault,
  notificationSettings,
  onUpdateNotificationSettings,
  permissionStatus,
  onRequestPermission,
  onTriggerTestReminder,
  authSession,
  syncStatus,
  syncMessage,
  onRegisterAccount,
  onLoginAccount,
  onLogoutAccount,
  onManualSyncNow,
  onEnableBackgroundPush,
  onExportBackup,
  onRestoreBackup,
}) {
  const [defaultMins, setDefaultMins] = useState(() =>
    Math.floor((appPreferences.defaultTimerSeconds || 300) / 60)
  );
  const [defaultSecs, setDefaultSecs] = useState(
    () => (appPreferences.defaultTimerSeconds || 300) % 60
  );
  const [timerError, setTimerError] = useState('');
  const [timerSavedMsg, setTimerSavedMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // Account auth form state
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [backupMessage, setBackupMessage] = useState('');
  const [pushMessage, setPushMessage] = useState('');

  const mode = shampooSchedule?.mode || 'alternate';
  const selectedWeekdays = Array.isArray(shampooSchedule?.daysOfWeek)
    ? shampooSchedule.daysOfWeek
    : [1, 3, 5];

  const toggleWeekday = (dayIdx) => {
    const exists = selectedWeekdays.includes(dayIdx);
    const nextDays = exists
      ? selectedWeekdays.filter((d) => d !== dayIdx)
      : [...selectedWeekdays, dayIdx];
    onUpdateShampooSchedule({
      ...shampooSchedule,
      mode: 'weekly',
      daysOfWeek: nextDays,
    });
  };

  const handleSaveDefaultTimer = (event) => {
    event.preventDefault();
    const mins = Math.max(0, Number(defaultMins) || 0);
    const secs = Math.max(0, Math.min(59, Number(defaultSecs) || 0));
    const total = mins * 60 + secs;

    if (total <= 0) {
      setTimerError('Default timer duration must be at least 1 second.');
      setTimerSavedMsg('');
      return;
    }

    onUpdateAppPreferences({
      ...appPreferences,
      defaultTimerSeconds: total,
    });
    setTimerError('');
    setTimerSavedMsg(
      `Saved default duration (${String(mins).padStart(2, '0')}:${String(
        secs
      ).padStart(2, '0')}).`
    );
  };

  const handleAuthSubmit = async (event) => {
    event.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        await onRegisterAccount?.({
          email: authEmail,
          password: authPassword,
          name: authName,
        });
      } else {
        await onLoginAccount?.({
          email: authEmail,
          password: authPassword,
        });
      }
      setAuthPassword('');
    } catch (err) {
      setAuthError(err.message || 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleBackupFileChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const ok = await onRestoreBackup?.(parsed);
      setBackupMessage(
        ok
          ? 'Backup restored successfully!'
          : 'Invalid backup file format. Please select a valid CareCycle JSON backup.'
      );
    } catch {
      setBackupMessage('Could not read the selected backup file.');
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div className="settings-page">
      <div className="settings-header">
        <h1 className="settings-title">Settings</h1>
        <p className="settings-subtitle">
          Customize your routine configuration, notifications, timers, and cloud
          account backup.
        </p>
      </div>

      {/* 1. Account, Cloud Sync & Backup */}
      <section className="settings-card" aria-labelledby="sync-settings-heading">
        <div className="settings-card-head">
          <Cloud size={18} className="settings-card-icon" aria-hidden="true" />
          <h2 id="sync-settings-heading" className="settings-card-title">
            Account, Cloud Sync &amp; Backup
          </h2>
        </div>

        {authSession ? (
          <div className="account-signed-in">
            <div className="settings-row">
              <div>
                <strong>Signed in as {authSession.user.email}</strong>
                <p className="settings-hint">
                  Sync status: <strong>{syncStatus}</strong>
                  {syncMessage ? ` · ${syncMessage}` : ''}
                </p>
              </div>
              <div className="settings-inline-actions">
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={onManualSyncNow}
                >
                  Sync Now
                </button>
                <button
                  type="button"
                  className="settings-btn-secondary"
                  onClick={onLogoutAccount}
                >
                  <LogOut size={14} aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>

            <div className="settings-row">
              <div>
                <strong>Closed-browser background push</strong>
                <p className="settings-hint">
                  Registers this browser with the CareCycle push server (requires
                  VAPID keys configured on the server).
                </p>
                {pushMessage && <p className="settings-hint">{pushMessage}</p>}
              </div>
              <button
                type="button"
                className="settings-btn-secondary"
                onClick={async () => {
                  const msg = await onEnableBackgroundPush?.();
                  setPushMessage(msg || '');
                }}
              >
                Enable Background Push
              </button>
            </div>
          </div>
        ) : (
          <div className="account-auth-box">
            <p className="settings-hint">
              Currently in <strong>offline browser mode</strong> (saved locally
              on this device). Sign in or create an account to sync across
              devices and isolate your personal data.
            </p>

            <div className="auth-mode-tabs">
              <button
                type="button"
                className={`settings-day-pill ${
                  authMode === 'login' ? 'is-selected' : ''
                }`}
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`settings-day-pill ${
                  authMode === 'register' ? 'is-selected' : ''
                }`}
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                }}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="auth-form">
              {authError && (
                <p className="settings-error" role="alert">
                  {authError}
                </p>
              )}

              {authMode === 'register' && (
                <label className="auth-field">
                  <span>Name (optional)</span>
                  <input
                    type="text"
                    className="settings-input"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Your name"
                  />
                </label>
              )}

              <div className="auth-grid">
                <label className="auth-field">
                  <span>Email *</span>
                  <input
                    type="email"
                    className="settings-input"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                  />
                </label>
                <label className="auth-field">
                  <span>Password (6+ chars) *</span>
                  <input
                    type="password"
                    className="settings-input"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••"
                    required
                  />
                </label>
              </div>

              <button
                type="submit"
                className="settings-btn-primary"
                disabled={authBusy}
              >
                {authBusy
                  ? 'Please wait...'
                  : authMode === 'register'
                    ? 'Create Account & Migrate Local Data'
                    : 'Sign In & Sync'}
              </button>
            </form>
          </div>
        )}

        <div className="settings-row">
          <div>
            <strong>Manual JSON Backup &amp; Recovery</strong>
            <p className="settings-hint">
              Download a full copy of your routine and history or restore from a
              backup file.
            </p>
            {backupMessage && (
              <p className="settings-success">{backupMessage}</p>
            )}
          </div>
          <div className="settings-inline-actions">
            <button
              type="button"
              className="settings-btn-secondary"
              onClick={() => {
                onExportBackup?.();
                setBackupMessage('Backup file downloaded.');
              }}
            >
              <Download size={14} aria-hidden="true" />
              <span>Export Backup</span>
            </button>
            <label className="settings-btn-secondary file-upload-btn">
              <Upload size={14} aria-hidden="true" />
              <span>Restore Backup</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleBackupFileChange}
                hidden
              />
            </label>
          </div>
        </div>
      </section>

      {/* 2. Routine Configuration */}
      <section className="settings-card" aria-labelledby="routine-settings-heading">
        <div className="settings-card-head">
          <Sparkles size={18} className="settings-card-icon" aria-hidden="true" />
          <h2 id="routine-settings-heading" className="settings-card-title">
            Routine Configuration
          </h2>
        </div>

        <div className="settings-row">
          <div>
            <label htmlFor="settings-user-name">
              <strong>Your name (optional)</strong>
            </label>
            <p className="settings-hint">
              Personalizes your Dashboard greeting.
            </p>
          </div>
          <input
            id="settings-user-name"
            type="text"
            className="settings-input"
            value={appPreferences.userName}
            onChange={(e) =>
              onUpdateAppPreferences({
                ...appPreferences,
                userName: e.target.value,
              })
            }
            placeholder="e.g., Dinesh"
          />
        </div>

        <div className="settings-row">
          <div>
            <label htmlFor="settings-shampoo-start">
              <strong>Shampoo start date</strong>
            </label>
            <p className="settings-hint">
              Used for alternate-day shampoo and Overnight Lotion calculation.
            </p>
          </div>
          <input
            id="settings-shampoo-start"
            type="date"
            className="settings-input"
            value={shampooSchedule.startDate}
            onChange={(e) => {
              const nextDate = e.target.value;
              if (/^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
                onUpdateShampooSchedule({
                  ...shampooSchedule,
                  startDate: nextDate,
                });
              }
            }}
          />
        </div>

        <div className="settings-row">
          <div>
            <label htmlFor="settings-shampoo-frequency">
              <strong>Shampoo frequency</strong>
            </label>
            <p className="settings-hint">
              Changing this updates Overnight Lotion and Dandrid Hair Lotion
              automatically.
            </p>
          </div>
          <select
            id="settings-shampoo-frequency"
            className="settings-select"
            value={mode}
            onChange={(e) =>
              onUpdateShampooSchedule({
                ...shampooSchedule,
                mode: e.target.value,
                intervalDays: 2,
              })
            }
          >
            <option value="alternate">Every alternate day</option>
            <option value="weekly">Select specific weekly days</option>
            <option value="daily">Every day</option>
          </select>
        </div>

        {mode === 'weekly' && (
          <div className="settings-weekdays-box">
            <span className="settings-hint">Choose your shampoo days:</span>
            <div className="settings-weekdays-row">
              {WEEKDAY_OPTIONS.map((day) => {
                const active = selectedWeekdays.includes(day.index);
                return (
                  <button
                    key={day.index}
                    type="button"
                    className={`settings-day-pill ${active ? 'is-selected' : ''}`}
                    onClick={() => toggleWeekday(day.index)}
                    aria-pressed={active}
                  >
                    {day.short}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="settings-row">
          <div>
            <strong>Reset routine to sample defaults</strong>
            <p className="settings-hint">
              Restores the initial 3 Daily Treatment and 4 Hair-Care sample
              tasks.
            </p>
          </div>
          {!confirmReset ? (
            <button
              type="button"
              className="settings-btn-secondary"
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset Routine</span>
            </button>
          ) : (
            <div className="settings-inline-actions">
              <button
                type="button"
                className="settings-btn-danger"
                onClick={() => {
                  onResetRoutineToDefault?.();
                  setConfirmReset(false);
                }}
              >
                Confirm Reset
              </button>
              <button
                type="button"
                className="settings-btn-secondary"
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 3. Notification & Reminder Settings */}
      <section className="settings-card" aria-labelledby="notif-settings-heading">
        <div className="settings-card-head">
          <Bell size={18} className="settings-card-icon" aria-hidden="true" />
          <h2 id="notif-settings-heading" className="settings-card-title">
            Notification &amp; Reminder Settings
          </h2>
        </div>

        <div className="settings-row">
          <div>
            <strong>Browser Notification Permission</strong>
            <p className="settings-hint">
              Status: {PERMISSION_LABELS[permissionStatus] || permissionStatus}
            </p>
          </div>
          {permissionStatus === 'default' && (
            <button
              type="button"
              className="settings-btn-primary"
              onClick={onRequestPermission}
            >
              Allow Browser Notifications
            </button>
          )}
        </div>

        <label className="settings-toggle-row">
          <div>
            <strong>Enable scheduled reminders</strong>
            <p className="settings-hint">
              Show in-app and browser alerts at your configured task times.
            </p>
          </div>
          <input
            type="checkbox"
            checked={notificationSettings.enabled}
            onChange={(e) =>
              onUpdateNotificationSettings({
                ...notificationSettings,
                enabled: e.target.checked,
              })
            }
          />
        </label>

        <label className="settings-toggle-row">
          <div>
            <strong>Play gentle chime sound for reminders</strong>
            <p className="settings-hint">
              Plays a soft tone when a reminder triggers.
            </p>
          </div>
          <input
            type="checkbox"
            checked={notificationSettings.soundEnabled}
            onChange={(e) =>
              onUpdateNotificationSettings({
                ...notificationSettings,
                soundEnabled: e.target.checked,
              })
            }
          />
        </label>

        <div className="settings-row">
          <div>
            <label htmlFor="default-snooze-select">
              <strong>Default snooze duration</strong>
            </label>
            <p className="settings-hint">
              How long a reminder waits when you press Snooze.
            </p>
          </div>
          <select
            id="default-snooze-select"
            className="settings-select"
            value={notificationSettings.defaultSnoozeMinutes}
            onChange={(e) =>
              onUpdateNotificationSettings({
                ...notificationSettings,
                defaultSnoozeMinutes: Number(e.target.value),
              })
            }
          >
            <option value={5}>5 minutes</option>
            <option value={10}>10 minutes</option>
            <option value={15}>15 minutes</option>
            <option value={30}>30 minutes</option>
          </select>
        </div>

        <div className="settings-row">
          <div>
            <strong>Test your reminder setup</strong>
            <p className="settings-hint">
              Triggers an immediate in-app banner and browser notification (if allowed).
            </p>
          </div>
          <button
            type="button"
            className="settings-btn-secondary"
            onClick={onTriggerTestReminder}
          >
            Send Test Reminder
          </button>
        </div>

        <div className="settings-limitation-box">
          <Info size={16} aria-hidden="true" />
          <div>
            <strong>About closed-browser reminders:</strong>
            <p>
              While CareCycle is open, scheduled reminders and Service Worker
              notifications run locally in your browser (with in-app alerts as a
              fallback). When signed in with VAPID keys configured on the
              backend server, CareCycle can also deliver Web Push notifications
              via the Service Worker when the tab is closed.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Timer Preferences */}
      <section className="settings-card" aria-labelledby="timer-settings-heading">
        <div className="settings-card-head">
          <Timer size={18} className="settings-card-icon" aria-hidden="true" />
          <h2 id="timer-settings-heading" className="settings-card-title">
            Timer Preferences
          </h2>
        </div>

        <form onSubmit={handleSaveDefaultTimer} className="settings-timer-form">
          <div className="settings-row">
            <div>
              <strong>Default timer duration for new tasks</strong>
              <p className="settings-hint">
                User preference only (not a medical guideline).
              </p>
            </div>

            <div className="settings-timer-inputs">
              <label className="timer-num-field">
                <span>Min</span>
                <input
                  type="number"
                  min="0"
                  max="180"
                  value={defaultMins}
                  onChange={(e) => setDefaultMins(e.target.value)}
                  aria-label="Default timer minutes"
                />
              </label>
              <label className="timer-num-field">
                <span>Sec</span>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={defaultSecs}
                  onChange={(e) => setDefaultSecs(e.target.value)}
                  aria-label="Default timer seconds"
                />
              </label>
              <button type="submit" className="settings-btn-primary">
                Save Default
              </button>
            </div>
          </div>

          {timerError && <p className="settings-error">{timerError}</p>}
          {timerSavedMsg && <p className="settings-success">{timerSavedMsg}</p>}
        </form>

        <div className="settings-row">
          <div>
            <strong>Apply default duration to all lotion timers</strong>
            <p className="settings-hint">
              Updates all tasks that currently have a timer enabled.
            </p>
          </div>
          <button
            type="button"
            className="settings-btn-secondary"
            onClick={() => {
              const mins = Math.max(0, Number(defaultMins) || 0);
              const secs = Math.max(0, Math.min(59, Number(defaultSecs) || 0));
              const total = mins * 60 + secs;
              if (total <= 0) {
                setTimerError('Default timer duration must be at least 1 second.');
                return;
              }
              onUpdateAppPreferences({
                ...appPreferences,
                defaultTimerSeconds: total,
              });
              onApplyDefaultTimerToAll?.(total);
              setTimerError('');
              setTimerSavedMsg('Applied default duration to all lotion timers.');
            }}
          >
            Apply to All Timers
          </button>
        </div>

        <label className="settings-toggle-row">
          <div>
            <strong>Play chime when a lotion timer reaches 00:00</strong>
            <p className="settings-hint">
              Plays a sound alert alongside the in-card finished banner.
            </p>
          </div>
          <input
            type="checkbox"
            checked={appPreferences.timerSoundEnabled}
            onChange={(e) =>
              onUpdateAppPreferences({
                ...appPreferences,
                timerSoundEnabled: e.target.checked,
              })
            }
          />
        </label>
      </section>
    </div>
  );
}

export default SettingsPage;

import { Bell, AlarmClock, CheckCircle2, X } from 'lucide-react';
import './ReminderBanner.css';

function ReminderBanner({
  permissionStatus,
  notificationSettings,
  onRequestPermission,
  onDismissPermissionPrompt,
  activeReminders,
  defaultSnoozeMinutes,
  onCompleteTask,
  onSnoozeReminder,
  onDismissReminder,
  tasks,
}) {
  const showPermissionPrompt =
    notificationSettings.enabled &&
    permissionStatus === 'default' &&
    !notificationSettings.permissionDismissed;

  return (
    <div className="reminder-stack" aria-live="polite">
      {showPermissionPrompt && (
        <div className="permission-banner" role="region" aria-label="Notification permission">
          <div className="permission-banner-text">
            <Bell size={18} className="permission-icon" aria-hidden="true" />
            <div>
              <strong>Enable CareCycle reminders</strong>
              <p>
                Allow browser notifications so reminders pop up while CareCycle
                is open. In-app reminders always remain active as a fallback.
              </p>
            </div>
          </div>

          <div className="permission-banner-actions">
            <button
              type="button"
              className="reminder-btn-primary"
              onClick={onRequestPermission}
            >
              Allow Notifications
            </button>
            <button
              type="button"
              className="reminder-btn-ghost"
              onClick={onDismissPermissionPrompt}
            >
              Not now
            </button>
          </div>
        </div>
      )}

      {activeReminders.map((reminder) => {
        const matchedTask = tasks.find((t) => t.id === reminder.taskId);
        return (
          <div
            key={reminder.id}
            className="inapp-reminder-toast"
            role="alert"
            aria-label={`Reminder for ${reminder.taskName}`}
          >
            <div className="toast-main">
              <Bell size={18} className="toast-icon" aria-hidden="true" />
              <div>
                <strong className="toast-title">
                  Reminder: {reminder.taskName}
                </strong>
                <p className="toast-subtitle">
                  {reminder.timeLabel} ({reminder.scheduledTime})
                  {reminder.isSnoozedReminder ? ' · Snoozed reminder' : ''}
                </p>
              </div>
            </div>

            <div className="toast-actions">
              {!reminder.isTest && matchedTask && (
                <>
                  <button
                    type="button"
                    className="reminder-btn-primary"
                    onClick={() => {
                      onCompleteTask?.(matchedTask.id);
                      onDismissReminder(reminder.id);
                    }}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>Mark Done</span>
                  </button>
                  <button
                    type="button"
                    className="reminder-btn-secondary"
                    onClick={() => onSnoozeReminder?.(matchedTask)}
                  >
                    <AlarmClock size={14} aria-hidden="true" />
                    <span>Snooze {defaultSnoozeMinutes}m</span>
                  </button>
                </>
              )}
              <button
                type="button"
                className="reminder-btn-ghost"
                onClick={() => onDismissReminder(reminder.id)}
                aria-label={`Dismiss reminder for ${reminder.taskName}`}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default ReminderBanner;


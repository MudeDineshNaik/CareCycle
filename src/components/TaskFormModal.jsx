import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { WEEKDAY_OPTIONS, formatScheduleLabel } from '../utils/taskHelpers.js';
import { ALL_DAYS } from '../data/initialRoutine.js';
import './TaskFormModal.css';

const CATEGORIES = ['Daily Treatment', 'Hair Care'];

function buildInitialForm(initialTask, defaultTimerSeconds = 300) {
  if (!initialTask) {
    const safeDefault = Math.max(1, Number(defaultTimerSeconds) || 300);
    return {
      name: '',
      category: 'Daily Treatment',
      recurrence: 'daily',
      daysOfWeek: [1, 3, 5],
      time: '09:00',
      timeLabel: '',
      instructions: '',
      enabled: true,
      hasTimer: false,
      timerMinutes: Math.floor(safeDefault / 60),
      timerSeconds: safeDefault % 60,
    };
  }

  const totalSec = Number(initialTask.timerDurationSeconds) || 0;
  const defaultSec =
    totalSec > 0 ? totalSec : Math.max(1, Number(defaultTimerSeconds) || 300);

  return {
    name: initialTask.name || '',
    category: initialTask.category || 'Daily Treatment',
    recurrence: initialTask.recurrence || 'daily',
    daysOfWeek: Array.isArray(initialTask.daysOfWeek)
      ? initialTask.daysOfWeek
      : ALL_DAYS,
    time: initialTask.time || '09:00',
    timeLabel: initialTask.timeLabel || '',
    instructions: initialTask.instructions || '',
    enabled: initialTask.enabled !== false,
    hasTimer: Boolean(initialTask.hasTimer),
    timerMinutes: Math.floor(defaultSec / 60),
    timerSeconds: defaultSec % 60,
  };
}

// Reusable modal form for creating a new task or editing an existing task
function TaskFormModal({
  isOpen,
  initialTask,
  defaultTimerSeconds = 300,
  onClose,
  onSave,
}) {
  const [form, setForm] = useState(() =>
    buildInitialForm(initialTask, defaultTimerSeconds)
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialForm(initialTask, defaultTimerSeconds));
      setError('');
    }
  }, [isOpen, initialTask, defaultTimerSeconds]);

  if (!isOpen) return null;

  const isEditing = Boolean(initialTask);

  const toggleDay = (dayIndex) => {
    setForm((prev) => {
      const exists = prev.daysOfWeek.includes(dayIndex);
      const nextDays = exists
        ? prev.daysOfWeek.filter((d) => d !== dayIndex)
        : [...prev.daysOfWeek, dayIndex];
      return { ...prev, daysOfWeek: nextDays };
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setError('Please enter a product or task name.');
      return;
    }

    if (!form.time) {
      setError('Please choose a reminder time.');
      return;
    }

    if (
      (form.recurrence === 'weekly' || form.recurrence === 'custom') &&
      form.daysOfWeek.length === 0
    ) {
      setError('Please select at least one day of the week.');
      return;
    }

    const mins = Math.max(0, Number(form.timerMinutes) || 0);
    const secs = Math.max(0, Math.min(59, Number(form.timerSeconds) || 0));
    const totalTimerSeconds = form.hasTimer ? mins * 60 + secs : 0;

    if (form.hasTimer && totalTimerSeconds <= 0) {
      setError('Timer duration must be at least 1 second.');
      return;
    }

    const daysOfWeek = form.recurrence === 'daily' ? ALL_DAYS : form.daysOfWeek;
    const scheduleLabel =
      initialTask?.scheduleType === 'conditional' && form.recurrence === 'custom'
        ? initialTask.scheduleLabel
        : formatScheduleLabel(form.recurrence, daysOfWeek);

    onSave({
      ...(initialTask || {}),
      name: trimmedName,
      category: form.category,
      recurrence: form.recurrence,
      daysOfWeek,
      scheduleType:
        initialTask?.scheduleType === 'conditional'
          ? 'conditional'
          : form.recurrence,
      scheduleLabel,
      time: form.time,
      timeLabel: form.timeLabel.trim() || 'Scheduled time',
      instructions: form.instructions.trim(),
      enabled: form.enabled,
      hasTimer: form.hasTimer,
      timerDurationSeconds: totalTimerSeconds,
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="task-modal-title" className="modal-title">
            {isEditing ? 'Edit Task' : 'Add New Task'}
          </h2>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close form"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="task-form" noValidate>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          <div className="form-field">
            <label htmlFor="task-name-input">Product / Task Name *</label>
            <input
              id="task-name-input"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Night Cream or Vitamin Tablet"
              required
            />
          </div>

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="task-category-select">Category</label>
              <select
                id="task-category-select"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="task-recurrence-select">Recurrence</label>
              <select
                id="task-recurrence-select"
                value={form.recurrence}
                onChange={(e) =>
                  setForm({ ...form, recurrence: e.target.value })
                }
              >
                <option value="daily">Daily (Every day)</option>
                <option value="weekly">Weekly (Pick days)</option>
                <option value="custom">Custom</option>
              </select>
            </div>
          </div>

          {(form.recurrence === 'weekly' || form.recurrence === 'custom') && (
            <div className="form-field">
              <span className="field-label">Select Days</span>
              <div className="weekday-picker" role="group" aria-label="Select days">
                {WEEKDAY_OPTIONS.map((day) => {
                  const selected = form.daysOfWeek.includes(day.index);
                  return (
                    <button
                      key={day.index}
                      type="button"
                      className={`weekday-pill ${selected ? 'is-selected' : ''}`}
                      onClick={() => toggleDay(day.index)}
                      aria-pressed={selected}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="form-row-2">
            <div className="form-field">
              <label htmlFor="task-time-input">Reminder Time *</label>
              <input
                id="task-time-input"
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="task-timelabel-input">Time Note (optional)</label>
              <input
                id="task-timelabel-input"
                type="text"
                value={form.timeLabel}
                onChange={(e) =>
                  setForm({ ...form, timeLabel: e.target.value })
                }
                placeholder="e.g., Morning after breakfast"
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="task-instructions-input">Instructions</label>
            <textarea
              id="task-instructions-input"
              rows={2}
              value={form.instructions}
              onChange={(e) =>
                setForm({ ...form, instructions: e.target.value })
              }
              placeholder="Add your own short reminder instructions..."
            />
          </div>

          <div className="form-toggles">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) =>
                  setForm({ ...form, enabled: e.target.checked })
                }
              />
              <span>Task enabled (show in active routine)</span>
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.hasTimer}
                onChange={(e) =>
                  setForm({ ...form, hasTimer: e.target.checked })
                }
              />
              <span>Include mini adjustable timer</span>
            </label>
          </div>

          {form.hasTimer && (
            <div className="timer-config-box">
              <span className="field-label">Timer Duration</span>
              <div className="form-row-2">
                <div className="form-field">
                  <label htmlFor="task-timer-mins">Minutes</label>
                  <input
                    id="task-timer-mins"
                    type="number"
                    min="0"
                    max="180"
                    value={form.timerMinutes}
                    onChange={(e) =>
                      setForm({ ...form, timerMinutes: e.target.value })
                    }
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="task-timer-secs">Seconds</label>
                  <input
                    id="task-timer-secs"
                    type="number"
                    min="0"
                    max="59"
                    value={form.timerSeconds}
                    onChange={(e) =>
                      setForm({ ...form, timerSeconds: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>
          )}

          <div className="modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {isEditing ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default TaskFormModal;


import {
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
  Pencil,
  AlarmClock,
  Info,
} from 'lucide-react';
import MiniTimer from './MiniTimer.jsx';
import './TaskCard.css';

const STATUS_CONFIG = {
  completed: {
    label: 'Completed',
    className: 'status-completed',
    Icon: CheckCircle2,
  },
  pending: {
    label: 'Pending',
    className: 'status-pending',
    Icon: Circle,
  },
  upcoming: {
    label: 'Upcoming',
    className: 'status-upcoming',
    Icon: Clock,
  },
  missed: {
    label: 'Missed',
    className: 'status-missed',
    Icon: AlertCircle,
  },
};

function formatTimeFromTimestamp(input) {
  if (!input) return '';
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function TaskCard({
  task,
  timerState,
  timerControls,
  snoozeUntilMs,
  defaultSnoozeMinutes = 10,
  disableCompletion = false,
  onEditTask,
  onToggleComplete,
  onSnoozeTask,
  onClearSnooze,
}) {
  const statusInfo = STATUS_CONFIG[task.status] || STATUS_CONFIG.pending;
  const StatusIcon = statusInfo.Icon;
  const completedTimeStr =
    task.status === 'completed' ? formatTimeFromTimestamp(task.completedAt) : '';
  const isSnoozed = Boolean(snoozeUntilMs && snoozeUntilMs > Date.now());
  const snoozeTimeStr = isSnoozed ? formatTimeFromTimestamp(snoozeUntilMs) : '';

  return (
    <article
      className={`task-card ${statusInfo.className}`}
      aria-label={`${task.name} task card`}
    >
      <div className="task-card-top">
        <div className="task-card-heading">
          <div className="task-badges">
            <span className="task-category-badge">{task.category}</span>
            <span className={`task-status-badge ${statusInfo.className}`}>
              <StatusIcon size={13} aria-hidden="true" />
              <span>{statusInfo.label}</span>
            </span>
          </div>
          <h3 className="task-name">{task.name}</h3>
        </div>

        <button
          type="button"
          className={`task-check-btn ${
            task.status === 'completed' ? 'is-checked' : ''
          }`}
          disabled={disableCompletion}
          onClick={() => onToggleComplete?.(task.id)}
          aria-label={`Mark ${task.name} as completed`}
          aria-pressed={task.status === 'completed'}
          title={
            disableCompletion
              ? 'Previewing a future date (cannot mark completed yet)'
              : task.status === 'completed'
                ? 'Completed (click to undo)'
                : 'Mark as completed'
          }
        >
          <CheckCircle2 size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="task-time-row">
        <Clock size={14} aria-hidden="true" />
        <span>
          <strong>{task.timeLabel}</strong> ({task.time}) · {task.scheduleLabel}
        </span>
      </div>

      {task.instructions && (
        <p className="task-instructions">{task.instructions}</p>
      )}

      {completedTimeStr && (
        <p className="task-completed-at">Completed at {completedTimeStr}</p>
      )}

      {isSnoozed && (
        <div className="task-snooze-note">
          <AlarmClock size={14} aria-hidden="true" />
          <span>Snoozed until {snoozeTimeStr}</span>
          <button
            type="button"
            className="snooze-clear-btn"
            onClick={() => onClearSnooze?.(task.id)}
          >
            Clear
          </button>
        </div>
      )}

      {task.conditionalReason && (
        <div className="task-reason">
          <Info size={14} aria-hidden="true" />
          <span>{task.conditionalReason}</span>
        </div>
      )}

      {/* Independent mini adjustable timer for lotion tasks */}
      {task.hasTimer && timerState && timerControls && (
        <MiniTimer
          task={task}
          timerState={timerState}
          onStart={() => timerControls.startTimer(task)}
          onPause={() => timerControls.pauseTimer(task.id)}
          onResume={() => timerControls.resumeTimer(task.id)}
          onReset={() => timerControls.resetTimer(task)}
          onAdjustDuration={(secs) =>
            timerControls.adjustDuration(task.id, secs)
          }
        />
      )}

      <div className="task-card-actions">
        <button
          type="button"
          className="task-action-btn"
          onClick={() => onEditTask?.(task)}
        >
          <Pencil size={14} aria-hidden="true" />
          <span>Edit</span>
        </button>
        {task.status !== 'completed' && (
          <button
            type="button"
            className="task-action-btn"
            onClick={() => onSnoozeTask?.(task)}
          >
            <AlarmClock size={14} aria-hidden="true" />
            <span>Snooze {defaultSnoozeMinutes}m</span>
          </button>
        )}
      </div>
    </article>
  );
}

export default TaskCard;

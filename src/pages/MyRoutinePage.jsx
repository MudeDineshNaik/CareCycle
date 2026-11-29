import { useState } from 'react';
import { Plus, Pencil, Trash2, Clock, Timer } from 'lucide-react';
import { isEntryCompleted } from '../utils/completionStats.js';
import './MyRoutinePage.css';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'completed', label: 'Completed' },
  { id: 'disabled', label: 'Disabled' },
];

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function MyRoutinePage({
  tasks,
  todayCompletions = {},
  onOpenAddModal,
  onOpenEditModal,
  onToggleEnabled,
  onDeleteTask,
}) {
  const [filter, setFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const filteredTasks = tasks.filter((task) => {
    const isCompletedToday = isEntryCompleted(todayCompletions[task.id]);
    if (filter === 'disabled') return !task.enabled;
    if (filter === 'completed') return task.enabled && isCompletedToday;
    if (filter === 'pending') {
      return task.enabled && !isCompletedToday;
    }
    return true;
  });

  return (
    <div className="routine-page">
      <div className="routine-header">
        <div>
          <h1 className="routine-title">My Routine</h1>
          <p className="routine-subtitle">
            Add, edit, enable or disable, and customize reminder times and
            timers for your products.
          </p>
        </div>

        <button
          type="button"
          className="routine-add-btn"
          onClick={onOpenAddModal}
        >
          <Plus size={18} aria-hidden="true" />
          <span>Add Task</span>
        </button>
      </div>

      <div className="routine-filters" role="tablist" aria-label="Filter tasks">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            className={`filter-pill ${filter === tab.id ? 'is-active' : ''}`}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredTasks.length === 0 ? (
        <div className="routine-empty">
          <p>No tasks match the &ldquo;{filter}&rdquo; filter.</p>
        </div>
      ) : (
        <div className="routine-list">
          {filteredTasks.map((task) => {
            const isConfirmingDelete = confirmDeleteId === task.id;
            return (
              <article
                key={task.id}
                className={`routine-item-card ${
                  !task.enabled ? 'is-disabled' : ''
                }`}
                aria-label={`${task.name} routine item`}
              >
                <div className="routine-item-main">
                  <div className="routine-item-badges">
                    <span className="routine-badge">{task.category}</span>
                    {!task.enabled && (
                      <span className="routine-badge is-off">Disabled</span>
                    )}
                    {task.hasTimer && (
                      <span className="routine-badge is-timer">
                        <Timer size={12} aria-hidden="true" />
                        <span>{formatDuration(task.timerDurationSeconds)}</span>
                      </span>
                    )}
                  </div>

                  <h2 className="routine-item-name">{task.name}</h2>

                  <p className="routine-item-meta">
                    <Clock size={14} aria-hidden="true" />
                    <span>
                      <strong>{task.time}</strong> ({task.timeLabel}) ·{' '}
                      {task.scheduleLabel}
                    </span>
                  </p>

                  {task.instructions && (
                    <p className="routine-item-instructions">
                      {task.instructions}
                    </p>
                  )}
                </div>

                <div className="routine-item-controls">
                  <label className="enable-toggle">
                    <input
                      type="checkbox"
                      checked={task.enabled}
                      onChange={() => onToggleEnabled(task.id)}
                      aria-label={`Enable ${task.name}`}
                    />
                    <span>{task.enabled ? 'Enabled' : 'Disabled'}</span>
                  </label>

                  <div className="routine-item-buttons">
                    <button
                      type="button"
                      className="routine-btn"
                      onClick={() => onOpenEditModal(task)}
                      aria-label={`Edit ${task.name}`}
                    >
                      <Pencil size={14} aria-hidden="true" />
                      <span>Edit</span>
                    </button>

                    {!isConfirmingDelete ? (
                      <button
                        type="button"
                        className="routine-btn is-danger"
                        onClick={() => setConfirmDeleteId(task.id)}
                        aria-label={`Delete ${task.name}`}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    ) : (
                      <div className="delete-confirm-group">
                        <button
                          type="button"
                          className="routine-btn is-danger-solid"
                          onClick={() => {
                            onDeleteTask(task.id);
                            setConfirmDeleteId(null);
                          }}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="routine-btn"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default MyRoutinePage;

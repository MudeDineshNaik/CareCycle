import { Sparkles, Pill, Clock, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import DashboardHeader from '../components/DashboardHeader.jsx';
import TaskCard from '../components/TaskCard.jsx';
import { getScheduledTasksForDate } from '../utils/routineScheduler.js';
import { calculateDayProgress } from '../utils/completionStats.js';
import { toIsoDate, formatShortDate } from '../utils/shampooSchedule.js';
import './DashboardPage.css';

// Computes the next upcoming or pending reminder string from today's tasks and active snoozes
function getNextReminderText(tasks, snoozesByTask = {}, targetIso = '') {
  const candidates = tasks
    .filter((t) => t.enabled && (t.status === 'pending' || t.status === 'upcoming'))
    .map((task) => {
      const snooze = snoozesByTask[task.id];
      if (snooze && snooze.dateIso === targetIso && snooze.untilMs > Date.now()) {
        const snoozeDate = new Date(snooze.untilMs);
        const hhmm = `${String(snoozeDate.getHours()).padStart(2, '0')}:${String(
          snoozeDate.getMinutes()
        ).padStart(2, '0')}`;
        return { name: `${task.name} (snoozed)`, time: hhmm };
      }
      return { name: task.name, time: task.time };
    })
    .sort((a, b) => a.time.localeCompare(b.time));

  if (candidates.length === 0) {
    return 'No pending reminders today';
  }

  return `${candidates[0].time} · ${candidates[0].name}`;
}

function DashboardPage({
  tasks,
  currentDate = new Date(),
  selectedDate = currentDate,
  onSelectDate,
  shampooSchedule,
  onUpdateShampooSchedule,
  userName = '',
  completionsByDate = {},
  onToggleComplete,
  onEditTask,
  timerControls,
  snoozesByTask = {},
  defaultSnoozeMinutes = 10,
  onSnoozeTask,
  onClearSnooze,
}) {
  const { scheduledTasks, meta } = getScheduledTasksForDate({
    tasks,
    shampooSchedule,
    targetDate: selectedDate,
    completionsByDate,
    now: currentDate,
  });

  const selectedIso = toIsoDate(selectedDate);
  const todayIso = toIsoDate(currentDate);
  const isPreviewingOtherDay = selectedIso !== todayIso;
  const isFuturePreview = selectedIso > todayIso;

  const dailyTreatmentTasks = scheduledTasks.filter(
    (task) => task.category === 'Daily Treatment'
  );
  const hairCareTasks = scheduledTasks.filter(
    (task) => task.category === 'Hair Care'
  );

  const upcomingTasks = scheduledTasks.filter((t) => t.status === 'upcoming');
  const missedTasks = scheduledTasks.filter((t) => t.status === 'missed');
  const completedTasks = scheduledTasks.filter((t) => t.status === 'completed');

  const progress = calculateDayProgress(scheduledTasks);
  const statusCounts = {
    completed: progress.completedCount,
    pending: progress.pendingCount,
    upcoming: progress.upcomingCount,
    missed: progress.missedCount,
  };

  const nextReminderText = getNextReminderText(
    scheduledTasks,
    snoozesByTask,
    selectedIso
  );

  const getTaskSnoozeUntil = (taskId) => {
    const record = snoozesByTask[taskId];
    if (!record || record.dateIso !== selectedIso) return null;
    return record.untilMs;
  };

  return (
    <div className="dashboard-page">
      <DashboardHeader
        currentDate={currentDate}
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        shampooSchedule={shampooSchedule}
        onUpdateShampooSchedule={onUpdateShampooSchedule}
        userName={userName}
        completionPercentage={progress.completionPercentage}
        completedCount={progress.completedCount}
        totalCount={progress.totalCount}
        nextReminderText={nextReminderText}
        statusCounts={statusCounts}
      />

      {isPreviewingOtherDay && (
        <div className="preview-banner" role="status">
          <Info size={16} aria-hidden="true" />
          <span>
            Viewing schedule for <strong>{formatShortDate(selectedDate)}</strong>.
          </span>
          <button
            type="button"
            className="preview-back-btn"
            onClick={() => onSelectDate?.(currentDate)}
          >
            Back to Today
          </button>
        </div>
      )}

      <div className="dashboard-grid">
        {/* Main Checklist Column */}
        <div className="dashboard-checklists">
          <section className="checklist-section" aria-labelledby="daily-treatment-heading">
            <div className="section-header">
              <div className="section-title-group">
                <Pill size={18} className="section-icon" aria-hidden="true" />
                <h2 id="daily-treatment-heading" className="section-title">
                  Daily Treatment Checklist
                </h2>
              </div>
              <span className="section-count">
                {dailyTreatmentTasks.length} items
              </span>
            </div>

            {dailyTreatmentTasks.length === 0 ? (
              <p className="checklist-empty">
                No Daily Treatment tasks scheduled for this date.
              </p>
            ) : (
              <div className="task-list">
                {dailyTreatmentTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    timerState={timerControls?.getTimerForTask(task)}
                    timerControls={timerControls}
                    snoozeUntilMs={getTaskSnoozeUntil(task.id)}
                    defaultSnoozeMinutes={defaultSnoozeMinutes}
                    disableCompletion={isFuturePreview}
                    onEditTask={onEditTask}
                    onToggleComplete={(id) => onToggleComplete?.(id, selectedDate)}
                    onSnoozeTask={onSnoozeTask}
                    onClearSnooze={onClearSnooze}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="checklist-section" aria-labelledby="hair-care-heading">
            <div className="section-header">
              <div className="section-title-group">
                <Sparkles size={18} className="section-icon" aria-hidden="true" />
                <h2 id="hair-care-heading" className="section-title">
                  Hair-Care Checklist
                </h2>
              </div>
              <span className="section-count">{hairCareTasks.length} items</span>
            </div>

            {meta.isTodayShampooDay && !meta.isShampooCompletedToday && (
              <div className="schedule-rule-hint">
                <Info size={15} aria-hidden="true" />
                <span>
                  <strong>Dandrid Hair Lotion</strong> stays hidden until you
                  mark today&apos;s <strong>Shampoo</strong> completed.
                </span>
              </div>
            )}

            {!meta.isTodayShampooDay && !meta.isTomorrowShampooDay && (
              <div className="schedule-rule-hint">
                <Info size={15} aria-hidden="true" />
                <span>
                  Today is a normal hair-care day (Shampoo, Overnight Lotion,
                  and Dandrid Hair Lotion are not scheduled).
                </span>
              </div>
            )}

            <div className="task-list">
              {hairCareTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  timerState={timerControls?.getTimerForTask(task)}
                  timerControls={timerControls}
                  snoozeUntilMs={getTaskSnoozeUntil(task.id)}
                  defaultSnoozeMinutes={defaultSnoozeMinutes}
                  disableCompletion={isFuturePreview}
                  onEditTask={onEditTask}
                  onToggleComplete={(id) => onToggleComplete?.(id, selectedDate)}
                  onSnoozeTask={onSnoozeTask}
                  onClearSnooze={onClearSnooze}
                />
              ))}
            </div>
          </section>
        </div>

        {/* Side Status Overview Column */}
        <aside className="dashboard-overview" aria-label="Task status buckets">
          <section className="bucket-card" aria-labelledby="upcoming-heading">
            <div className="bucket-header">
              <Clock size={16} className="bucket-icon-upcoming" aria-hidden="true" />
              <h2 id="upcoming-heading" className="bucket-title">
                Upcoming Tasks
              </h2>
              <span className="bucket-badge">{upcomingTasks.length}</span>
            </div>
            {upcomingTasks.length === 0 ? (
              <p className="bucket-empty">No upcoming tasks remaining.</p>
            ) : (
              <ul className="bucket-list">
                {upcomingTasks.map((task) => (
                  <li key={task.id} className="bucket-item">
                    <span className="bucket-item-name">{task.name}</span>
                    <span className="bucket-item-time">{task.time}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bucket-card" aria-labelledby="missed-heading">
            <div className="bucket-header">
              <AlertCircle size={16} className="bucket-icon-missed" aria-hidden="true" />
              <h2 id="missed-heading" className="bucket-title">
                Missed Tasks
              </h2>
              <span className="bucket-badge">{missedTasks.length}</span>
            </div>
            {missedTasks.length === 0 ? (
              <p className="bucket-empty">No missed tasks today.</p>
            ) : (
              <ul className="bucket-list">
                {missedTasks.map((task) => (
                  <li key={task.id} className="bucket-item">
                    <span className="bucket-item-name">{task.name}</span>
                    <span className="bucket-item-time">{task.time}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bucket-card" aria-labelledby="completed-heading">
            <div className="bucket-header">
              <CheckCircle2 size={16} className="bucket-icon-completed" aria-hidden="true" />
              <h2 id="completed-heading" className="bucket-title">
                Completed Tasks
              </h2>
              <span className="bucket-badge">{completedTasks.length}</span>
            </div>
            {completedTasks.length === 0 ? (
              <p className="bucket-empty">No tasks completed yet today.</p>
            ) : (
              <ul className="bucket-list">
                {completedTasks.map((task) => (
                  <li key={task.id} className="bucket-item">
                    <span className="bucket-item-name">{task.name}</span>
                    <span className="bucket-item-time">{task.time}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

export default DashboardPage;

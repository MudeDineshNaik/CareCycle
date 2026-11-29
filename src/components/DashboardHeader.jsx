import { Bell, Calendar } from 'lucide-react';
import WeeklyDateStrip from './WeeklyDateStrip.jsx';
import './DashboardHeader.css';

// Returns a friendly greeting based on the local hour of the day
function getGreeting(date) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

// Formats a Date into a readable string like "Sunday, Nov 29, 2026"
function formatCurrentDate(date) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function DashboardHeader({
  currentDate,
  selectedDate,
  onSelectDate,
  shampooSchedule,
  onUpdateShampooSchedule,
  userName = '',
  completionPercentage,
  completedCount,
  totalCount,
  nextReminderText,
  statusCounts,
}) {
  const baseGreeting = getGreeting(currentDate);
  const trimmedName = (userName || '').trim();
  const greeting = trimmedName ? `${baseGreeting}, ${trimmedName}` : baseGreeting;
  const formattedDate = formatCurrentDate(selectedDate || currentDate);

  return (
    <section className="dashboard-header" aria-label="Daily overview">
      <div className="dashboard-header-top">
        <div>
          <p className="dashboard-date">
            <Calendar size={15} aria-hidden="true" />
            <span>{formattedDate}</span>
          </p>
          <h1 className="dashboard-greeting">{greeting}!</h1>
          <p className="dashboard-subtitle">
            Here is your personal treatment and hair-care plan for today.
          </p>
        </div>

        <div className="next-reminder-box">
          <span className="next-reminder-icon" aria-hidden="true">
            <Bell size={18} />
          </span>
          <div>
            <span className="next-reminder-label">Next reminder</span>
            <strong className="next-reminder-time">{nextReminderText}</strong>
          </div>
        </div>
      </div>

      {/* Unique weekly date strip with current-date arrow and shampoo-day circles */}
      <WeeklyDateStrip
        currentDate={currentDate}
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        shampooSchedule={shampooSchedule}
        onUpdateShampooSchedule={onUpdateShampooSchedule}
      />

      {/* Progress summary card */}
      <div className="progress-panel">
        <div className="progress-meta">
          <div>
            <span className="progress-title">Today&apos;s Completion</span>
            <span className="progress-fraction">
              {completedCount} of {totalCount} tasks completed
            </span>
          </div>
          <span className="progress-percent">{completionPercentage}%</span>
        </div>

        <div
          className="progress-track"
          role="progressbar"
          aria-label="Today's completion percentage"
          aria-valuenow={completionPercentage}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="progress-fill"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>

        <div className="status-pills-row">
          <span className="summary-pill is-completed">
            Completed: {statusCounts.completed}
          </span>
          <span className="summary-pill is-pending">
            Pending: {statusCounts.pending}
          </span>
          <span className="summary-pill is-upcoming">
            Upcoming: {statusCounts.upcoming}
          </span>
          <span className="summary-pill is-missed">
            Missed: {statusCounts.missed}
          </span>
        </div>
      </div>
    </section>
  );
}

export default DashboardHeader;


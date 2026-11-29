import { useState } from 'react';
import {
  Flame,
  TrendingUp,
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  BarChart3,
} from 'lucide-react';
import {
  calculateWeeklyStats,
  calculateMonthlyStats,
  calculateStreaks,
  buildMonthCalendar,
} from '../utils/historyAnalytics.js';
import { toIsoDate, parseIsoDate } from '../utils/shampooSchedule.js';
import './HistoryPage.css';

const CALENDAR_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatReadableDate(isoDate) {
  const d = parseIsoDate(isoDate);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getCellToneClass(record) {
  if (!record || record.totalTasks === 0) return 'tone-none';
  if (record.completionPercentage === 100) return 'tone-full';
  if (record.completedCount > 0) return 'tone-partial';
  if (record.missedCount > 0) return 'tone-missed';
  return 'tone-none';
}

function HistoryPage({
  historyByDate = {},
  currentDate = new Date(),
  shampooSchedule,
}) {
  const [viewedMonth, setViewedMonth] = useState(
    () => new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
  );
  const [selectedIso, setSelectedIso] = useState(() => toIsoDate(currentDate));

  const weeklyStats = calculateWeeklyStats(historyByDate, currentDate);
  const monthlyStats = calculateMonthlyStats(historyByDate, viewedMonth);
  const streaks = calculateStreaks(historyByDate, currentDate);

  const calendarCells = buildMonthCalendar(
    viewedMonth,
    historyByDate,
    shampooSchedule,
    currentDate
  );

  const monthLabel = viewedMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const selectedRecord = historyByDate[selectedIso] || null;

  // Chronological list of real recorded days (newest first)
  const recordedDays = Object.values(historyByDate)
    .filter((rec) => rec && rec.date)
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalCompletedAcrossHistory = recordedDays.reduce(
    (sum, r) => sum + (r.completedCount || 0),
    0
  );
  const totalMissedAcrossHistory = recordedDays.reduce(
    (sum, r) => sum + (r.missedCount || 0),
    0
  );

  const goPrevMonth = () => {
    setViewedMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
  };

  const goNextMonth = () => {
    setViewedMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
  };

  return (
    <div className="history-page">
      <div className="history-header">
        <div>
          <h1 className="history-title">History &amp; Progress</h1>
          <p className="history-subtitle">
            Real completion records from the days you have tracked in CareCycle.
          </p>
        </div>
      </div>

      {/* Top Analytics Summary Cards */}
      <section className="analytics-grid" aria-label="Completion statistics">
        <div className="stat-card">
          <div className="stat-icon is-green" aria-hidden="true">
            <TrendingUp size={18} />
          </div>
          <div>
            <span className="stat-label">Weekly Completion</span>
            <strong className="stat-value" data-testid="weekly-completion">
              {weeklyStats.percentage}%
            </strong>
            <span className="stat-meta">
              {weeklyStats.totalCompleted} of {weeklyStats.totalScheduled} tasks (
              {weeklyStats.trackedDays}d tracked)
            </span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon is-blue" aria-hidden="true">
            <CalendarDays size={18} />
          </div>
          <div>
            <span className="stat-label">Monthly Completion</span>
            <strong className="stat-value" data-testid="monthly-completion">
              {monthlyStats.percentage}%
            </strong>
            <span className="stat-meta">
              {monthlyStats.totalCompleted} of {monthlyStats.totalScheduled}{' '}
              tasks ({monthlyStats.trackedDays}d tracked)
            </span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon is-amber" aria-hidden="true">
            <Flame size={18} />
          </div>
          <div>
            <span className="stat-label">Current Streak</span>
            <strong className="stat-value" data-testid="streak-counter">
              {streaks.currentStreak}{' '}
              {streaks.currentStreak === 1 ? 'day' : 'days'}
            </strong>
            <span className="stat-meta">
              Best streak: {streaks.bestStreak}{' '}
              {streaks.bestStreak === 1 ? 'day' : 'days'}
            </span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon is-red" aria-hidden="true">
            <CheckCircle2 size={18} />
          </div>
          <div>
            <span className="stat-label">Recorded Tasks</span>
            <strong className="stat-value" data-testid="recorded-totals">
              {totalCompletedAcrossHistory} done
            </strong>
            <span className="stat-meta">
              {totalMissedAcrossHistory} missed across {recordedDays.length}{' '}
              tracked {recordedDays.length === 1 ? 'day' : 'days'}
            </span>
          </div>
        </div>
      </section>

      {/* Simple 7-day Completion Chart */}
      <section className="history-card" aria-labelledby="weekly-chart-heading">
        <div className="history-card-head">
          <BarChart3 size={18} className="history-card-icon" aria-hidden="true" />
          <h2 id="weekly-chart-heading" className="history-card-title">
            Last 7 Days Completion Chart
          </h2>
        </div>

        <div className="weekly-bar-chart" role="img" aria-label="7-day completion bar chart">
          {weeklyStats.dailyBars.map((bar) => (
            <div key={bar.isoDate} className="chart-col">
              <span className="chart-percent">
                {bar.percentage === null ? '—' : `${bar.percentage}%`}
              </span>
              <div className="chart-bar-track">
                {bar.percentage !== null ? (
                  <div
                    className="chart-bar-fill"
                    style={{ height: `${bar.percentage}%` }}
                  />
                ) : (
                  <div className="chart-bar-empty" />
                )}
              </div>
              <span className="chart-day-label">
                {bar.label} {bar.dateNumber}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Calendar + Selected Day Detail */}
      <div className="history-main-grid">
        <section className="history-card" aria-labelledby="calendar-heading">
          <div className="calendar-topbar">
            <h2 id="calendar-heading" className="history-card-title">
              {monthLabel}
            </h2>
            <div className="calendar-nav">
              <button
                type="button"
                className="cal-nav-btn"
                onClick={goPrevMonth}
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="cal-nav-btn"
                onClick={goNextMonth}
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="calendar-weekdays">
            {CALENDAR_HEADERS.map((name) => (
              <span key={name} className="calendar-weekday">
                {name}
              </span>
            ))}
          </div>

          <div className="calendar-grid">
            {calendarCells.map((cell) => {
              if (cell.type === 'empty') {
                return <div key={cell.key} className="cal-cell is-empty" />;
              }

              const isSelected = cell.isoDate === selectedIso;
              const toneClass = getCellToneClass(cell.record);

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedIso(cell.isoDate)}
                  className={`cal-cell is-day ${toneClass} ${
                    isSelected ? 'is-selected' : ''
                  } ${cell.isToday ? 'is-today' : ''}`}
                  aria-label={`${formatReadableDate(cell.isoDate)}${
                    cell.record
                      ? `, ${cell.record.completionPercentage}% completed`
                      : ', no recorded data'
                  }`}
                  aria-pressed={isSelected}
                >
                  <span className="cal-day-num">{cell.dayNumber}</span>
                  {cell.record && (
                    <span className="cal-day-pct">
                      {cell.record.completionPercentage}%
                    </span>
                  )}
                  {cell.isShampooDay && (
                    <span
                      className="cal-shampoo-dot"
                      title="Scheduled shampoo day"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="calendar-legend">
            <span className="cal-legend-item">
              <span className="cal-swatch tone-full" /> 100%
            </span>
            <span className="cal-legend-item">
              <span className="cal-swatch tone-partial" /> Partial
            </span>
            <span className="cal-legend-item">
              <span className="cal-swatch tone-missed" /> 0% / Missed
            </span>
            <span className="cal-legend-item">
              <span className="cal-swatch tone-none" /> No data
            </span>
          </div>
        </section>

        {/* Selected Date Details */}
        <section className="history-card" aria-labelledby="day-detail-heading">
          <h2 id="day-detail-heading" className="history-card-title">
            {formatReadableDate(selectedIso)}
          </h2>

          {!selectedRecord ? (
            <p className="detail-empty">
              No recorded history for this date. CareCycle only stores real
              days you actively tracked.
            </p>
          ) : (
            <div className="detail-body">
              <div className="detail-summary">
                <span className="detail-percent">
                  {selectedRecord.completionPercentage}%
                </span>
                <span className="detail-fraction">
                  {selectedRecord.completedCount} of {selectedRecord.totalTasks}{' '}
                  tasks completed
                </span>
              </div>

              <div className="detail-group">
                <h3 className="detail-group-title is-done">
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>
                    Completed Tasks ({selectedRecord.completedTaskNames.length})
                  </span>
                </h3>
                {selectedRecord.completedTaskNames.length === 0 ? (
                  <p className="detail-none">None completed.</p>
                ) : (
                  <ul className="detail-list">
                    {selectedRecord.completedTaskNames.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="detail-group">
                <h3 className="detail-group-title is-missed">
                  <AlertCircle size={15} aria-hidden="true" />
                  <span>
                    Missed Tasks ({selectedRecord.missedTaskNames.length})
                  </span>
                </h3>
                {selectedRecord.missedTaskNames.length === 0 ? (
                  <p className="detail-none">No missed tasks.</p>
                ) : (
                  <ul className="detail-list">
                    {selectedRecord.missedTaskNames.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Daily Completion Records Table */}
      <section className="history-card" aria-labelledby="records-heading">
        <h2 id="records-heading" className="history-card-title">
          Daily Completion Records
        </h2>

        {recordedDays.length === 0 ? (
          <p className="detail-empty">No daily records captured yet.</p>
        ) : (
          <ul className="records-list">
            {recordedDays.map((rec) => (
              <li key={rec.date} className="record-row">
                <div>
                  <strong className="record-date">
                    {formatReadableDate(rec.date)}
                  </strong>
                  <span className="record-counts">
                    Completed: {rec.completedCount} · Missed: {rec.missedCount} ·
                    Total: {rec.totalTasks}
                  </span>
                </div>
                <span className="record-pct-pill">
                  {rec.completionPercentage}%
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default HistoryPage;

import { useState } from 'react';
import { ArrowUp, ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import {
  isShampooDate,
  getUpcomingShampooDates,
  formatShortDate,
  toIsoDate,
} from '../utils/shampooSchedule.js';
import { WEEKDAY_OPTIONS } from '../utils/taskHelpers.js';
import './WeeklyDateStrip.css';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Builds the 7 days (Monday through Sunday) for the week offset from currentDate
function getWeekDays(currentDate, weekOffset = 0) {
  const start = new Date(currentDate);
  const currentDay = start.getDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  start.setDate(start.getDate() + diffToMonday + weekOffset * 7);
  start.setHours(0, 0, 0, 0);

  return Array.from({ length: 7 }, (_, index) => {
    const dateObj = new Date(start);
    dateObj.setDate(start.getDate() + index);
    return {
      dateObj,
      dayIndex: dateObj.getDay(),
      dayLabel: DAY_NAMES[dateObj.getDay()],
      dateNumber: dateObj.getDate(),
      isoDate: toIsoDate(dateObj),
      isToday:
        dateObj.getFullYear() === currentDate.getFullYear() &&
        dateObj.getMonth() === currentDate.getMonth() &&
        dateObj.getDate() === currentDate.getDate(),
    };
  });
}

// Unique 7-day date strip:
// - Colored circle marks Shampoo days
// - Normal neutral circle marks Normal days
// - Upward arrow indicates today's current date
// - Supports alternate days (default), selected weekly days, or daily shampoo schedule
function WeeklyDateStrip({
  currentDate = new Date(),
  selectedDate = currentDate,
  onSelectDate,
  shampooSchedule,
  onUpdateShampooSchedule,
}) {
  const [weekOffset, setWeekOffset] = useState(0);
  const weekDays = getWeekDays(currentDate, weekOffset);
  const upcomingDates = getUpcomingShampooDates(shampooSchedule, currentDate, 4);
  const selectedIso = toIsoDate(selectedDate);
  const mode = shampooSchedule?.mode || 'alternate';
  const selectedWeekdays = Array.isArray(shampooSchedule?.daysOfWeek)
    ? shampooSchedule.daysOfWeek
    : [1, 3, 5];

  const weekRangeLabel = `${formatShortDate(
    weekDays[0].dateObj
  )} – ${formatShortDate(weekDays[6].dateObj)}`;

  const toggleWeekday = (dayIdx) => {
    if (!onUpdateShampooSchedule) return;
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

  return (
    <div className="week-strip-card" aria-label="Weekly schedule date strip">
      <div className="week-strip-topbar">
        <span className="week-range-label">
          <CalendarDays size={15} aria-hidden="true" />
          <span>{weekRangeLabel}</span>
        </span>

        <div className="week-nav-controls">
          {(weekOffset !== 0 || selectedIso !== toIsoDate(currentDate)) && (
            <button
              type="button"
              className="week-today-jump"
              onClick={() => {
                setWeekOffset(0);
                onSelectDate?.(currentDate);
              }}
            >
              Today
            </button>
          )}
          <button
            type="button"
            className="week-nav-btn"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Previous week"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="week-nav-btn"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="Next week"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="week-strip-grid">
        {weekDays.map((day) => {
          const isShampoo = isShampooDate(day.dateObj, shampooSchedule);
          const isSelected = day.isoDate === selectedIso;

          return (
            <button
              key={day.isoDate}
              type="button"
              onClick={() => onSelectDate?.(day.dateObj)}
              className={`week-day-cell ${day.isToday ? 'is-today' : ''} ${
                isSelected && !day.isToday ? 'is-preview-selected' : ''
              }`}
              aria-current={day.isToday ? 'date' : undefined}
              aria-label={`View schedule for ${day.dayLabel} ${day.dateNumber}`}
            >
              <span className="week-day-name">{day.dayLabel}</span>

              <span
                className={`week-date-circle ${
                  isShampoo ? 'is-shampoo-day' : 'is-normal-day'
                } ${day.isToday ? 'is-today-ring' : ''}`}
                title={
                  isShampoo
                    ? `${day.dayLabel} ${day.dateNumber} — Shampoo day`
                    : `${day.dayLabel} ${day.dateNumber} — Normal day`
                }
                data-day-type={isShampoo ? 'shampoo' : 'normal'}
              >
                {day.dateNumber}
              </span>

              <div className="week-today-slot">
                {day.isToday && (
                  <span
                    className="week-today-arrow"
                    aria-label="Current date indicator"
                  >
                    <ArrowUp size={14} strokeWidth={2.75} aria-hidden="true" />
                    <span className="week-today-text">Today</span>
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="week-strip-legend">
        <span className="legend-item">
          <span className="legend-dot is-shampoo" aria-hidden="true" />
          <span>Shampoo day</span>
        </span>
        <span className="legend-item">
          <span className="legend-dot is-normal" aria-hidden="true" />
          <span>Normal day</span>
        </span>
        <span className="legend-item">
          <ArrowUp size={12} className="legend-arrow-icon" aria-hidden="true" />
          <span>Current date</span>
        </span>
      </div>

      {/* Shampoo Start Date & Flexible Frequency Picker */}
      {onUpdateShampooSchedule && (
        <div className="shampoo-quick-config">
          <div className="shampoo-start-row">
            <label className="shampoo-field">
              <span>Shampoo Start Date</span>
              <input
                type="date"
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
            </label>

            <label className="shampoo-field">
              <span>Shampoo Frequency</span>
              <select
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
            </label>
          </div>

          {mode === 'weekly' && (
            <div
              className="shampoo-weekdays-row"
              role="group"
              aria-label="Select shampoo weekdays"
            >
              {WEEKDAY_OPTIONS.map((day) => {
                const active = selectedWeekdays.includes(day.index);
                return (
                  <button
                    key={day.index}
                    type="button"
                    className={`shampoo-day-pill ${active ? 'is-selected' : ''}`}
                    onClick={() => toggleWeekday(day.index)}
                    aria-pressed={active}
                  >
                    {day.short}
                  </button>
                );
              })}
            </div>
          )}

          <div className="shampoo-next-dates">
            <span className="next-dates-label">Next shampoo dates:</span>
            <div className="next-dates-chips">
              {upcomingDates.length === 0 ? (
                <span className="next-dates-empty">
                  Select at least one weekday above.
                </span>
              ) : (
                upcomingDates.map((d) => (
                  <span key={toIsoDate(d)} className="next-date-chip">
                    {formatShortDate(d)}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default WeeklyDateStrip;

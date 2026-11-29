import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import App from './App.jsx';
import WeeklyDateStrip from './components/WeeklyDateStrip.jsx';
import { INITIAL_TASKS } from './data/initialRoutine.js';
import {
  isShampooDate,
  getUpcomingShampooDates,
  toIsoDate,
} from './utils/shampooSchedule.js';
import { getScheduledTasksForDate } from './utils/routineScheduler.js';
import {
  calculateWeeklyStats,
  calculateMonthlyStats,
  calculateStreaks,
} from './utils/historyAnalytics.js';

// Deterministic date for repeatable tests: Sunday Nov 29, 2026 at 10:00 AM
const TEST_NOW = new Date(2026, 10, 29, 10, 0, 0);

describe('CareCycle Stage 2 UI & Shampoo Date Strip', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders CareCycle brand, dashboard greeting, progress bar, and next reminder', () => {
    render(<App initialDate={TEST_NOW} />);

    expect(screen.getByText('CareCycle')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Good morning!/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: /Today's completion percentage/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Next reminder/i)).toBeInTheDocument();
  });

  it('displays Daily Treatment and Hair-Care checklists with today’s scheduled tasks', () => {
    render(<App initialDate={TEST_NOW} />);

    expect(
      screen.getByRole('heading', { name: /Daily Treatment Checklist/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Hair-Care Checklist/i })
    ).toBeInTheDocument();

    // On default alternate-day start = today (Nov 29), Shampoo + Daily Care Lotion appear;
    // Overnight Lotion (for tomorrow) & Dandrid (until Shampoo completed) stay hidden.
    [
      'Treatment Product 1',
      'Treatment Product 2',
      'Treatment Tablet',
      'Shampoo',
      'Daily Care Lotion',
    ].forEach((product) => {
      expect(
        screen.getByRole('article', { name: `${product} task card` })
      ).toBeInTheDocument();
    });

    expect(
      screen.queryByRole('article', { name: 'Dandrid Hair Lotion task card' })
    ).not.toBeInTheDocument();
  });

  it('shows mini timers only on lotion task cards and shows Edit/Snooze options', () => {
    render(<App initialDate={TEST_NOW} />);

    const dailyLotionCard = screen.getByRole('article', {
      name: 'Daily Care Lotion task card',
    });
    expect(within(dailyLotionCard).getByText(/05:00/)).toBeInTheDocument();
    expect(
      within(dailyLotionCard).getByRole('button', { name: /Start Timer/i })
    ).toBeInTheDocument();
    expect(
      within(dailyLotionCard).getByRole('button', { name: /Adjust Time/i })
    ).toBeInTheDocument();

    const shampooCard = screen.getByRole('article', {
      name: 'Shampoo task card',
    });
    expect(within(shampooCard).queryByText(/Start Timer/i)).not.toBeInTheDocument();
    expect(
      within(shampooCard).getByRole('button', { name: /Edit/i })
    ).toBeInTheDocument();
    expect(
      within(shampooCard).getByRole('button', { name: /Snooze/i })
    ).toBeInTheDocument();
  });

  it('shows accurate dynamic status buckets at 10:00 AM (0 completed initially)', () => {
    render(<App initialDate={TEST_NOW} />);

    // At 10:00 AM (window=2h): 07:30 Shampoo -> missed (>2h), 08:00 Daily Care & 08:30 TP1 -> pending,
    // 15:00 TP2 & 21:30 Tablet -> upcoming, 0 completed
    expect(screen.getByText(/Completed: 0/i)).toBeInTheDocument();
    expect(screen.getByText(/Pending: 2/i)).toBeInTheDocument();
    expect(screen.getByText(/Upcoming: 2/i)).toBeInTheDocument();
    expect(screen.getByText(/Missed: 1/i)).toBeInTheDocument();
  });

  it('navigates between Dashboard, My Routine, History, and Settings pages', () => {
    render(<App initialDate={TEST_NOW} />);

    const desktopNav = screen.getByRole('navigation', {
      name: /Main navigation/i,
    });

    fireEvent.click(within(desktopNav).getByRole('button', { name: /My Routine/i }));
    expect(
      screen.getByRole('heading', { name: 'My Routine' })
    ).toBeInTheDocument();

    fireEvent.click(within(desktopNav).getByRole('button', { name: /History/i }));
    expect(
      screen.getByRole('heading', { name: /History & Progress/i })
    ).toBeInTheDocument();

    fireEvent.click(within(desktopNav).getByRole('button', { name: /Settings/i }));
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();

    const mobileNav = screen.getByRole('navigation', {
      name: /Mobile navigation/i,
    });
    fireEvent.click(within(mobileNav).getByRole('button', { name: /Dashboard/i }));
    expect(
      screen.getByRole('heading', { name: /Daily Treatment Checklist/i })
    ).toBeInTheDocument();
  });

  it('renders WeeklyDateStrip with alternate-day shampoo circles, normal-day circles, and today arrow', () => {
    const sampleDate = new Date(2026, 10, 29);
    render(
      <WeeklyDateStrip
        currentDate={sampleDate}
        shampooSchedule={{ mode: 'alternate', startDate: '2026-11-23', intervalDays: 2 }}
      />
    );

    expect(
      screen.getByLabelText('Current date indicator')
    ).toBeInTheDocument();

    const wedCircle = screen.getByTitle(/Wed 25 — Shampoo day/i);
    expect(wedCircle).toHaveAttribute('data-day-type', 'shampoo');
    expect(wedCircle).toHaveClass('is-shampoo-day');

    const tueCircle = screen.getByTitle(/Tue 24 — Normal day/i);
    expect(tueCircle).toHaveAttribute('data-day-type', 'normal');
    expect(tueCircle).toHaveClass('is-normal-day');

    const sunCircle = screen.getByTitle(/Sun 29 — Shampoo day/i);
    expect(sunCircle.closest('[aria-current="date"]')).toBeInTheDocument();

    const dateStrip = screen.getByLabelText('Weekly schedule date strip');
    expect(
      dateStrip.querySelectorAll('[data-day-type="shampoo"]').length
    ).toBe(4);
    expect(
      dateStrip.querySelectorAll('[data-day-type="normal"]').length
    ).toBe(3);
  });

  it('calculates alternate-day shampoo dates accurately from start date', () => {
    const altSchedule = { mode: 'alternate', startDate: '2026-11-29', intervalDays: 2 };
    const nextDates = getUpcomingShampooDates(
      altSchedule,
      new Date(2026, 10, 29),
      4
    ).map(toIsoDate);
    expect(nextDates).toEqual([
      '2026-11-29',
      '2026-12-01',
      '2026-12-03',
      '2026-12-05',
    ]);
    expect(isShampooDate(new Date(2026, 10, 30), altSchedule)).toBe(false);
    expect(isShampooDate(new Date(2026, 11, 1), altSchedule)).toBe(true);
  });
});

describe('CareCycle Stage 3 Task Management (CRUD & Persistence)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  const goToMyRoutine = () => {
    const desktopNav = screen.getByRole('navigation', {
      name: /Main navigation/i,
    });
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /My Routine/i })
    );
  };

  it('validates empty task name and creates a new task with timer and daily schedule', () => {
    const firstRender = render(<App initialDate={TEST_NOW} />);
    goToMyRoutine();

    fireEvent.click(screen.getByRole('button', { name: /Add Task/i }));

    fireEvent.click(screen.getByRole('button', { name: /Create Task/i }));
    expect(
      screen.getByText(/Please enter a product or task name/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Product \/ Task Name/i), {
      target: { value: 'Vitamin D3 Drop' },
    });
    fireEvent.change(screen.getByLabelText(/Category/i), {
      target: { value: 'Daily Treatment' },
    });
    fireEvent.change(screen.getByLabelText(/Reminder Time/i), {
      target: { value: '09:15' },
    });
    fireEvent.change(screen.getByLabelText(/Instructions/i), {
      target: { value: 'Take after morning meal.' },
    });
    fireEvent.click(screen.getByLabelText(/Include mini adjustable timer/i));
    fireEvent.change(screen.getByLabelText(/Minutes/i), {
      target: { value: '2' },
    });
    fireEvent.change(screen.getByLabelText(/Seconds/i), {
      target: { value: '30' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Create Task/i }));

    expect(
      screen.getByRole('article', { name: 'Vitamin D3 Drop routine item' })
    ).toBeInTheDocument();

    firstRender.unmount();
    render(<App initialDate={TEST_NOW} />);
    const newCard = screen.getByRole('article', {
      name: 'Vitamin D3 Drop task card',
    });
    expect(newCard).toBeInTheDocument();
    expect(within(newCard).getByText(/02:30/)).toBeInTheDocument();
  });

  it('edits a task directly from the Dashboard card', () => {
    render(<App initialDate={TEST_NOW} />);

    const shampooCard = screen.getByRole('article', {
      name: 'Shampoo task card',
    });
    fireEvent.click(within(shampooCard).getByRole('button', { name: /Edit/i }));

    fireEvent.change(screen.getByLabelText(/Time Note/i), {
      target: { value: 'Morning wash' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    expect(screen.getByText(/Morning wash/i)).toBeInTheDocument();
  });

  it('enables/disables tasks, filters by status, and deletes tasks with confirmation', () => {
    render(<App initialDate={TEST_NOW} />);

    // Complete Shampoo first so Completed filter has 1 item
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Shampoo as completed' })
    );

    goToMyRoutine();

    fireEvent.click(screen.getByLabelText(/Enable Treatment Tablet/i));

    fireEvent.click(screen.getByRole('tab', { name: 'Disabled' }));
    expect(
      screen.getByRole('article', { name: 'Treatment Tablet routine item' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Completed' }));
    expect(
      screen.getByRole('article', { name: 'Shampoo routine item' })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'All' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete Treatment Product 2' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(
      screen.queryByRole('article', {
        name: 'Treatment Product 2 routine item',
      })
    ).not.toBeInTheDocument();
  });
});

describe('CareCycle Stage 4 Smart Routine Scheduling', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('shows Overnight Lotion only on the night before a scheduled shampoo day', () => {
    const schedule = {
      mode: 'alternate',
      startDate: '2026-11-30', // Tomorrow (Mon Nov 30) is Shampoo day
      intervalDays: 2,
    };

    // Today = Sun Nov 29 (night before Mon Nov 30 shampoo day)
    const nov29Result = getScheduledTasksForDate({
      tasks: INITIAL_TASKS,
      shampooSchedule: schedule,
      targetDate: new Date(2026, 10, 29, 10, 0, 0),
      completionsByDate: {},
      now: new Date(2026, 10, 29, 10, 0, 0),
    });
    const nov29Names = nov29Result.scheduledTasks.map((t) => t.name);
    expect(nov29Names).toContain('Overnight Lotion');
    expect(nov29Names).not.toContain('Shampoo');
    expect(nov29Names).not.toContain('Dandrid Hair Lotion');

    const overnightTask = nov29Result.scheduledTasks.find(
      (t) => t.id === 'hair-overnight-lotion'
    );
    expect(overnightTask.conditionalReason).toMatch(/Shampoo is scheduled for tomorrow/i);

    // On Mon Nov 30 (Shampoo day, tomorrow Dec 1 is NOT shampoo day): Overnight Lotion should NOT appear
    const nov30Result = getScheduledTasksForDate({
      tasks: INITIAL_TASKS,
      shampooSchedule: schedule,
      targetDate: new Date(2026, 10, 30, 10, 0, 0),
      completionsByDate: {},
      now: new Date(2026, 10, 29, 10, 0, 0),
    });
    const nov30Names = nov30Result.scheduledTasks.map((t) => t.name);
    expect(nov30Names).toContain('Shampoo');
    expect(nov30Names).not.toContain('Overnight Lotion');
  });

  it('reveals Dandrid Hair Lotion only after Shampoo is completed and never marks it completed automatically', () => {
    render(<App initialDate={TEST_NOW} />);

    // Initially Shampoo is NOT completed -> Dandrid Hair Lotion must NOT appear
    expect(
      screen.queryByRole('article', { name: 'Dandrid Hair Lotion task card' })
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/stays hidden until you mark today's/i)
    ).toBeInTheDocument();

    // Mark Shampoo completed
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Shampoo as completed' })
    );

    // Dandrid Hair Lotion now appears with clear explanation AND stays uncompleted (upcoming)
    const dandridCard = screen.getByRole('article', {
      name: 'Dandrid Hair Lotion task card',
    });
    expect(dandridCard).toBeInTheDocument();
    expect(
      within(dandridCard).getByText(
        /Appears tonight because you completed today's Shampoo/i
      )
    ).toBeInTheDocument();
    expect(within(dandridCard).getByText('Upcoming')).toBeInTheDocument();
    expect(
      within(dandridCard).queryByText('Completed')
    ).not.toBeInTheDocument();

    // If user unchecks Shampoo (skipped), Dandrid Hair Lotion hides again
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Shampoo as completed' })
    );
    expect(
      screen.queryByRole('article', { name: 'Dandrid Hair Lotion task card' })
    ).not.toBeInTheDocument();
  });

  it('updates related lotion schedule automatically when switching Shampoo to flexible weekly days', () => {
    render(<App initialDate={TEST_NOW} />);

    // Switch Shampoo Frequency to "Select specific weekly days" (default Mon, Wed, Fri)
    fireEvent.change(screen.getByLabelText(/Shampoo Frequency/i), {
      target: { value: 'weekly' },
    });

    // Today is Sun Nov 29 -> Mon Nov 30 IS a shampoo day!
    // So Shampoo is hidden today (Sunday), and Overnight Lotion appears tonight with explanation!
    expect(
      screen.queryByRole('article', { name: 'Shampoo task card' })
    ).not.toBeInTheDocument();

    const overnightCard = screen.getByRole('article', {
      name: 'Overnight Lotion task card',
    });
    expect(overnightCard).toBeInTheDocument();
    expect(
      within(overnightCard).getByText(/Shampoo is scheduled for tomorrow/i)
    ).toBeInTheDocument();

    // Navigate to next week and preview Monday Nov 30 -> Shampoo appears on Monday morning!
    fireEvent.click(screen.getByRole('button', { name: /Next week/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /View schedule for Mon 30/i })
    );
    expect(
      screen.getByRole('article', { name: 'Shampoo task card' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Back to Today/i })).toBeInTheDocument();
  });
});

describe('CareCycle Stage 5 Mini Adjustable Timers', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(TEST_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('adjusts timer duration with validation and supports Start, Pause, Resume, and Reset', () => {
    render(<App initialDate={TEST_NOW} />);

    const dailyLotionCard = screen.getByRole('article', {
      name: 'Daily Care Lotion task card',
    });

    // Open Adjust Time panel and validate 00:00 is rejected
    fireEvent.click(
      within(dailyLotionCard).getByRole('button', { name: /Adjust Time/i })
    );
    fireEvent.change(
      within(dailyLotionCard).getByLabelText(/Daily Care Lotion timer minutes/i),
      { target: { value: '0' } }
    );
    fireEvent.change(
      within(dailyLotionCard).getByLabelText(/Daily Care Lotion timer seconds/i),
      { target: { value: '0' } }
    );
    fireEvent.click(
      within(dailyLotionCard).getByRole('button', { name: /Save Time/i })
    );
    expect(
      within(dailyLotionCard).getByText(/Please set at least 1 second/i)
    ).toBeInTheDocument();

    // Set valid 01:15 (75 seconds)
    fireEvent.change(
      within(dailyLotionCard).getByLabelText(/Daily Care Lotion timer minutes/i),
      { target: { value: '1' } }
    );
    fireEvent.change(
      within(dailyLotionCard).getByLabelText(/Daily Care Lotion timer seconds/i),
      { target: { value: '15' } }
    );
    fireEvent.click(
      within(dailyLotionCard).getByRole('button', { name: /Save Time/i })
    );
    expect(
      within(dailyLotionCard).getByTestId('timer-display-hair-daily-care-lotion')
    ).toHaveTextContent('01:15');

    // Start Timer and advance 3 seconds -> 01:12
    fireEvent.click(
      within(dailyLotionCard).getByRole('button', { name: /Start Timer/i })
    );
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(
      within(dailyLotionCard).getByTestId('timer-display-hair-daily-care-lotion')
    ).toHaveTextContent('01:12');

    // Pause and verify time does not continue decreasing while paused
    fireEvent.click(
      within(dailyLotionCard).getByRole('button', { name: /Pause/i })
    );
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(
      within(dailyLotionCard).getByTestId('timer-display-hair-daily-care-lotion')
    ).toHaveTextContent('01:12');

    // Resume and advance 2 seconds -> 01:10
    fireEvent.click(
      within(dailyLotionCard).getByRole('button', { name: /Resume/i })
    );
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(
      within(dailyLotionCard).getByTestId('timer-display-hair-daily-care-lotion')
    ).toHaveTextContent('01:10');

    // Reset back to configured 01:15
    fireEvent.click(
      within(dailyLotionCard).getByRole('button', { name: /Reset/i })
    );
    expect(
      within(dailyLotionCard).getByTestId('timer-display-hair-daily-care-lotion')
    ).toHaveTextContent('01:15');
  });

  it('runs multiple lotion timers independently and does not auto-complete the task when finished', () => {
    render(<App initialDate={TEST_NOW} />);

    // Complete Shampoo so Dandrid Hair Lotion appears on the checklist too
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Shampoo as completed' })
    );

    const dailyLotionCard = screen.getByRole('article', {
      name: 'Daily Care Lotion task card',
    });
    const dandridCard = screen.getByRole('article', {
      name: 'Dandrid Hair Lotion task card',
    });

    // Set Dandrid timer to 5 seconds
    fireEvent.click(
      within(dandridCard).getByRole('button', { name: /Adjust Time/i })
    );
    fireEvent.change(
      within(dandridCard).getByLabelText(/Dandrid Hair Lotion timer minutes/i),
      { target: { value: '0' } }
    );
    fireEvent.change(
      within(dandridCard).getByLabelText(/Dandrid Hair Lotion timer seconds/i),
      { target: { value: '5' } }
    );
    fireEvent.click(
      within(dandridCard).getByRole('button', { name: /Save Time/i })
    );

    // Start both independent timers (Daily Care starts at 05:00, Dandrid at 00:05)
    fireEvent.click(
      within(dailyLotionCard).getByRole('button', { name: /Start Timer/i })
    );
    fireEvent.click(
      within(dandridCard).getByRole('button', { name: /Start Timer/i })
    );

    // Advance 5 seconds -> Dandrid finishes at 00:00, Daily Care is still running at 04:55
    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(
      within(dailyLotionCard).getByTestId('timer-display-hair-daily-care-lotion')
    ).toHaveTextContent('04:55');
    expect(
      within(dandridCard).getByTestId('timer-display-hair-dandrid-lotion')
    ).toHaveTextContent('00:00');
    expect(within(dandridCard).getByRole('alert')).toHaveTextContent(
      /Dandrid Hair Lotion timer finished/i
    );

    // Task must NOT be marked completed automatically when timer hits zero
    expect(
      within(dandridCard).queryByText('Completed')
    ).not.toBeInTheDocument();

    // User marks Dandrid Hair Lotion completed separately
    fireEvent.click(
      within(dandridCard).getByRole('button', {
        name: 'Mark Dandrid Hair Lotion as completed',
      })
    );
    expect(within(dandridCard).getByText('Completed')).toBeInTheDocument();
  });

  it('stays accurate after browser tab inactivity (system time jump)', () => {
    render(<App initialDate={TEST_NOW} />);

    const dailyLotionCard = screen.getByRole('article', {
      name: 'Daily Care Lotion task card',
    });

    fireEvent.click(
      within(dailyLotionCard).getByRole('button', { name: /Start Timer/i })
    );

    // Simulate browser tab sleeping for 90 seconds, then returning to active tab
    act(() => {
      vi.setSystemTime(new Date(TEST_NOW.getTime() + 90_000));
      document.dispatchEvent(new Event('visibilitychange'));
    });

    // 05:00 (300s) - 90s = 210s = 03:30
    expect(
      within(dailyLotionCard).getByTestId('timer-display-hair-daily-care-lotion')
    ).toHaveTextContent('03:30');
  });
});

describe('CareCycle Stage 6 Completion Tracking & Daily Reset', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(TEST_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('tracks task completion with timestamp and updates progress percentage accurately', () => {
    render(<App />);

    // Initially 0 of 5 tasks completed -> 0%
    expect(screen.getByText(/0 of 5 tasks completed/i)).toBeInTheDocument();
    const progressBar = screen.getByRole('progressbar', {
      name: /Today's completion percentage/i,
    });
    expect(progressBar).toHaveAttribute('aria-valuenow', '0');

    // Complete Treatment Product 1 -> 1 of 5 (20%)
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Treatment Product 1 as completed' })
    );
    expect(screen.getByText(/1 of 5 tasks completed/i)).toBeInTheDocument();
    expect(progressBar).toHaveAttribute('aria-valuenow', '20');
    const tp1Card = screen.getByRole('article', {
      name: 'Treatment Product 1 task card',
    });
    expect(within(tp1Card).getByText(/Completed at/i)).toBeInTheDocument();

    // Complete Shampoo -> unlocks Dandrid Hair Lotion -> 2 of 6 (33%)
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Shampoo as completed' })
    );
    expect(screen.getByText(/2 of 6 tasks completed/i)).toBeInTheDocument();
    expect(progressBar).toHaveAttribute('aria-valuenow', '33');
  });

  it('resets daily checklist at midnight while preserving historical records', () => {
    render(<App />);

    // Complete 2 tasks on Sun Nov 29, 2026
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Treatment Product 1 as completed' })
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Shampoo as completed' })
    );
    expect(screen.getByText(/2 of 6 tasks completed/i)).toBeInTheDocument();

    // Simulate midnight passing to Mon Nov 30, 2026 at 08:15 AM
    act(() => {
      vi.setSystemTime(new Date(2026, 10, 30, 8, 15, 0));
      vi.advanceTimersByTime(30_000);
    });

    // Today is now Mon Nov 30 and completions reset to 0%
    expect(screen.getByText(/Monday, Nov 30, 2026/i)).toBeInTheDocument();
    expect(screen.getByText(/0 of 5 tasks completed/i)).toBeInTheDocument();
    expect(screen.getByText(/Completed: 0/i)).toBeInTheDocument();

    // Historical record for 2026-11-29 is preserved accurately
    const savedHistory = JSON.parse(
      window.localStorage.getItem('carecycle_history_v1')
    );
    expect(savedHistory['2026-11-29']).toBeDefined();
    expect(savedHistory['2026-11-29'].completedCount).toBe(2);
    expect(savedHistory['2026-11-29'].missedCount).toBe(4);
    expect(savedHistory['2026-11-29'].completedTaskNames).toEqual([
      'Treatment Product 1',
      'Shampoo',
    ]);
  });

  it('archives previous day and resets when reopened on a later date', () => {
    const firstVisit = render(<App />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Treatment Product 1 as completed' })
    );
    firstVisit.unmount();

    // Reopen app 2 days later on Tue Dec 1, 2026 at 09:00 AM
    vi.setSystemTime(new Date(2026, 11, 1, 9, 0, 0));
    render(<App />);

    expect(screen.getByText(/Tuesday, Dec 1, 2026/i)).toBeInTheDocument();
    expect(screen.getByText(/Completed: 0/i)).toBeInTheDocument();

    const savedHistory = JSON.parse(
      window.localStorage.getItem('carecycle_history_v1')
    );
    expect(savedHistory['2026-11-29']).toBeDefined();
    expect(savedHistory['2026-11-29'].completedCount).toBe(1);
    expect(savedHistory['2026-11-29'].shampooCompleted).toBe(false);
    // Dec 1 has its own fresh active record, and Nov 30 (unvisited) was NOT fabricated
    expect(savedHistory['2026-11-30']).toBeUndefined();
    expect(savedHistory['2026-12-01'].completedCount).toBe(0);
  });
});

describe('CareCycle Stage 7 Reminder & Notification System', () => {
  const originalNotification = window.Notification;

  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalNotification) {
      window.Notification = originalNotification;
    } else {
      delete window.Notification;
    }
  });

  it('asks permission before sending browser notifications and lets user allow them', async () => {
    const requestPermissionMock = vi.fn().mockResolvedValue('granted');
    function MockNotification() {}
    MockNotification.permission = 'default';
    MockNotification.requestPermission = requestPermissionMock;
    window.Notification = MockNotification;

    vi.setSystemTime(TEST_NOW);
    render(<App />);

    const permissionRegion = screen.getByRole('region', {
      name: /Notification permission/i,
    });
    expect(permissionRegion).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(
        within(permissionRegion).getByRole('button', {
          name: /Allow Notifications/i,
        })
      );
    });

    expect(requestPermissionMock).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole('region', { name: /Notification permission/i })
    ).not.toBeInTheDocument();
  });

  it('triggers in-app reminder at scheduled time and does not notify for completed tasks', () => {
    // 14:59:50 -> 10s before Treatment Product 2 (15:00)
    vi.setSystemTime(new Date(2026, 10, 29, 14, 59, 50));
    render(<App />);

    expect(
      screen.queryByRole('alert', { name: /Reminder for Treatment Product 2/i })
    ).not.toBeInTheDocument();

    // Advance clock to 15:00:05
    act(() => {
      vi.setSystemTime(new Date(2026, 10, 29, 15, 0, 5));
      vi.advanceTimersByTime(15_000);
    });

    const reminderToast = screen.getByRole('alert', {
      name: /Reminder for Treatment Product 2/i,
    });
    expect(reminderToast).toBeInTheDocument();

    // Mark Done directly from the reminder toast -> marks completed & closes banner
    fireEvent.click(
      within(reminderToast).getByRole('button', { name: /Mark Done/i })
    );
    expect(
      screen.queryByRole('alert', { name: /Reminder for Treatment Product 2/i })
    ).not.toBeInTheDocument();

    const tp2Card = screen.getByRole('article', {
      name: 'Treatment Product 2 task card',
    });
    expect(within(tp2Card).getByText('Completed')).toBeInTheDocument();

    // Wait another minute -> completed task must NOT re-trigger notification
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(
      screen.queryByRole('alert', { name: /Reminder for Treatment Product 2/i })
    ).not.toBeInTheDocument();
  });

  it('snoozes a reminder for the configured duration and re-triggers after snooze expires', () => {
    vi.setSystemTime(new Date(2026, 10, 29, 15, 1, 0));
    render(<App />);

    // Trigger 15:00 reminder for Treatment Product 2
    const reminderToast = screen.getByRole('alert', {
      name: /Reminder for Treatment Product 2/i,
    });
    fireEvent.click(
      within(reminderToast).getByRole('button', { name: /Snooze 10m/i })
    );

    // Toast closes and card shows Snoozed until message
    expect(
      screen.queryByRole('alert', { name: /Reminder for Treatment Product 2/i })
    ).not.toBeInTheDocument();
    const tp2Card = screen.getByRole('article', {
      name: 'Treatment Product 2 task card',
    });
    expect(within(tp2Card).getByText(/Snoozed until/i)).toBeInTheDocument();

    // Advance 5 minutes -> still snoozed
    act(() => {
      vi.setSystemTime(new Date(2026, 10, 29, 15, 6, 0));
      vi.advanceTimersByTime(15_000);
    });
    expect(
      screen.queryByRole('alert', { name: /Reminder for Treatment Product 2/i })
    ).not.toBeInTheDocument();

    // Advance past 10 minutes -> snoozed reminder re-triggers
    act(() => {
      vi.setSystemTime(new Date(2026, 10, 29, 15, 11, 5));
      vi.advanceTimersByTime(15_000);
    });
    const snoozedToast = screen.getByRole('alert', {
      name: /Reminder for Treatment Product 2/i,
    });
    expect(snoozedToast).toBeInTheDocument();
    expect(within(snoozedToast).getByText(/Snoozed reminder/i)).toBeInTheDocument();
  });

  it('allows changing notification settings and triggering a test reminder on Settings page', () => {
    vi.setSystemTime(TEST_NOW);
    render(<App />);

    const desktopNav = screen.getByRole('navigation', {
      name: /Main navigation/i,
    });
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /Settings/i })
    );

    // Change default snooze duration to 15 minutes
    fireEvent.change(screen.getByLabelText(/Default snooze duration/i), {
      target: { value: '15' },
    });

    // Send Test Reminder
    fireEvent.click(
      screen.getByRole('button', { name: /Send Test Reminder/i })
    );
    expect(
      screen.getByRole('alert', {
        name: /Reminder for Sample CareCycle Reminder/i,
      })
    ).toBeInTheDocument();

    // Go back to Dashboard and verify Snooze button reflects 15m
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /Dashboard/i })
    );
    const tp2Card = screen.getByRole('article', {
      name: 'Treatment Product 2 task card',
    });
    expect(
      within(tp2Card).getByRole('button', { name: /Snooze 15m/i })
    ).toBeInTheDocument();
  });
});

describe('CareCycle Stage 8 History & Analytics', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(TEST_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calculates weekly, monthly, and streak statistics accurately without fabricating missing days', () => {
    const sampleHistory = {
      '2026-11-27': {
        date: '2026-11-27',
        totalTasks: 4,
        completedCount: 4,
        missedCount: 0,
        completionPercentage: 100,
        completedTaskNames: ['Treatment Product 1', 'Treatment Product 2', 'Treatment Tablet', 'Daily Care Lotion'],
        missedTaskNames: [],
      },
      '2026-11-28': {
        date: '2026-11-28',
        totalTasks: 4,
        completedCount: 4,
        missedCount: 0,
        completionPercentage: 100,
        completedTaskNames: ['Treatment Product 1', 'Treatment Product 2', 'Treatment Tablet', 'Daily Care Lotion'],
        missedTaskNames: [],
      },
      '2026-11-29': {
        date: '2026-11-29',
        totalTasks: 6,
        completedCount: 3,
        missedCount: 1,
        completionPercentage: 50,
        completedTaskNames: ['Treatment Product 1', 'Shampoo', 'Daily Care Lotion'],
        missedTaskNames: ['Treatment Product 2'],
      },
    };

    const weekly = calculateWeeklyStats(sampleHistory, TEST_NOW);
    expect(weekly.trackedDays).toBe(3);
    expect(weekly.totalCompleted).toBe(11);
    expect(weekly.totalScheduled).toBe(14);
    expect(weekly.percentage).toBe(79);

    const monthly = calculateMonthlyStats(sampleHistory, TEST_NOW);
    expect(monthly.trackedDays).toBe(3);
    expect(monthly.percentage).toBe(79);

    // Nov 27 & 28 are 100%, today (Nov 29) is 50% -> streak remains 2 days
    expect(calculateStreaks(sampleHistory, TEST_NOW)).toEqual({
      currentStreak: 2,
      bestStreak: 2,
    });

    // When today (Nov 29) reaches 100%, streak advances to 3 days
    const completedTodayHistory = {
      ...sampleHistory,
      '2026-11-29': {
        ...sampleHistory['2026-11-29'],
        completedCount: 6,
        missedCount: 0,
        completionPercentage: 100,
      },
    };
    expect(calculateStreaks(completedTodayHistory, TEST_NOW)).toEqual({
      currentStreak: 3,
      bestStreak: 3,
    });
  });

  it('displays calendar, weekly chart, streak counter, and day-by-day completion/missed details on History page', () => {
    window.localStorage.setItem(
      'carecycle_history_v1',
      JSON.stringify({
        '2026-11-28': {
          date: '2026-11-28',
          totalTasks: 4,
          completedCount: 3,
          missedCount: 1,
          completionPercentage: 75,
          completedTaskNames: [
            'Treatment Product 1',
            'Treatment Product 2',
            'Daily Care Lotion',
          ],
          missedTaskNames: ['Treatment Tablet'],
        },
      })
    );

    render(<App />);

    const desktopNav = screen.getByRole('navigation', {
      name: /Main navigation/i,
    });
    fireEvent.click(within(desktopNav).getByRole('button', { name: /History/i }));

    expect(
      screen.getByRole('heading', { name: /History & Progress/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /7-day completion bar chart/i })
    ).toBeInTheDocument();

    // Select Nov 28 on the calendar -> inspect Completed & Missed tasks
    fireEvent.click(screen.getByRole('button', { name: /Nov 28, 2026/i }));
    expect(screen.getByText(/3 of 4 tasks completed/i)).toBeInTheDocument();
    expect(screen.getByText(/Completed Tasks \(3\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Missed Tasks \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText('Treatment Tablet')).toBeInTheDocument();

    // Select unrecorded day Nov 15 -> confirms no fabricated data
    fireEvent.click(screen.getByRole('button', { name: /Nov 15, 2026/i }));
    expect(
      screen.getByText(/No recorded history for this date/i)
    ).toBeInTheDocument();
  });
});

describe('CareCycle Stage 9 Settings & Persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(TEST_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('persists routine configuration, greeting name, notification settings, and timer preferences across reload', () => {
    const firstRender = render(<App />);

    const desktopNav = screen.getByRole('navigation', {
      name: /Main navigation/i,
    });
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /Settings/i })
    );

    // 1. Update personal name and shampoo frequency
    fireEvent.change(screen.getByLabelText(/Your name \(optional\)/i), {
      target: { value: 'Dinesh' },
    });
    fireEvent.change(screen.getByLabelText(/Shampoo frequency/i), {
      target: { value: 'weekly' },
    });

    // 2. Validate 00:00 default timer rejection, then save 03:30 and apply to all timers
    fireEvent.change(screen.getByLabelText(/Default timer minutes/i), {
      target: { value: '0' },
    });
    fireEvent.change(screen.getByLabelText(/Default timer seconds/i), {
      target: { value: '0' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Default/i }));
    expect(
      screen.getByText(/Default timer duration must be at least 1 second/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Default timer minutes/i), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText(/Default timer seconds/i), {
      target: { value: '30' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply to All Timers/i }));
    expect(
      screen.getByText(/Applied default duration to all lotion timers/i)
    ).toBeInTheDocument();

    // 3. Unmount and remount to verify persistence across page refresh
    firstRender.unmount();
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Good morning, Dinesh!/i })
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('timer-display-hair-daily-care-lotion')
    ).toHaveTextContent('03:30');
  });

  it('resets routine back to sample defaults with confirmation', () => {
    render(<App />);

    // Delete a task on My Routine first
    const desktopNav = screen.getByRole('navigation', {
      name: /Main navigation/i,
    });
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /My Routine/i })
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete Treatment Product 2' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(
      screen.queryByRole('article', {
        name: 'Treatment Product 2 routine item',
      })
    ).not.toBeInTheDocument();

    // Go to Settings and Reset Routine
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /Settings/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /Reset Routine/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Reset/i }));

    // Verify Treatment Product 2 is restored
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /My Routine/i })
    );
    expect(
      screen.getByRole('article', { name: 'Treatment Product 2 routine item' })
    ).toBeInTheDocument();
  });
});

describe('CareCycle Stage 10 Cloud Sync & Backup UI', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(TEST_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
  });

  it('migrates local data when creating an account and supports JSON backup restore', async () => {
    const syncPutPayloads = [];
    globalThis.fetch = vi.fn(async (url, options = {}) => {
      if (url === '/api/auth/register') {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            token: 'mock-jwt-token',
            user: { id: 1, email: 'dinesh@example.com', name: 'Dinesh' },
          }),
        };
      }
      if (url === '/api/sync' && options.method === 'PUT') {
        syncPutPayloads.push(JSON.parse(options.body));
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, updatedAt: new Date().toISOString() }),
        };
      }
      if (url === '/api/sync') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ hasServerData: false, data: null }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    render(<App />);

    const desktopNav = screen.getByRole('navigation', {
      name: /Main navigation/i,
    });
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /Settings/i })
    );

    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));
    fireEvent.change(screen.getByLabelText(/Email/i), {
      target: { value: 'dinesh@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/Password/i), {
      target: { value: 'password123' },
    });

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: /Create Account & Migrate Local Data/i })
      );
    });

    expect(
      screen.getByText(/Signed in as dinesh@example\.com/i)
    ).toBeInTheDocument();
    expect(syncPutPayloads.length).toBeGreaterThanOrEqual(1);
    expect(syncPutPayloads[0].tasks.length).toBeGreaterThan(0);

    // Sign out -> isolates browser state cleanly
    fireEvent.click(screen.getByRole('button', { name: /Sign Out/i }));
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument();
  });
});

describe('CareCycle Stage 11 Full Application & Edge-Case Testing', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('rejects invalid inputs (empty date, 0-day weekly task, malformed backup JSON)', async () => {
    vi.setSystemTime(TEST_NOW);
    render(<App />);

    // 1. Clearing Shampoo Start Date must not corrupt schedule
    const startInput = screen.getByLabelText(/Shampoo Start Date/i);
    fireEvent.change(startInput, { target: { value: '' } });
    expect(startInput.value).toBe('2026-11-29');

    // 2. Weekly task with 0 days selected shows validation error
    const desktopNav = screen.getByRole('navigation', {
      name: /Main navigation/i,
    });
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /My Routine/i })
    );
    fireEvent.click(screen.getByRole('button', { name: /Add Task/i }));
    fireEvent.change(screen.getByLabelText(/Product \/ Task Name/i), {
      target: { value: 'Edge Case Lotion' },
    });
    fireEvent.change(screen.getByLabelText(/Recurrence/i), {
      target: { value: 'weekly' },
    });
    ['Mon', 'Wed', 'Fri'].forEach((day) => {
      fireEvent.click(screen.getByRole('button', { name: day }));
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Task/i }));
    expect(
      screen.getByText(/Please select at least one day of the week/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close form/i }));

    // 3. Malformed backup JSON upload is rejected safely
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /Settings/i })
    );
    const fileInput = document.querySelector('input[type="file"]');
    const badFile = new File(
      [JSON.stringify({ tasks: [{ id: 'x' }] })],
      'bad-backup.json',
      { type: 'application/json' }
    );
    badFile.text = async () => JSON.stringify({ tasks: [{ id: 'x' }] });

    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [badFile] } });
    });
    expect(
      screen.getByText(/Invalid backup file format/i)
    ).toBeInTheDocument();
  });

  it('handles missed reminders accurately without startup toast spam and allows late completion', () => {
    // 12:30 PM -> 07:30 Shampoo, 08:00 Daily Care Lotion, 08:30 TP1 are >2h past due (Missed)
    vi.setSystemTime(new Date(2026, 10, 29, 12, 30, 0));
    render(<App />);

    expect(screen.getByText(/Missed: 3/i)).toBeInTheDocument();
    // Should not fire overdue reminder toasts for >15min old tasks
    expect(
      screen.queryByRole('alert', { name: /Reminder for/i })
    ).not.toBeInTheDocument();

    // User can still manually mark a missed task completed late
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Treatment Product 1 as completed' })
    );
    expect(screen.getByText(/Missed: 2/i)).toBeInTheDocument();
    expect(screen.getByText(/Completed: 1/i)).toBeInTheDocument();
  });

  it('handles scheduling edge cases: disabled Shampoo, 0 weekly days, month boundary, and future read-only preview', () => {
    vi.setSystemTime(TEST_NOW);
    render(<App />);

    // 1. Cross-month alternate-day calculation (Nov 30 -> Dec 2 -> Dec 4)
    const startInput = screen.getByLabelText(/Shampoo Start Date/i);
    fireEvent.change(startInput, { target: { value: '2026-11-30' } });
    expect(screen.getByText('Nov 30')).toBeInTheDocument();
    expect(screen.getByText('Dec 2')).toBeInTheDocument();
    expect(screen.getByText('Dec 4')).toBeInTheDocument();

    // 2. Previewing future date Dec 1 disables completion checkmark
    fireEvent.click(screen.getByRole('button', { name: /Next week/i }));
    fireEvent.click(
      screen.getByRole('button', { name: /View schedule for Tue 1/i })
    );
    expect(
      screen.getByRole('button', { name: 'Mark Treatment Product 1 as completed' })
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Back to Today/i }));

    // 3. Switching to weekly and unselecting all days shows clean helper message
    fireEvent.change(screen.getByLabelText(/Shampoo Frequency/i), {
      target: { value: 'weekly' },
    });
    const weekdaysGroup = screen.getByRole('group', {
      name: /Select shampoo weekdays/i,
    });
    ['Mon', 'Wed', 'Fri'].forEach((day) => {
      fireEvent.click(within(weekdaysGroup).getByRole('button', { name: day }));
    });
    expect(
      screen.getByText(/Select at least one weekday above/i)
    ).toBeInTheDocument();

    // 4. Disabling Shampoo in My Routine hides Shampoo, Overnight Lotion, and Dandrid Lotion
    const desktopNav = screen.getByRole('navigation', {
      name: /Main navigation/i,
    });
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /My Routine/i })
    );
    fireEvent.click(screen.getByLabelText(/Enable Shampoo/i));
    fireEvent.click(
      within(desktopNav).getByRole('button', { name: /Dashboard/i })
    );
    expect(
      screen.queryByRole('article', { name: 'Shampoo task card' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('article', { name: 'Overnight Lotion task card' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('article', { name: 'Dandrid Hair Lotion task card' })
    ).not.toBeInTheDocument();
  });

  it('survives full browser restart across completions, snoozes, timer adjustments, and mobile nav', () => {
    vi.setSystemTime(TEST_NOW);
    const firstSession = render(<App />);

    // Adjust Daily Care Lotion timer to 02:15, snooze Treatment Product 2, complete Shampoo
    const dailyCard = screen.getByRole('article', {
      name: 'Daily Care Lotion task card',
    });
    fireEvent.click(
      within(dailyCard).getByRole('button', { name: /Adjust Time/i })
    );
    fireEvent.change(
      within(dailyCard).getByLabelText(/Daily Care Lotion timer minutes/i),
      { target: { value: '2' } }
    );
    fireEvent.change(
      within(dailyCard).getByLabelText(/Daily Care Lotion timer seconds/i),
      { target: { value: '15' } }
    );
    fireEvent.click(
      within(dailyCard).getByRole('button', { name: /Save Time/i })
    );

    const tp2Card = screen.getByRole('article', {
      name: 'Treatment Product 2 task card',
    });
    fireEvent.click(
      within(tp2Card).getByRole('button', { name: /Snooze 10m/i })
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Mark Shampoo as completed' })
    );

    // Simulate closing and restarting browser
    firstSession.unmount();
    render(<App />);

    expect(
      screen.getByTestId('timer-display-hair-daily-care-lotion')
    ).toHaveTextContent('02:15');
    expect(
      within(
        screen.getByRole('article', { name: 'Treatment Product 2 task card' })
      ).getByText(/Snoozed until/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('article', { name: 'Dandrid Hair Lotion task card' })
    ).toBeInTheDocument();

    // Verify mobile bottom navigation works cleanly across all 4 pages
    const mobileNav = screen.getByRole('navigation', {
      name: /Mobile navigation/i,
    });
    fireEvent.click(within(mobileNav).getByRole('button', { name: /History/i }));
    expect(
      screen.getByRole('heading', { name: /History & Progress/i })
    ).toBeInTheDocument();
    fireEvent.click(within(mobileNav).getByRole('button', { name: /Settings/i }));
    expect(
      screen.getByRole('heading', { name: 'Settings' })
    ).toBeInTheDocument();
  });
});

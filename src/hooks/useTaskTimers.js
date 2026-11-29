import { useState, useEffect, useCallback } from 'react';
import { notifyTimerFinished } from '../utils/timerAlert.js';

const TIMERS_STORAGE_KEY = 'carecycle_timers_v1';

function createInitialTimerState(durationSeconds = 300) {
  const safeDuration = Math.max(1, Number(durationSeconds) || 300);
  return {
    durationSeconds: safeDuration,
    remainingSeconds: safeDuration,
    status: 'idle', // 'idle' | 'running' | 'paused' | 'finished'
    endTimeMs: null,
  };
}

function loadSavedTimers() {
  try {
    const raw = window.localStorage.getItem(TIMERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

// Manages independent countdown timers per task using absolute endTimeMs timestamps
// so countdowns remain accurate even if the browser tab temporarily becomes inactive.
export function useTaskTimers(
  tasks,
  onUpdateTaskDuration,
  timerSoundEnabled = true
) {
  const [timers, setTimers] = useState(() => loadSavedTimers());

  // Sync saved task durations for tasks that are still idle
  useEffect(() => {
    setTimers((prev) => {
      const next = { ...prev };
      let changed = false;

      for (const task of tasks) {
        if (!task.hasTimer) continue;
        const configured = Math.max(1, Number(task.timerDurationSeconds) || 300);
        const existing = next[task.id];

        if (!existing) {
          next[task.id] = createInitialTimerState(configured);
          changed = true;
        } else if (
          existing.status === 'idle' &&
          existing.durationSeconds !== configured
        ) {
          next[task.id] = createInitialTimerState(configured);
          changed = true;
        }
      }

      return changed ? next : prev;
    });
  }, [tasks]);

  // Persist timer state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(timers));
    } catch {
      // Ignore storage quota errors
    }
  }, [timers]);

  // Recalculates remaining time for all running timers based on Date.now()
  const syncRunningTimers = useCallback(() => {
    const nowMs = Date.now();
    const finishedNames = [];

    setTimers((prev) => {
      let changed = false;
      const next = { ...prev };

      for (const [taskId, timer] of Object.entries(prev)) {
        if (timer.status !== 'running' || !timer.endTimeMs) continue;

        const remainingMs = Math.max(0, timer.endTimeMs - nowMs);
        const nextRemainingSec = Math.ceil(remainingMs / 1000);

        if (remainingMs <= 0) {
          next[taskId] = {
            ...timer,
            remainingSeconds: 0,
            status: 'finished',
            endTimeMs: null,
          };
          const matchedTask = tasks.find((t) => t.id === taskId);
          finishedNames.push(matchedTask ? matchedTask.name : 'Lotion');
          changed = true;
        } else if (nextRemainingSec !== timer.remainingSeconds) {
          next[taskId] = {
            ...timer,
            remainingSeconds: nextRemainingSec,
          };
          changed = true;
        }
      }

      return changed ? next : prev;
    });

    for (const name of finishedNames) {
      notifyTimerFinished(name, timerSoundEnabled);
    }
  }, [tasks, timerSoundEnabled]);

  const hasRunningTimers = Object.values(timers).some(
    (timer) => timer.status === 'running'
  );

  // Tick every 250ms while at least one timer is running, plus sync on tab visibility return
  useEffect(() => {
    if (!hasRunningTimers) return undefined;

    const intervalId = window.setInterval(syncRunningTimers, 250);
    const handleVisibility = () => {
      if (!document.hidden) {
        syncRunningTimers();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [hasRunningTimers, syncRunningTimers]);

  const getTimerForTask = (task) => {
    const configured = Math.max(1, Number(task.timerDurationSeconds) || 300);
    return timers[task.id] || createInitialTimerState(configured);
  };

  const startTimer = (task) => {
    const configured = Math.max(1, Number(task.timerDurationSeconds) || 300);
    setTimers((prev) => {
      const current = prev[task.id] || createInitialTimerState(configured);
      // Prevent duplicate timers if Start is pressed repeatedly while already running
      if (current.status === 'running') {
        return prev;
      }

      const startSeconds =
        current.status === 'finished' || current.remainingSeconds <= 0
          ? current.durationSeconds
          : current.remainingSeconds;

      return {
        ...prev,
        [task.id]: {
          ...current,
          remainingSeconds: startSeconds,
          status: 'running',
          endTimeMs: Date.now() + startSeconds * 1000,
        },
      };
    });
  };

  const pauseTimer = (taskId) => {
    setTimers((prev) => {
      const current = prev[taskId];
      if (!current || current.status !== 'running' || !current.endTimeMs) {
        return prev;
      }
      const remaining = Math.max(
        0,
        Math.ceil((current.endTimeMs - Date.now()) / 1000)
      );
      return {
        ...prev,
        [taskId]: {
          ...current,
          remainingSeconds: remaining,
          status: remaining > 0 ? 'paused' : 'finished',
          endTimeMs: null,
        },
      };
    });
  };

  const resumeTimer = (taskId) => {
    setTimers((prev) => {
      const current = prev[taskId];
      if (!current || current.status !== 'paused') {
        return prev;
      }
      const startSeconds =
        current.remainingSeconds > 0
          ? current.remainingSeconds
          : current.durationSeconds;

      return {
        ...prev,
        [taskId]: {
          ...current,
          remainingSeconds: startSeconds,
          status: 'running',
          endTimeMs: Date.now() + startSeconds * 1000,
        },
      };
    });
  };

  const resetTimer = (task) => {
    const configured = Math.max(1, Number(task.timerDurationSeconds) || 300);
    setTimers((prev) => {
      const current = prev[task.id] || createInitialTimerState(configured);
      return {
        ...prev,
        [task.id]: {
          ...current,
          remainingSeconds: current.durationSeconds,
          status: 'idle',
          endTimeMs: null,
        },
      };
    });
  };

  const adjustDuration = (taskId, newDurationSeconds) => {
    const safeDuration = Math.max(1, Number(newDurationSeconds) || 60);
    setTimers((prev) => ({
      ...prev,
      [taskId]: createInitialTimerState(safeDuration),
    }));
    onUpdateTaskDuration?.(taskId, safeDuration);
  };

  const applyDefaultDurationToAll = (newDurationSeconds, targetTasks) => {
    const safeDuration = Math.max(1, Number(newDurationSeconds) || 300);
    setTimers((prev) => {
      const next = { ...prev };
      for (const task of targetTasks) {
        if (!task.hasTimer) continue;
        next[task.id] = createInitialTimerState(safeDuration);
      }
      return next;
    });
  };

  return {
    getTimerForTask,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    adjustDuration,
    applyDefaultDurationToAll,
  };
}


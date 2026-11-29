import { useState } from 'react';
import { Timer, Play, Pause, RotateCcw, SlidersHorizontal, BellRing } from 'lucide-react';
import './MiniTimer.css';

// Formats seconds into MM:SS (e.g., 300 -> "05:00")
export function formatTimerDisplay(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function MiniTimer({
  task,
  timerState,
  onStart,
  onPause,
  onResume,
  onReset,
  onAdjustDuration,
}) {
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [editMins, setEditMins] = useState(() =>
    Math.floor(timerState.durationSeconds / 60)
  );
  const [editSecs, setEditSecs] = useState(() => timerState.durationSeconds % 60);
  const [adjustError, setAdjustError] = useState('');

  const openAdjustPanel = () => {
    setEditMins(Math.floor(timerState.durationSeconds / 60));
    setEditSecs(timerState.durationSeconds % 60);
    setAdjustError('');
    setIsAdjusting((prev) => !prev);
  };

  const handleSaveDuration = (event) => {
    event.preventDefault();
    const mins = Math.max(0, Number(editMins) || 0);
    const secs = Math.max(0, Math.min(59, Number(editSecs) || 0));
    const total = mins * 60 + secs;

    if (total <= 0) {
      setAdjustError('Please set at least 1 second.');
      return;
    }

    onAdjustDuration(total);
    setIsAdjusting(false);
    setAdjustError('');
  };

  const isRunning = timerState.status === 'running';
  const isPaused = timerState.status === 'paused';
  const isFinished = timerState.status === 'finished';

  return (
    <div
      className={`mini-timer ${isRunning ? 'is-running' : ''} ${
        isFinished ? 'is-finished' : ''
      }`}
      aria-label={`${task.name} timer`}
    >
      <div className="mini-timer-main">
        <div className="mini-timer-readout">
          <Timer size={15} aria-hidden="true" />
          <span>
            Timer:{' '}
            <strong data-testid={`timer-display-${task.id}`}>
              {formatTimerDisplay(timerState.remainingSeconds)}
            </strong>
          </span>
          {isRunning && <span className="timer-state-tag is-live">Running</span>}
          {isPaused && <span className="timer-state-tag is-paused">Paused</span>}
        </div>

        <div className="mini-timer-actions">
          {timerState.status === 'idle' && (
            <button
              type="button"
              className="timer-btn timer-btn-primary"
              onClick={onStart}
            >
              <Play size={13} aria-hidden="true" />
              <span>Start Timer</span>
            </button>
          )}

          {isRunning && (
            <button
              type="button"
              className="timer-btn timer-btn-secondary"
              onClick={onPause}
            >
              <Pause size={13} aria-hidden="true" />
              <span>Pause</span>
            </button>
          )}

          {isPaused && (
            <button
              type="button"
              className="timer-btn timer-btn-primary"
              onClick={onResume}
            >
              <Play size={13} aria-hidden="true" />
              <span>Resume</span>
            </button>
          )}

          {(isRunning || isPaused || isFinished) && (
            <button
              type="button"
              className="timer-btn timer-btn-secondary"
              onClick={onReset}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}

          <button
            type="button"
            className="timer-btn timer-btn-secondary"
            onClick={openAdjustPanel}
            aria-expanded={isAdjusting}
          >
            <SlidersHorizontal size={13} aria-hidden="true" />
            <span>Adjust Time</span>
          </button>
        </div>
      </div>

      {isFinished && (
        <div className="mini-timer-alert" role="alert">
          <BellRing size={15} aria-hidden="true" />
          <span>
            <strong>{task.name}</strong> timer finished! Mark the task completed
            separately when ready.
          </span>
        </div>
      )}

      {isAdjusting && (
        <form className="mini-timer-adjust" onSubmit={handleSaveDuration}>
          <div className="adjust-inputs">
            <label className="adjust-field">
              <span>Min</span>
              <input
                type="number"
                min="0"
                max="180"
                value={editMins}
                onChange={(e) => setEditMins(e.target.value)}
                aria-label={`${task.name} timer minutes`}
              />
            </label>
            <label className="adjust-field">
              <span>Sec</span>
              <input
                type="number"
                min="0"
                max="59"
                value={editSecs}
                onChange={(e) => setEditSecs(e.target.value)}
                aria-label={`${task.name} timer seconds`}
              />
            </label>
          </div>

          {adjustError && <span className="adjust-error">{adjustError}</span>}

          <div className="adjust-buttons">
            <button type="submit" className="timer-btn timer-btn-primary">
              Save Time
            </button>
            <button
              type="button"
              className="timer-btn timer-btn-secondary"
              onClick={() => setIsAdjusting(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default MiniTimer;


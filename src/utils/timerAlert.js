// Plays a gentle chime using the browser's Web Audio API and sends a browser notification if permitted.
// Wrapped in try/catch so restricted browsers or test environments never crash.

export function playTimerChime() {
  try {
    const AudioCtx =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    oscillator.frequency.setValueAtTime(880, ctx.currentTime + 0.15); // A5

    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);

    oscillator.connect(gain);
    gain.connect(ctx.destination);

    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.5);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

export function notifyTimerFinished(taskName, soundEnabled = true) {
  if (soundEnabled) {
    playTimerChime();
  }

  try {
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      new Notification('CareCycle Timer Finished', {
        body: `${taskName} timer has reached 00:00. Mark the task completed separately when ready.`,
      });
    }
  } catch {
    // Ignore notification errors in unsupported contexts
  }
}


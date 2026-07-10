import { useEffect } from 'react';

// Simple beep generator for notifications
export function generateBeep(frequency: number, duration: number, type: OscillatorType = 'sine'): void {
  try {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContext) return;

    const ctx = new AudioContext();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.frequency.value = frequency;
    oscillator.type = type;

    gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + duration);

    // Close context after sound
    setTimeout(() => {
      ctx.close();
    }, duration * 1000 + 100);
  } catch {
    // Silent fail
  }
}

// Predefined sounds
export const playNewOrderSound = () => {
  // Two quick high-pitched beeps
  generateBeep(880, 0.15, 'sine');
  setTimeout(() => generateBeep(880, 0.15, 'sine'), 200);
};

export const playSuccessSound = () => {
  // Rising major chord
  generateBeep(523.25, 0.1, 'sine'); // C5
  setTimeout(() => generateBeep(659.25, 0.1, 'sine'), 100); // E5
  setTimeout(() => generateBeep(783.99, 0.3, 'sine'), 200); // G5
};

export const playNotificationSound = () => {
  // Single pleasant tone
  generateBeep(600, 0.3, 'sine');
};

export const playErrorSound = () => {
  // Low buzz
  generateBeep(150, 0.4, 'sawtooth');
};

export const playStatusChangeSound = (status: string) => {
  switch (status) {
    case 'paid':
    case 'success':
      playSuccessSound();
      break;
    case 'expired':
    case 'cancelled':
      playErrorSound();
      break;
    case 'awaiting_confirmation':
    case 'pending':
      playNotificationSound();
      break;
    default:
      playNotificationSound();
  }
};

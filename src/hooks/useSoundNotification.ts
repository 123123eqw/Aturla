import { useCallback, useRef } from 'react';

// Sound URLs - using base64 for reliability
const SOUNDS = {
  NEW_ORDER: '/sounds/new-order.mp3',
  SUCCESS: '/sounds/success.mp3',
  NOTIFICATION: '/sounds/notification.mp3',
  ERROR: '/sounds/error.mp3',
};

// Fallback to AudioContext generated sounds if files not available
const useGeneratedSounds = () => {
  const audioContextRef = useRef<AudioContext | null>(null);

  const getAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioContextRef.current;
  }, []);

  const playBeep = useCallback((frequency: number, duration: number, type: OscillatorType = 'sine') => {
    try {
      const ctx = getAudioContext();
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
    } catch {
      // Silent fail
    }
  }, [getAudioContext]);

  return { playBeep };
};

export function useSoundNotification() {
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
  const { playBeep } = useGeneratedSounds();

  const playSound = useCallback((type: keyof typeof SOUNDS) => {
    // Try to play audio file first
    const soundUrl = SOUNDS[type];
    
    if (!audioRefs.current.has(soundUrl)) {
      const audio = new Audio(soundUrl);
      audio.preload = 'auto';
      audioRefs.current.set(soundUrl, audio);
    }

    const audio = audioRefs.current.get(soundUrl);
    
    if (audio) {
      audio.currentTime = 0;
      audio.play().catch(() => {
        // Fallback to generated sound
        playFallbackSound(type);
      });
    } else {
      playFallbackSound(type);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playBeep]);

  const playFallbackSound = useCallback((type: keyof typeof SOUNDS) => {
    // Generate different tones based on type
    switch (type) {
      case 'NEW_ORDER':
        // Two quick beeps (high pitch)
        playBeep(880, 0.15, 'sine');
        setTimeout(() => playBeep(880, 0.15, 'sine'), 200);
        break;
      case 'SUCCESS':
        // Rising tone
        playBeep(440, 0.1, 'sine');
        setTimeout(() => playBeep(554, 0.1, 'sine'), 100);
        setTimeout(() => playBeep(659, 0.3, 'sine'), 200);
        break;
      case 'NOTIFICATION':
        // Single medium beep
        playBeep(600, 0.3, 'sine');
        break;
      case 'ERROR':
        // Low buzz
        playBeep(150, 0.4, 'sawtooth');
        break;
    }
  }, [playBeep]);

  const playNewOrder = useCallback(() => {
    playSound('NEW_ORDER');
  }, [playSound]);

  const playSuccess = useCallback(() => {
    playSound('SUCCESS');
  }, [playSound]);

  const playNotification = useCallback(() => {
    playSound('NOTIFICATION');
  }, [playSound]);

  const playError = useCallback(() => {
    playSound('ERROR');
  }, [playSound]);

  return {
    playNewOrder,
    playSuccess,
    playNotification,
    playError,
    playSound,
  };
}

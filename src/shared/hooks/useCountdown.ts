import { useState, useEffect } from 'react';

interface CountdownResult {
  minutes: number;
  seconds: number;
  isExpired: boolean;
  timeLeft: number; // in seconds
}

/**
 * Countdown hook that counts down to a target date
 * @param targetDate - ISO string or Date object
 * @returns Object with minutes, seconds, isExpired flag, and total timeLeft
 */
export function useCountdown(targetDate: string | Date | null): CountdownResult {
  const [timeLeft, setTimeLeft] = useState<number>(-1);
  const [isExpired, setIsExpired] = useState<boolean>(false);

  useEffect(() => {
    if (!targetDate) {
      // Don't mark as expired when targetDate is null (order not loaded yet)
      setTimeLeft(-1);
      setIsExpired(false);
      return;
    }

    const calculateTimeLeft = () => {
      const target = new Date(targetDate).getTime();
      const now = new Date().getTime();
      const difference = target - now;

      if (difference <= 0) {
        setTimeLeft(0);
        setIsExpired(true);
        return 0;
      }

      const seconds = Math.floor(difference / 1000);
      setTimeLeft(seconds);
      setIsExpired(false);
      return seconds;
    };

    // Calculate immediately
    calculateTimeLeft();

    // Update every second
    const interval = setInterval(() => {
      calculateTimeLeft();
    }, 1000);

    return () => clearInterval(interval);
  }, [targetDate]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;

  return {
    minutes,
    seconds,
    isExpired,
    timeLeft,
  };
}

/**
 * Generate a cryptographically random invoice code.
 *
 * Format: `ZXP` prefix + 12 base32 chars (Crockford-style alphabet excluding
 * I/L/O/U for legibility). 12 chars × 5 bits = 60 bits of entropy, drawn
 * from `crypto.getRandomValues()` (CSPRNG).
 *
 * Replaces the previous `Math.random() + 6 chars` (~36⁶ ≈ 31 bits, and
 * `Math.random()` is not a CSPRNG — see audit H-5). Old codes remain valid.
 */
export function generateInvoiceCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTVWXYZ0123456789'; // 32 chars
  // Web Crypto is available in every browser zuxop targets, plus Node 18+.
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let code = 'ZXP';
  for (let i = 0; i < bytes.length; i++) {
    code += alphabet.charAt(bytes[i] & 31);
  }
  return code;
}

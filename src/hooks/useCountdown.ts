import { useEffect, useRef, useState } from 'react';

interface Countdown {
  secondsLeft: number;
  start: (seconds: number) => void;
}

/** Counts down to a moment in time, so a tab asleep meanwhile doesn't
 *  stretch the wait. */
export function useCountdown(): Countdown {
  const deadline = useRef(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const counting = secondsLeft > 0;
  useEffect(() => {
    if (!counting) return;
    const id = setInterval(() => {
      const left = Math.ceil((deadline.current - Date.now()) / 1000);
      setSecondsLeft(Math.max(0, left));
    }, 250);
    return () => clearInterval(id);
  }, [counting]);

  const start = (seconds: number): void => {
    deadline.current = Date.now() + seconds * 1000;
    setSecondsLeft(seconds);
  };

  return { secondsLeft, start };
}

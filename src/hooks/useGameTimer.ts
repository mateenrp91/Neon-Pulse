import { useCallback, useEffect, useRef } from 'react';

/**
 * Provides leak-free animation frame loops, timeouts, and intervals
 * that automatically purge whenever a stage restarts, pauses, or unmounts.
 */
export function useGameTimer() {
  const timeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const intervalsRef = useRef<Set<ReturnType<typeof setInterval>>>(new Set());
  const rafsRef = useRef<Set<number>>(new Set());

  const clearAllTimers = useCallback(() => {
    timeoutsRef.current.forEach((id) => clearTimeout(id));
    timeoutsRef.current.clear();

    intervalsRef.current.forEach((id) => clearInterval(id));
    intervalsRef.current.clear();

    rafsRef.current.forEach((id) => cancelAnimationFrame(id));
    rafsRef.current.clear();
  }, []);

  const registerTimeout = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timeoutsRef.current.delete(id);
      fn();
    }, ms);
    timeoutsRef.current.add(id);
    return id;
  }, []);

  const registerInterval = useCallback((fn: () => void, ms: number) => {
    const id = setInterval(fn, ms);
    intervalsRef.current.add(id);
    return id;
  }, []);

  const registerRaf = useCallback((fn: (ts: number) => void) => {
    const id = requestAnimationFrame((ts) => {
      rafsRef.current.delete(id);
      fn(ts);
    });
    rafsRef.current.add(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
    };
  }, [clearAllTimers]);

  return {
    registerTimeout,
    registerInterval,
    registerRaf,
    clearAllTimers,
  };
}

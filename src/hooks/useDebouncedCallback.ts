import { useEffect, useMemo } from "react";

/** A debounced function plus controls for the pending call. */
export interface Debounced<A extends unknown[]> {
  /** Schedules a call with these arguments, replacing any pending one and restarting the timer. */
  (...args: A): void;
  /** Runs the pending call now, if there is one. */
  flush: () => void;
  /** Drops the pending call without running it. */
  cancel: () => void;
}

/**
 * Creates a debounced version of `fn` that runs `delay` ms after the last call, with that
 * call's arguments. Plain JavaScript with no React: the timer lives in the closure.
 *
 * @param fn - Function to debounce.
 * @param delay - Quiet time in milliseconds before `fn` runs.
 */
export function debounce<A extends unknown[]>(fn: (...args: A) => void, delay: number): Debounced<A> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: A | null = null;

  const flush = () => {
    clearTimeout(timer);
    const args = pending;
    pending = null;
    if (args) fn(...args);
  };
  const cancel = () => {
    clearTimeout(timer);
    pending = null;
  };
  const debounced = (...args: A) => {
    pending = args;
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  };
  return Object.assign(debounced, { flush, cancel });
}

/**
 * Returns a debounced version of `fn` for use in a component, recreated only when `fn` or
 * `delay` change. Pass a stable `fn`: the React Compiler memoizes inline callbacks
 * automatically, otherwise wrap it in `useCallback`. A pending call is dropped on unmount
 * or when `fn` changes.
 *
 * @param fn - Function to debounce.
 * @param delay - Quiet time in milliseconds before `fn` runs.
 *
 * @example
 * const save = useDebouncedCallback((text: string) => api.save(text), 300);
 * save("a"); save("ab"); // api.save("ab") runs once, 300 ms later
 * save.flush();          // or right away
 */
export function useDebouncedCallback<A extends unknown[]>(fn: (...args: A) => void, delay: number): Debounced<A> {
  const debounced = useMemo(() => debounce(fn, delay), [fn, delay]);
  useEffect(() => debounced.cancel, [debounced]);
  return debounced;
}

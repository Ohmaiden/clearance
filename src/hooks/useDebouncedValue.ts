import { useEffect, useState } from 'react';

/**
 * Delay a fast changing value so it does not fire a request on every keystroke.
 * Returns the previous value until the input has been still for `delay` ms.
 */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return settled;
}

import { useEffect, useRef, useState } from 'react';
import type { ActivityEvent } from '@/domain/types';
import { subscribeActivity } from '@/api/disputes';

/**
 * Consume the live feed with a hard cap on retained events.
 *
 * Without the cap, an operator leaving the tab open all day would accumulate
 * thousands of nodes. Dropping the oldest is the cheap, correct answer.
 */
export function useActivityStream(limit = 30, paused = false) {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [received, setReceived] = useState(0);
  // Kept in a ref so pausing does not tear down and re-open the subscription.
  // Written in an effect, never during render.
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const unsubscribe = subscribeActivity((event) => {
      if (pausedRef.current) return;
      setReceived((count) => count + 1);
      setEvents((current) => [event, ...current].slice(0, limit));
    });
    return unsubscribe;
  }, [limit]);

  return { events, received };
}

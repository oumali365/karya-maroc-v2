import { useEffect, useRef } from 'react';
import { supabase } from './supabase';

export type RealtimeTableName = 'bookings' | 'agency_cars' | 'agencies' | 'payouts';

export interface RealtimeSubscriptionTarget {
  table: RealtimeTableName;
  filter?: string;
}

export interface UseRealtimeTableSyncOptions {
  enabled: boolean;
  channelName: string;
  targets: RealtimeSubscriptionTarget[];
  onSync: () => void | Promise<void>;
  pollIntervalMs?: number;
  debounceMs?: number;
}

export const DEFAULT_POLL_INTERVAL_MS = 30_000;

/**
 * Signal-only Supabase Realtime synchronization with 30s polling and focus fallback.
 * Realtime events strictly trigger a debounced server RPC refetch; payloads are never
 * trusted directly as state so RLS and SECURITY DEFINER masking remain authoritative.
 */
export function useRealtimeTableSync({
  enabled,
  channelName,
  targets,
  onSync,
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS,
  debounceMs = 300,
}: UseRealtimeTableSyncOptions): void {
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const targetsKey = targets
    .map((t) => `${t.table}:${t.filter || ''}`)
    .sort()
    .join('|');

  useEffect(() => {
    if (!enabled) return;

    let active = true;
    let debounceTimer: number | null = null;

    const triggerSync = () => {
      if (!active) return;
      void Promise.resolve(onSyncRef.current()).catch(() => {
        // Ignore transient background refresh errors; next poll/focus retries
      });
    };

    const scheduleDebouncedSync = () => {
      if (!active) return;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        triggerSync();
      }, debounceMs);
    };

    let channel: ReturnType<typeof supabase.channel> | null = null;
    if (targets.length > 0 && typeof supabase.channel === 'function') {
      const ch = supabase.channel(channelName);
      for (const target of targets) {
        ch.on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: target.table,
            ...(target.filter ? { filter: target.filter } : {}),
          },
          () => {
            scheduleDebouncedSync();
          },
        );
      }
      ch.subscribe();
      channel = ch;
    }

    const pollTimer = window.setInterval(triggerSync, pollIntervalMs);

    const handleFocus = () => {
      triggerSync();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerSync();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      active = false;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      window.clearInterval(pollTimer);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (channel && typeof supabase.removeChannel === 'function') {
        void supabase.removeChannel(channel);
      }
    };
  }, [enabled, channelName, targetsKey, pollIntervalMs, debounceMs]);
}

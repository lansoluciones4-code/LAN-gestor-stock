'use client';

import { useEffect, useRef } from 'react';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { logoutAction } from '@/features/auth/actions/auth.actions';

export const ADMIN_IDLE_TIMEOUT_MS = 10 * 60 * 1000;
export const ADMIN_LAST_ACTIVITY_KEY = 'admin-last-activity';

const ACTIVITY_THROTTLE_MS = 5 * 1000;
const ACTIVITY_EVENTS = ['mousemove', 'pointerdown', 'keydown', 'touchstart'] as const;

function readLastActivity(): number | null {
  try {
    const raw = window.localStorage.getItem(ADMIN_LAST_ACTIVITY_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function touchAdminActivity(): void {
  try {
    window.localStorage.setItem(ADMIN_LAST_ACTIVITY_KEY, String(Date.now()));
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function clearAdminActivity(): void {
  try {
    window.localStorage.removeItem(ADMIN_LAST_ACTIVITY_KEY);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

/**
 * Automatically logs out admin users after 10 minutes of inactivity.
 * Non-admin roles (e.g. vendedor) are completely unaffected.
 */
export function AdminIdleLogout(): null {
  const user = useAuthStore((state) => state.user);
  const logoutState = useAuthStore((state) => state.logoutState);
  const isLoggingOutRef = useRef(false);
  const lastWrittenRef = useRef(0);
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (user?.role !== 'admin') return;

    const performLogout = async (): Promise<void> => {
      if (isLoggingOutRef.current) return;
      isLoggingOutRef.current = true;
      clearAdminActivity();
      try {
        await logoutAction();
      } finally {
        logoutState();
        window.location.href = '/login?reason=inactivity';
      }
    };

    const scheduleCheck = (): void => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }

      const lastActivity = readLastActivity() ?? Date.now();
      const remaining = ADMIN_IDLE_TIMEOUT_MS - (Date.now() - lastActivity);

      if (remaining <= 0) {
        void performLogout();
        return;
      }

      timeoutRef.current = window.setTimeout(scheduleCheck, remaining);
    };

    const handleActivity = (): void => {
      const now = Date.now();
      if (now - lastWrittenRef.current < ACTIVITY_THROTTLE_MS) return;
      lastWrittenRef.current = now;
      touchAdminActivity();
      scheduleCheck();
    };

    const handleVisibilityOrFocus = (): void => {
      if (document.visibilityState === 'visible') {
        scheduleCheck();
      }
    };

    const handleStorage = (event: StorageEvent): void => {
      if (event.key !== ADMIN_LAST_ACTIVITY_KEY) return;
      if (event.newValue === null) {
        void performLogout();
      } else {
        scheduleCheck();
      }
    };

    if (readLastActivity() === null) {
      touchAdminActivity();
      lastWrittenRef.current = Date.now();
    }
    scheduleCheck();

    ACTIVITY_EVENTS.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));
    window.addEventListener('scroll', handleActivity, { capture: true, passive: true });
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('storage', handleStorage);

    return () => {
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current);
      }
      ACTIVITY_EVENTS.forEach((evt) => window.removeEventListener(evt, handleActivity));
      window.removeEventListener('scroll', handleActivity, { capture: true });
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('storage', handleStorage);
    };
  }, [user?.role, logoutState]);

  return null;
}

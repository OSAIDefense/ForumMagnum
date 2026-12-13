'use client';
import React, { createContext, useState, useEffect, useMemo, use } from 'react';
import { useCurrentUser } from './withUser';
import { useUpdateCurrentUser } from '../hooks/useUpdateCurrentUser';
import { DEFAULT_TIMEZONE } from '@/lib/utils/timeUtil';

const TimezoneContext = createContext<{
  timezone: string
  timezoneIsKnown: boolean
} | null>(null);

// If we know the user's timezone, then timezone is that timezone (a string,
// for use with moment-timezone, such as "America/New_York") and timezoneIsKnown is true;
// otherwise timezone is "GMT" and timezoneIsKnown is false.
export const useTimezone = (): {
  timezone: string
  timezoneIsKnown: boolean
} => {
  return use(TimezoneContext) ?? {
    timezone: DEFAULT_TIMEZONE,
    timezoneIsKnown: false
  };
}

/**
 * TimezoneWrapper: Wrapper which provides a timezone context (which makes useTimezone
 * usable).
 *
 * The server always renders in DEFAULT_TIMEZONE, so that a page looks the same
 * for every visitor and can be served from the CDN cache. The browser's own
 * timezone takes over after hydration; the first render must match the
 * server's markup.
 */
export const TimezoneWrapper = ({children}: {
  children: React.ReactNode
}) => {
  const [timezone, setTimezone] = useState<string | null>(null);
  const currentUser = useCurrentUser();
  const updateUser = useUpdateCurrentUser();

  useEffect(() => {
    setTimezone(new Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, []);

  useEffect(() => {
    if (timezone && currentUser && currentUser.lastUsedTimezone !== timezone) {
      void updateUser({ lastUsedTimezone: timezone });
    }
  }, [currentUser, timezone, updateUser]);

  const value = useMemo(() => ({
    timezone: timezone ?? DEFAULT_TIMEZONE,
    timezoneIsKnown: !!timezone,
  }), [timezone]);
  
  return <TimezoneContext.Provider value={value}>
    {children}
  </TimezoneContext.Provider>
}

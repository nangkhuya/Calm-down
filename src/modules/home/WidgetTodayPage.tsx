import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import {
  MN10_CONTEMPLATIONS,
  MN10_ROTATION_INTERVAL_MS,
  getNextMn10Index,
} from '../../data/mn10Contemplations.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { notifyServiceWorkerWidgetRefresh } from '../../services/app/pwaWidgetService.ts';
import { HomeTodayWidgetCard } from './HomeTodayWidgetCard.tsx';
import {
  HOME_AVATAR_UPDATED_EVENT,
  readHomeAvatarState,
  resolveActiveHomeVisual,
  type HomeAvatarPreferenceState,
} from './homeAvatarStorage.ts';
import {
  HOME_MONK_ROTATION_INTERVAL_MS,
  getHomeDateMeta,
  getHomeMonkByIndex,
  getInitialHomeMonkIndex,
  getNextHomeMonkIndex,
  getTimeSlot,
  pickGreeting,
  resolveGreetingDate,
} from './homeHelpers.ts';

export const WidgetTodayPage: React.FC = () => {
  const { preferences } = usePreferences();
  const location = useLocation();
  const [now, setNow] = useState(() => new Date());
  const [monkIndex, setMonkIndex] = useState(() => getInitialHomeMonkIndex(new Date()));
  const [mn10Index, setMn10Index] = useState(0);
  const [avatarState, setAvatarState] = useState<HomeAvatarPreferenceState>(() =>
    readHomeAvatarState()
  );

  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const dateMeta = useMemo(() => getHomeDateMeta(now), [now]);
  const greetingDate = useMemo(
    () => resolveGreetingDate(now, location.search),
    [now, location.search]
  );
  const greetingSlot = useMemo(() => getTimeSlot(greetingDate), [greetingDate]);
  const greetingDayKey = `${greetingDate.getFullYear()}-${greetingDate.getMonth()}-${greetingDate.getDate()}`;
  const greeting = useMemo(
    () => pickGreeting(greetingSlot, greetingDate),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [greetingSlot, greetingDayKey]
  );
  const monkVisual = useMemo(() => getHomeMonkByIndex(monkIndex), [monkIndex]);
  const activeHomeVisual = useMemo(
    () => resolveActiveHomeVisual(avatarState, monkVisual),
    [avatarState, monkVisual]
  );
  const activeContemplation =
    MN10_CONTEMPLATIONS[mn10Index] ?? MN10_CONTEMPLATIONS[0];

  useEffect(() => {
    const syncNow = () => {
      setNow(new Date());
    };
    const interval = window.setInterval(syncNow, 60_000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncNow();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMonkIndex((prev) => getNextHomeMonkIndex(prev));
    }, HOME_MONK_ROTATION_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [monkIndex]);

  useEffect(() => {
    const syncAvatarState = () => {
      setAvatarState(readHomeAvatarState());
    };
    window.addEventListener(HOME_AVATAR_UPDATED_EVENT, syncAvatarState);
    window.addEventListener('storage', syncAvatarState);
    return () => {
      window.removeEventListener(HOME_AVATAR_UPDATED_EVENT, syncAvatarState);
      window.removeEventListener('storage', syncAvatarState);
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMn10Index((prev) => {
        const next = getNextMn10Index(prev);
        notifyServiceWorkerWidgetRefresh(next);
        return next;
      });
    }, MN10_ROTATION_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [mn10Index]);

  const handleAdvanceContemplation = () => {
    setMn10Index((prev) => {
      const next = getNextMn10Index(prev);
      notifyServiceWorkerWidgetRefresh(next);
      return next;
    });
  };

  const clockLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-paper px-4 py-8 text-ink sm:px-8">
      <div className="paper-grain-overlay" aria-hidden="true" />

      <main className="relative z-10 w-full max-w-[740px] space-y-4">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2 text-xs text-ink-faint">
            <span className="font-serif-zen text-sm font-medium tracking-wider text-ink">
              AN TÂM
            </span>
            <span aria-hidden="true">·</span>
            <span>Widget 1</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{clockLabel}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAdvanceContemplation}
              className="zen-btn-glass min-h-[36px] whitespace-nowrap px-3 py-1 text-xs text-ink-soft hover:text-ink"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>Đổi câu</span>
            </button>

            <Link
              to="/"
              className="zen-btn-secondary !min-h-[36px] whitespace-nowrap px-3.5 py-1 text-xs"
            >
              <span>Mở AN TÂM</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-sage-deep" strokeWidth={1.6} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <HomeTodayWidgetCard
          variant="widget"
          dateMeta={dateMeta}
          greeting={greeting}
          monkVisual={activeHomeVisual}
          isCustomAvatar={activeHomeVisual.kind === 'custom'}
          activeContemplation={activeContemplation}
          mn10Index={mn10Index}
          onAdvanceContemplation={handleAdvanceContemplation}
          prefersReduced={prefersReduced}
        />
      </main>
    </div>
  );
};

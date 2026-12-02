import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigationType } from 'react-router-dom';
import { usePreferences } from '../../hooks/usePreferences.tsx';

type TurnDirection = 'forward' | 'backward';

interface ActivePageTurn {
  id: number;
  direction: TurnDirection;
}

const PAGE_TURN_DURATION_MS = 770;

function getRouteBookOrder(pathname: string): number {
  if (pathname === '/') return 0;
  if (pathname === '/care') return 1;
  if (pathname.startsWith('/care/')) return 1.5;
  if (pathname.startsWith('/companion')) return 2;
  if (pathname.startsWith('/practice')) return 3;
  if (pathname.startsWith('/sanctuary')) return 4;
  if (pathname.startsWith('/reminders')) return 5;
  if (pathname.startsWith('/privacy')) return 6;
  return 10;
}

export const BookPageTransition: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const { preferences } = usePreferences();

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const prevPathnameRef = useRef<string>(location.pathname);
  const turnCounterRef = useRef<number>(0);
  const clearTimerRef = useRef<number | null>(null);

  const [activeTurn, setActiveTurn] = useState<ActivePageTurn | null>(null);
  const [hasNavigated, setHasNavigated] = useState(false);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    const prevPathname = prevPathnameRef.current;
    const nextPathname = location.pathname;

    if (prevPathname === nextPathname) {
      return;
    }

    prevPathnameRef.current = nextPathname;

    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }

    if (prefersReduced) {
      setActiveTurn(null);
      setHasNavigated(true);
      return;
    }

    const prevOrder = getRouteBookOrder(prevPathname);
    const nextOrder = getRouteBookOrder(nextPathname);

    const direction: TurnDirection =
      navigationType === 'POP' && nextOrder <= prevOrder
        ? 'backward'
        : nextOrder < prevOrder
          ? 'backward'
          : 'forward';

    turnCounterRef.current += 1;
    const nextTurn: ActivePageTurn = {
      id: turnCounterRef.current,
      direction,
    };

    setActiveTurn(nextTurn);
    setHasNavigated(true);

    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
    }
    clearTimerRef.current = window.setTimeout(() => {
      setActiveTurn((current) => (current?.id === nextTurn.id ? null : current));
      clearTimerRef.current = null;
    }, PAGE_TURN_DURATION_MS);
  }, [location.pathname, navigationType, prefersReduced]);

  const contentTransitionClass = !hasNavigated
    ? ''
    : prefersReduced
      ? 'book-page-gentle-enter'
      : 'book-page-content-reveal';

  return (
    <>
      <div
        key={location.pathname}
        className={contentTransitionClass}
      >
        {children}
      </div>

      {activeTurn &&
        !prefersReduced &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            key={`book-turn-overlay-${activeTurn.id}`}
            aria-hidden="true"
            style={
              activeTurn.direction === 'backward'
                ? { transform: 'scaleX(-1)' }
                : undefined
            }
            className="pointer-events-none fixed inset-x-0 bottom-0 top-16 z-20 overflow-hidden"
          >
            {/* Soft ambient shadow falling across the newly revealed page */}
            <div className="book-page-ambient-shadow absolute inset-0" />

            {/* Unified 3D turning warm-paper leaf hinged at the left spine */}
            <div className="book-page-leaf absolute -bottom-2 -top-2 left-0 right-0" />
          </div>,
          document.body
        )}
    </>
  );
};

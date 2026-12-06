import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation } from 'react-router-dom';
import {
  computeRightDockOffsets,
  shouldShowFloatingCorner,
} from './floatingEdgeDockUtils.ts';
import { useReadingFocus } from './useReadingFocus.tsx';

interface FloatingEdgeDockContextValue {
  feedbackTucked: boolean;
  sosTucked: boolean;
  showFloatingCorners: boolean;
  readingNavDimmed: boolean;
  readingNavHidden: boolean;
  isKoiPondScreen: boolean;
  isDesktop: boolean;
  baseBottomPx: number;
  sosBottomPx: number;
  sutraBottomPx: number;
  setFeedbackTucked: (tucked: boolean) => void;
  setFeedbackModalOpen: (open: boolean) => void;
  setSosTucked: (tucked: boolean) => void;
  registerSutraState: (active: boolean, tucked: boolean) => void;
  notifyFloatingActionUsed: (which: 'feedback' | 'sos') => void;
}

const FloatingEdgeDockContext = createContext<FloatingEdgeDockContextValue | null>(null);

export interface FloatingEdgeDockProviderProps {
  isLocked: boolean;
  isWelcomeVisible: boolean;
  isWidgetScreen: boolean;
  children: React.ReactNode;
}

export const FloatingEdgeDockProvider: React.FC<FloatingEdgeDockProviderProps> = ({
  isLocked,
  isWelcomeVisible,
  isWidgetScreen,
  children,
}) => {
  const location = useLocation();
  const { isNavDimmed: readingNavDimmed, isNavHidden: readingNavHidden } = useReadingFocus();
  const [feedbackTucked, setFeedbackTuckedState] = useState(true);
  const [sosTucked, setSosTuckedState] = useState(true);
  const [sutraState, setSutraState] = useState<{ active: boolean; tucked: boolean }>({
    active: false,
    tucked: false,
  });
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  const feedbackModalOpenRef = useRef(false);

  const normalizedPathname =
    location.pathname.length > 1 ? location.pathname.replace(/\/+$/, '') : location.pathname;
  const isKoiPondScreen =
    normalizedPathname === '/sanctuary' &&
    new URLSearchParams(location.search).get('tab') === 'koi';

  // Track responsive breakpoint for mobile bottom-nav clearance vs desktop bottom offset
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateBreakpoint = () => {
      const desktopNow = window.innerWidth >= 768;
      setIsDesktop(desktopNow);
      // Re-tuck both corners cleanly if resizing onto mobile while both happened to be open
      if (!desktopNow) {
        setSosTuckedState(true);
        if (!feedbackModalOpenRef.current) {
          setFeedbackTuckedState(true);
        }
      }
    };
    updateBreakpoint();
    window.addEventListener('resize', updateBreakpoint, { passive: true });
    return () => window.removeEventListener('resize', updateBreakpoint);
  }, []);

  // Navigating to another route automatically re-tucks any expanded pill back into its edge
  const prevRouteRef = useRef(`${location.pathname}${location.search}`);
  useEffect(() => {
    const nextRoute = `${location.pathname}${location.search}`;
    if (prevRouteRef.current !== nextRoute) {
      prevRouteRef.current = nextRoute;
      setSosTuckedState(true);
      if (!feedbackModalOpenRef.current) {
        setFeedbackTuckedState(true);
      }
    }
  }, [location.pathname, location.search]);

  const setFeedbackTucked = useCallback(
    (tucked: boolean) => {
      setFeedbackTuckedState(tucked);
      if (!tucked && !isDesktop) {
        setSosTuckedState(true);
      }
    },
    [isDesktop]
  );

  const setFeedbackModalOpen = useCallback((open: boolean) => {
    feedbackModalOpenRef.current = open;
    if (!open) {
      setFeedbackTuckedState(true);
    }
  }, []);

  const setSosTucked = useCallback(
    (tucked: boolean) => {
      setSosTuckedState(tucked);
      if (!tucked && !isDesktop && !feedbackModalOpenRef.current) {
        setFeedbackTuckedState(true);
      }
    },
    [isDesktop]
  );

  const registerSutraState = useCallback((active: boolean, tucked: boolean) => {
    setSutraState((prev) =>
      prev.active === active && prev.tucked === tucked ? prev : { active, tucked }
    );
  }, []);

  const notifyFloatingActionUsed = useCallback((which: 'feedback' | 'sos') => {
    if (which === 'sos') {
      setSosTuckedState(true);
    } else if (!feedbackModalOpenRef.current) {
      setFeedbackTuckedState(true);
    }
  }, []);

  const showFloatingCorners = shouldShowFloatingCorner({
    pathname: normalizedPathname,
    isLocked,
    isWelcomeVisible,
    isWidgetScreen,
  });

  const { baseBottomPx, sosBottomPx, sutraBottomPx } = computeRightDockOffsets({
    sosActive: showFloatingCorners && !readingNavHidden,
    sosExpanded: !sosTucked,
    sutraActive: sutraState.active,
    sutraTucked: sutraState.tucked,
    isKoiPondScreen,
    isDesktop,
  });

  const value = useMemo<FloatingEdgeDockContextValue>(
    () => ({
      feedbackTucked,
      sosTucked,
      showFloatingCorners,
      readingNavDimmed,
      readingNavHidden,
      isKoiPondScreen,
      isDesktop,
      baseBottomPx,
      sosBottomPx,
      sutraBottomPx,
      setFeedbackTucked,
      setFeedbackModalOpen,
      setSosTucked,
      registerSutraState,
      notifyFloatingActionUsed,
    }),
    [
      feedbackTucked,
      sosTucked,
      showFloatingCorners,
      readingNavDimmed,
      readingNavHidden,
      isKoiPondScreen,
      isDesktop,
      baseBottomPx,
      sosBottomPx,
      sutraBottomPx,
      setFeedbackTucked,
      setFeedbackModalOpen,
      setSosTucked,
      registerSutraState,
      notifyFloatingActionUsed,
    ]
  );

  return (
    <FloatingEdgeDockContext.Provider value={value}>
      {children}
    </FloatingEdgeDockContext.Provider>
  );
};

export function useFloatingEdgeDock(): FloatingEdgeDockContextValue {
  const ctx = useContext(FloatingEdgeDockContext);
  if (!ctx) {
    throw new Error('useFloatingEdgeDock must be used inside FloatingEdgeDockProvider');
  }
  return ctx;
}

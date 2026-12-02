import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  consumeContinuitySection,
  consumeSkipWelcomeOnRestore,
  markSkipWelcomeOnRestore,
  useSaveContinuitySnapshot,
} from '../services/app/activityContinuityService.ts';

interface WelcomeContextValue {
  isWelcomeVisible: boolean;
  enterApp: () => void;
  openWelcome: () => void;
}

const WelcomeContext = createContext<WelcomeContextValue>({
  isWelcomeVisible: false,
  enterApp: () => {},
  openWelcome: () => {},
});

export const WelcomeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  // Show the serene Welcome Screen on fresh entry at `/`, unless restoring seamlessly from an update
  const [isWelcomeVisible, setIsWelcomeVisible] = useState<boolean>(() => {
    if (consumeSkipWelcomeOnRestore()) {
      return false;
    }
    return location.pathname === '/';
  });

  useSaveContinuitySnapshot(() => {
    if (!isWelcomeVisible) {
      markSkipWelcomeOnRestore();
    }
  });

  useEffect(() => {
    if (isWelcomeVisible || typeof window === 'undefined') return;
    const savedScrollY = consumeContinuitySection('scrollY');
    if (typeof savedScrollY === 'number' && savedScrollY > 0) {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: savedScrollY, behavior: 'auto' });
      });
    }
  }, [isWelcomeVisible]);

  const enterApp = useCallback(() => {
    setIsWelcomeVisible(false);
    if (location.pathname !== '/') {
      navigate('/');
    }
  }, [location.pathname, navigate]);

  const openWelcome = useCallback(() => {
    setIsWelcomeVisible(true);
  }, []);

  return (
    <WelcomeContext.Provider value={{ isWelcomeVisible, enterApp, openWelcome }}>
      {children}
    </WelcomeContext.Provider>
  );
};

export function useWelcome() {
  return useContext(WelcomeContext);
}

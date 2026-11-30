import React, { createContext, useCallback, useContext, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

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

  // Show the serene Welcome Screen on fresh entry at `/`
  const [isWelcomeVisible, setIsWelcomeVisible] = useState<boolean>(
    () => location.pathname === '/'
  );

  const enterApp = useCallback(() => {
    setIsWelcomeVisible(false);
    if (location.pathname !== '/mood') {
      navigate('/mood');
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

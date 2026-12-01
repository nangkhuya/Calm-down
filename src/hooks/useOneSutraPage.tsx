import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { OneSutraMode } from '../config/oneSutraPageConfig.ts';

export interface OneSutraAudioBridge {
  onModeSelected: (mode: OneSutraMode) => void;
  onCloseAfterSession: () => void;
}

interface OneSutraPageContextValue {
  isOpen: boolean;
  isMinimized: boolean;
  triggerRef: React.MutableRefObject<HTMLButtonElement | null>;
  openModal: (triggerEl?: HTMLButtonElement | null) => void;
  minimizeModal: () => void;
  expandModal: () => void;
  closeModal: () => void;
  registerAudioBridge: (bridge: OneSutraAudioBridge | null) => void;
  notifyModeSelected: (mode: OneSutraMode) => void;
}

const OneSutraPageContext = createContext<OneSutraPageContextValue | null>(null);

export const OneSutraPageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const audioBridgeRef = useRef<OneSutraAudioBridge | null>(null);

  const openModal = useCallback(
    (triggerEl?: HTMLButtonElement | null) => {
      if (triggerEl) {
        triggerRef.current = triggerEl;
      }
      if (isOpen && isMinimized) {
        setIsMinimized(false);
        return;
      }
      setIsMinimized(false);
      setIsOpen(true);
    },
    [isOpen, isMinimized]
  );

  const minimizeModal = useCallback(() => {
    setIsMinimized(true);
  }, []);

  const expandModal = useCallback(() => {
    setIsMinimized(false);
  }, []);

  const closeModal = useCallback(() => {
    setIsOpen(false);
    setIsMinimized(false);
    audioBridgeRef.current?.onCloseAfterSession();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleLock = () => {
      setIsOpen(false);
      setIsMinimized(false);
    };
    window.addEventListener('antam:lock-screen', handleLock);
    return () => window.removeEventListener('antam:lock-screen', handleLock);
  }, []);

  const registerAudioBridge = useCallback((bridge: OneSutraAudioBridge | null) => {
    audioBridgeRef.current = bridge;
  }, []);

  const notifyModeSelected = useCallback((mode: OneSutraMode) => {
    audioBridgeRef.current?.onModeSelected(mode);
  }, []);

  const value = useMemo<OneSutraPageContextValue>(
    () => ({
      isOpen,
      isMinimized,
      triggerRef,
      openModal,
      minimizeModal,
      expandModal,
      closeModal,
      registerAudioBridge,
      notifyModeSelected,
    }),
    [
      isOpen,
      isMinimized,
      openModal,
      minimizeModal,
      expandModal,
      closeModal,
      registerAudioBridge,
      notifyModeSelected,
    ]
  );

  return (
    <OneSutraPageContext.Provider value={value}>
      {children}
    </OneSutraPageContext.Provider>
  );
};

export function useOneSutraPage(): OneSutraPageContextValue {
  const ctx = useContext(OneSutraPageContext);
  if (!ctx) {
    throw new Error('useOneSutraPage must be used within OneSutraPageProvider');
  }
  return ctx;
}

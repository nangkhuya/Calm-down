import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_NARRATION_SETTINGS,
  hasVietnameseVoiceAvailable,
  loadNarrationSettings,
  NARRATION_SETTINGS_EVENT,
  NARRATION_SETTINGS_STORAGE_KEY,
  narrationService,
  resetNarrationSettings,
  saveNarrationSettings,
  type NarrationSettings,
} from '../services/audio/narrationService.ts';

export function useNarrationSettings() {
  const [settings, setSettings] = useState<NarrationSettings>(() => loadNarrationSettings());
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    narrationService.getAvailableVoices()
  );

  const isSpeechSupported = narrationService.isSpeechSupported();
  const hasVietnameseVoice = hasVietnameseVoiceAvailable(voices);

  useEffect(() => {
    const handleSettingsEvent = (e: Event) => {
      const custom = e as CustomEvent<NarrationSettings>;
      if (custom.detail) {
        setSettings(custom.detail);
      } else {
        setSettings(loadNarrationSettings());
      }
    };

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === NARRATION_SETTINGS_STORAGE_KEY || e.key === null) {
        setSettings(loadNarrationSettings());
      }
    };

    window.addEventListener(NARRATION_SETTINGS_EVENT, handleSettingsEvent);
    window.addEventListener('storage', handleStorageEvent);

    return () => {
      window.removeEventListener(NARRATION_SETTINGS_EVENT, handleSettingsEvent);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, []);

  useEffect(() => {
    if (!isSpeechSupported) return;
    const synth = window.speechSynthesis;
    const refreshVoices = () => {
      setVoices(narrationService.getAvailableVoices());
    };
    refreshVoices();
    synth.addEventListener?.('voiceschanged', refreshVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', refreshVoices);
    };
  }, [isSpeechSupported]);

  const updateSettings = useCallback((patch: Partial<NarrationSettings>) => {
    const next = saveNarrationSettings(patch);
    setSettings(next);
    if (patch.muted === true) {
      narrationService.stop();
    }
    return next;
  }, []);

  const toggleMute = useCallback(() => {
    const current = loadNarrationSettings();
    const nextMuted = !current.muted;
    const next = saveNarrationSettings({ muted: nextMuted });
    setSettings(next);
    if (nextMuted) {
      narrationService.stop();
    }
    return next;
  }, []);

  const reset = useCallback(() => {
    narrationService.stop();
    const next = resetNarrationSettings();
    setSettings(next);
    return next;
  }, []);

  return {
    settings: settings ?? DEFAULT_NARRATION_SETTINGS,
    updateSettings,
    toggleMute,
    resetSettings: reset,
    voices,
    hasVietnameseVoice,
    isSpeechSupported,
  };
}

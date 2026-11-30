import type {
  AppPreferences,
  ExportBundle,
  MoodEntry,
  PracticeSession,
  WorryNote,
} from '../../types/index.ts';

export function buildExportBundle(input: {
  worryNotes: WorryNote[];
  moodEntries: MoodEntry[];
  practiceHistory: PracticeSession[];
  preferences: AppPreferences;
}): ExportBundle {
  const { id: _ignoredId, ...prefsWithoutId } = input.preferences;
  return {
    app: 'AN TÂM',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    worryNotes: input.worryNotes,
    moodEntries: input.moodEntries,
    practiceHistory: input.practiceHistory,
    preferences: prefsWithoutId,
  };
}

export function triggerJsonDownload(filename: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

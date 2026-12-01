import type { ReminderActivity } from '../../types/index.ts';
import { listWorryNotes } from '../storage/db.ts';
import {
  listActDefusions,
  listBehavioralTasks,
  listGratitudeAchievements,
  listSelfCompassionLetters,
  listThoughtRecords,
  listWorryTimeItems,
} from '../storage/therapyStorage.ts';
import { listJournalEntries } from '../storage/mindfulnessJournalStorage.ts';
import type { SearchDocument } from './globalSearch.ts';

function truncateSnippet(text: string, maxLen = 84): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Đọc dữ liệu cá nhân lưu cục bộ trên thiết bị để hỗ trợ tìm kiếm toàn app
 * (hoàn toàn chạy trong bộ nhớ trình duyệt, không gửi ra ngoài).
 */
export async function loadLocalSearchDocuments(
  reminders: ReminderActivity[] = []
): Promise<SearchDocument[]> {
  const docs: SearchDocument[] = [];

  for (const rem of reminders) {
    docs.push({
      id: `local-reminder-${rem.id}`,
      category: 'Không gian',
      title: `Nhắc lịch: ${rem.title}`,
      subtitle: `${rem.times.join(', ')} · ${rem.description}`,
      keywords: ['nhac lich', rem.customMessage ?? '', rem.title],
      action: { kind: 'route', to: rem.targetRoute ?? '/reminders' },
    });
  }

  try {
    const [
      worryItems,
      legacyWorryNotes,
      thoughtRecords,
      gratitudeEntries,
      letters,
      baTasks,
      defusions,
    ] = await Promise.all([
      listWorryTimeItems(),
      listWorryNotes(),
      listThoughtRecords(),
      listGratitudeAchievements(),
      listSelfCompassionLetters(),
      listBehavioralTasks(),
      listActDefusions(),
    ]);

    for (const item of worryItems.slice(0, 30)) {
      docs.push({
        id: `local-worry-${item.id}`,
        category: 'Cá nhân',
        title: `Hộp lo lắng: ${truncateSnippet(item.text, 52)}`,
        subtitle: item.actionStep
          ? `Bước nhỏ: ${truncateSnippet(item.actionStep, 64)}`
          : 'Ghi chú trong Hộp lo lắng & Giờ lo âu',
        keywords: [item.text, item.actionStep ?? '', 'hop lo lang', 'gio lo au'],
        action: { kind: 'route', to: '/care/worry-time' },
      });
    }

    for (const note of legacyWorryNotes.slice(0, 20)) {
      docs.push({
        id: `local-legacy-worry-${note.id}`,
        category: 'Cá nhân',
        title: `Tờ giấy đã cất: ${truncateSnippet(note.content, 52)}`,
        subtitle: 'Lưu trong hộp cá nhân của bạn',
        keywords: [note.content, 'hop lo lang'],
        action: { kind: 'route', to: '/care/worry-time?tab=history' },
      });
    }

    for (const rec of thoughtRecords.slice(0, 20)) {
      const titleText = rec.situation || rec.balancedThought || 'Ghi chép CBT';
      docs.push({
        id: `local-cbt-${rec.id}`,
        category: 'Cá nhân',
        title: `Gỡ rối CBT: ${truncateSnippet(titleText, 50)}`,
        subtitle: rec.balancedThought
          ? truncateSnippet(rec.balancedThought, 72)
          : 'Bản ghi gỡ rối suy nghĩ',
        keywords: [
          rec.situation,
          rec.balancedThought,
          ...rec.automaticThoughts.map((t) => t.text),
          'go roi cbt',
        ],
        action: { kind: 'route', to: '/care/cbt?tab=history' },
      });
    }

    for (const entry of gratitudeEntries.slice(0, 20)) {
      if (entry.items.length === 0) continue;
      docs.push({
        id: `local-gratitude-${entry.id}`,
        category: 'Cá nhân',
        title: `Biết ơn (${entry.dateKey}): ${truncateSnippet(entry.items[0].text, 46)}`,
        subtitle: entry.items.map((i) => i.text).join(' · '),
        keywords: [...entry.items.map((i) => i.text), 'biet on', 'tu thuong minh'],
        action: { kind: 'route', to: '/care/self-compassion?tab=gratitude' },
      });
    }

    for (const letter of letters.slice(0, 15)) {
      const preview = letter.friendKindnessPart || letter.mindfulnessPart;
      if (!preview) continue;
      docs.push({
        id: `local-letter-${letter.id}`,
        category: 'Cá nhân',
        title: `Thư gửi chính mình: ${truncateSnippet(preview, 46)}`,
        subtitle: 'Trong mục Tự thương mình',
        keywords: [
          letter.mindfulnessPart,
          letter.commonHumanityPart,
          letter.friendKindnessPart,
          'tu thuong minh',
        ],
        action: { kind: 'route', to: '/care/self-compassion' },
      });
    }

    for (const task of baTasks.slice(0, 20)) {
      docs.push({
        id: `local-ba-${task.id}`,
        category: 'Cá nhân',
        title: `Lịch việc nhỏ: ${truncateSnippet(task.title, 48)}`,
        subtitle: `${task.durationMinutes} phút · Kích hoạt hành vi`,
        keywords: [task.title, 'kich hoat hanh vi'],
        action: { kind: 'route', to: '/care/behavioral-activation' },
      });
    }

    for (const def of defusions.slice(0, 20)) {
      docs.push({
        id: `local-act-${def.id}`,
        category: 'Cá nhân',
        title: `Lá trôi trên suối: ${truncateSnippet(def.storyName || def.thought, 46)}`,
        subtitle: truncateSnippet(def.thought, 72),
        keywords: [def.thought, def.storyName, 'la troi tren suoi', 'act'],
        action: { kind: 'route', to: '/companion/act?tab=defusion' },
      });
    }

    for (const entry of listJournalEntries().slice(0, 25)) {
      docs.push({
        id: `local-journal-${entry.id}`,
        category: 'Cá nhân',
        title: `Nhật ký chánh niệm · ${entry.emotionLabel}`,
        subtitle: entry.note
          ? truncateSnippet(entry.note, 72)
          : entry.exerciseTitle
          ? `Sau phiên ${entry.exerciseTitle}`
          : 'Ghi chép cảm xúc sau thực tập',
        keywords: [
          entry.emotionLabel,
          entry.note,
          entry.exerciseTitle ?? '',
          'nhat ky chanh niem',
        ],
        action: { kind: 'route', to: '/practice#mindfulness-journal' },
      });
    }
  } catch {
    // Ignore storage read errors silently so static search always works
  }

  return docs;
}

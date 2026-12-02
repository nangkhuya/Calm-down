import { DAILY_MINDFULNESS_EXERCISES } from '../../data/dailyMindfulness.ts';
import { DHAMMAPADA_VERSES, type DhammapadaVerse } from '../../data/dhammapada.ts';
import { formatMn10PlainText, MN10_CONTEMPLATIONS } from '../../data/mn10Contemplations.ts';
import { VI_COPY } from '../../i18n/vi-VN.ts';
import { PRACTICE_EXERCISES } from '../../modules/mindful-practice/practiceEngine.ts';
import { ACT_VALUE_AREAS, DEFUSION_STORY_EXAMPLES } from '../../modules/self-care/act/actData.ts';
import { SMALL_ACTIVITY_SUGGESTIONS } from '../../modules/self-care/behavioral-activation/behavioralActivationData.ts';
import { CARE_TOOLS } from '../../modules/self-care/careToolsData.ts';
import { COGNITIVE_TRAPS } from '../../modules/self-care/cbt/cognitiveTrapsData.ts';
import {
  BODY_SENSATIONS,
  EMOTION_FAMILIES,
  PRACTICE_STATES,
  VEDANA_OPTIONS,
} from '../../modules/self-care/emotionCatalog.ts';
import { GRATITUDE_STARTER_EXAMPLES, SELF_COMPASSION_LETTER_PARTS } from '../../modules/self-care/self-compassion/selfCompassionData.ts';
import { SLEEP_FACTOR_OPTIONS, WIND_DOWN_STEP_OPTIONS } from '../../modules/self-care/sleep/sleepData.ts';
import { STABILIZE_EXERCISES, STOP_CARDS, TIPP_CARDS } from '../../modules/self-care/stabilize/stabilizeData.ts';
import { BAMBOO_SHADES } from '../audio/bambooLayers.ts';
import { RAIN_SHADES } from '../audio/rainLayers.ts';

export type SearchItemCategory =
  | 'Không gian'
  | 'Kinh Pháp Cú'
  | 'Vườn Tâm'
  | 'Thực tập'
  | 'Bình yên'
  | 'Tâm lý & Kỹ năng'
  | 'Cảm xúc & Tu tập'
  | 'Cá nhân';

export type SearchResultAction =
  | { kind: 'route'; to: string }
  | { kind: 'dhammapada'; verse: DhammapadaVerse };

export interface SearchDocument {
  id: string;
  category: SearchItemCategory;
  title: string;
  subtitle: string;
  keywords: string[];
  action: SearchResultAction;
  popularity?: number;
}

export interface SearchResultItem {
  doc: SearchDocument;
  score: number;
  matchType: 'exact' | 'prefix' | 'contains' | 'fuzzy';
}

interface NormalizedSearchDocument {
  doc: SearchDocument;
  normTitle: string;
  titleWords: string[];
  normSubtitle: string;
  normKeywords: string;
  combinedText: string;
  combinedWords: string[];
  titleBigrams: Map<string, number>;
}

/**
 * Chuẩn hóa chuỗi tiếng Việt (bỏ dấu, đ -> d, chữ thường, gọn khoảng trắng)
 * để hỗ trợ tìm kiếm không dấu và đối chiếu gần đúng.
 */
export function normalizeVietnamese(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(norm: string): string[] {
  return norm ? norm.split(' ').filter(Boolean) : [];
}

function buildBigrams(str: string): Map<string, number> {
  const map = new Map<string, number>();
  const compact = str.replace(/\s+/g, ' ');
  if (compact.length < 2) return map;
  for (let i = 0; i < compact.length - 1; i += 1) {
    const bg = compact.slice(i, i + 2);
    map.set(bg, (map.get(bg) ?? 0) + 1);
  }
  return map;
}

function diceSimilarityFromMaps(a: Map<string, number>, b: Map<string, number>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  let totalA = 0;
  let totalB = 0;
  for (const count of a.values()) totalA += count;
  for (const count of b.values()) totalB += count;
  for (const [bg, countA] of a.entries()) {
    const countB = b.get(bg);
    if (countB) {
      intersection += Math.min(countA, countB);
    }
  }
  return (2 * intersection) / (totalA + totalB);
}

/**
 * Khoảng cách Levenshtein giới hạn cho từng từ (phát hiện lỗi gõ gần đúng).
 */
function boundedLevenshtein(a: string, b: string, maxDist = 2): number {
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const prev = new Array<number>(lb + 1);
  const curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j += 1) prev[j] = j;

  for (let i = 1; i <= la; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      curr[j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    for (let j = 0; j <= lb; j += 1) prev[j] = curr[j];
  }
  return prev[lb];
}

function buildStaticDocuments(): SearchDocument[] {
  const docs: SearchDocument[] = [];

  // 1. Các không gian & trang chính
  docs.push(
    {
      id: 'page-home',
      category: 'Không gian',
      title: 'Trang chủ · AN TÂM',
      subtitle: 'Lời chào theo giờ, đồng hồ Bây Giờ, Kinh Pháp Cú hôm nay và gợi ý thực tập',
      keywords: ['home', 'trang chu', 'dong ho bay gio', 'loi chao', 'an tam', 'chu tieu'],
      action: { kind: 'route', to: '/' },
      popularity: 90,
    },
    {
      id: 'page-care',
      category: 'Không gian',
      title: 'Vườn Tâm',
      subtitle: 'Không gian lưu giữ check-in, gỡ rối CBT, hộp lo lắng, giấc ngủ và tự chăm sóc',
      keywords: ['vuon tam', 'self care', 'cong cu', 'tri lieu', 'cbt', 'act', 'dbt'],
      action: { kind: 'route', to: '/care' },
      popularity: 95,
    },
    {
      id: 'page-companion',
      category: 'Không gian',
      title: 'Đồng hành (Trò chuyện AI điềm tĩnh)',
      subtitle: VI_COPY.companion.subtitle,
      keywords: [
        'dong hanh',
        'ai',
        'tro chuyen',
        'lang nghe',
        'go roi',
        'tiep dat',
        'tu dong',
        'companion',
        'chat',
      ],
      action: { kind: 'route', to: '/companion' },
      popularity: 92,
    },
    ...VI_COPY.companion.modes.map((mode) => ({
      id: `companion-mode-${mode.id}`,
      category: 'Không gian' as const,
      title: `Đồng hành · Chế độ ${mode.label}`,
      subtitle: mode.description,
      keywords: ['dong hanh', 'ai', 'tro chuyen', mode.label, mode.id],
      action: { kind: 'route' as const, to: '/companion' },
    })),
    {
      id: 'page-practice',
      category: 'Không gian',
      title: 'Thực tập chánh niệm',
      subtitle: 'Các bài tập thở 1–3 phút và chánh niệm trong sinh hoạt hằng ngày',
      keywords: ['thuc tap', 'chanh niem', 'thien', 'tho', 'practice', 'mindfulness'],
      action: { kind: 'route', to: '/practice' },
      popularity: 94,
    },
    {
      id: 'page-sanctuary',
      category: 'Không gian',
      title: 'Bình yên · Âm thanh tĩnh lặng',
      subtitle: VI_COPY.sanctuary.subtitle,
      keywords: ['binh yen', 'am thanh', 'thu gian', 'hen gio tat', 'sanctuary', 'sound'],
      action: { kind: 'route', to: '/sanctuary?tab=sounds' },
      popularity: 93,
    },
    {
      id: 'page-one-sutra',
      category: 'Bình yên',
      title: 'Một trang kinh · Đọc & Nghe',
      subtitle: VI_COPY.sanctuary.oneSutraPage.modalSubtitle,
      keywords: ['1 trang kinh', 'mot trang kinh', 'doc kinh', 'nghe kinh', 'nhuvaytoinghe'],
      action: { kind: 'route', to: '/sanctuary?tab=sutra' },
      popularity: 89,
    },
    {
      id: 'page-koi',
      category: 'Bình yên',
      title: 'Hồ Koi tĩnh lặng',
      subtitle: 'Ngắm đàn cá Koi bơi êm ả và tương tác gợn nước trong không gian Bình yên',
      keywords: ['ho koi', 'ca koi', 'nuoc', 'gon song', 'thu gian', 'binh yen', 'koi pond'],
      action: { kind: 'route', to: '/sanctuary?tab=koi' },
      popularity: 88,
    },
    {
      id: 'page-reminders',
      category: 'Không gian',
      title: 'Nhắc lịch & Chuông chánh niệm',
      subtitle: 'Thiết lập lời nhắc nhẹ nhàng trong ngày và chuông tỉnh thức',
      keywords: [
        'nhac lich',
        'chuong chanh niem',
        'khoang dung',
        'thoi khoa',
        'thong bao',
        'reminders',
      ],
      action: { kind: 'route', to: '/reminders' },
      popularity: 80,
    },
    {
      id: 'page-privacy',
      category: 'Không gian',
      title: 'Riêng tư & Cài đặt',
      subtitle: 'Giao diện Ngày/Đêm (Dark Mode), cỡ chữ, khóa mã PIN, xuất/nhập dữ liệu cục bộ',
      keywords: [
        'rieng tu',
        'cai dat',
        'dark mode',
        'light mode',
        'ngay',
        'dem',
        'pin',
        'mat khau',
        'khoa',
        'xuat du lieu',
        'nhap du lieu',
        'xoa du lieu',
        'chuong chanh niem',
        'chu lon',
        'giam chuyen dong',
        'html doc lap',
        'privacy',
        'settings',
      ],
      action: { kind: 'route', to: '/privacy' },
      popularity: 82,
    }
  );

  // 2. Kinh Pháp Cú (tất cả bài kệ + mục hôm nay)
  for (const verse of DHAMMAPADA_VERSES) {
    const cleanVerse = verse.verseVi.replace(/\n/g, ' / ');
    docs.push({
      id: `dhp-${verse.number}`,
      category: 'Kinh Pháp Cú',
      title: `Kinh Pháp Cú · Kệ số ${verse.number} (${verse.chapterVi})`,
      subtitle: cleanVerse,
      keywords: [
        'kinh phap cu',
        'dhammapada',
        `ke ${verse.number}`,
        `dhp ${verse.number}`,
        verse.chapterVi,
        verse.chapterPali,
        verse.paliOpening ?? '',
        verse.reflection,
        verse.sourceRef,
        verse.translator,
      ],
      action: { kind: 'dhammapada', verse },
      popularity: verse.number === 277 || verse.number === 1 ? 86 : 60,
    });
  }

  // 2b. Kinh Niệm Xứ (MN 10)
  for (const item of MN10_CONTEMPLATIONS) {
    docs.push({
      id: `mn10-${item.number}`,
      category: 'Cảm xúc & Tu tập',
      title: formatMn10PlainText(item),
      subtitle: `Kinh Niệm Xứ (Satipaṭṭhāna Sutta · MN 10) · Đề mục ${item.number}/106`,
      keywords: [
        'mn 10',
        'kinh niem xu',
        'tu niem xu',
        'satipatthana',
        item.text,
        item.paliTerm ?? '',
      ],
      action: { kind: 'route', to: '/' },
      popularity: 52,
    });
  }

  // 3. Công cụ Vườn Tâm & Tab phụ
  for (const tool of CARE_TOOLS) {
    if (!tool.enabled) continue;
    docs.push({
      id: `care-tool-${tool.id}`,
      category: 'Vườn Tâm',
      title: tool.title,
      subtitle: `${tool.approach} · ${tool.durationHint} — ${tool.subtitle}`,
      keywords: [
        tool.approach,
        tool.durationHint,
        tool.hub === 'companion' ? 'dong hanh' : 'vuon tam',
      ],
      action: { kind: 'route', to: tool.to },
      popularity: 85,
    });

    if (tool.secondaryLink) {
      docs.push({
        id: `care-tool-${tool.id}-sub`,
        category: 'Vườn Tâm',
        title: `${tool.secondaryLink.label} (${tool.title})`,
        subtitle: tool.subtitle,
        keywords: [tool.title, tool.approach, tool.secondaryLink.label],
        action: { kind: 'route', to: tool.secondaryLink.to },
      });
    }
  }

  // 4. Thực tập hơi thở (4 bài) & Chánh niệm trong sinh hoạt (9 bài)
  for (const ex of PRACTICE_EXERCISES) {
    docs.push({
      id: `practice-${ex.id}`,
      category: 'Thực tập',
      title: `${ex.title} (${ex.durationMinutes} phút)`,
      subtitle: ex.summary,
      keywords: [
        'thuc tap',
        'tho',
        'hoi tho',
        ex.introduction,
        ...ex.cues.map((c) => `${c.title} ${c.guidance}`),
      ],
      action: { kind: 'route', to: `/practice?exercise=${ex.id}` },
      popularity: 84,
    });
  }

  for (const ex of DAILY_MINDFULNESS_EXERCISES) {
    const sensesKeywords = ex.senses
      ? ex.senses.map((s) => `${s.pair} ${s.description}`)
      : [];
    docs.push({
      id: `daily-mindfulness-${ex.id}`,
      category: 'Thực tập',
      title: `${ex.title} · Chánh niệm sinh hoạt (${ex.duration})`,
      subtitle: ex.summary,
      keywords: [
        'chanh niem trong sinh hoat',
        'thuc tap',
        ex.knowing,
        ...ex.steps,
        ...sensesKeywords,
      ],
      action: { kind: 'route', to: `/practice?daily=${encodeURIComponent(ex.id)}` },
      popularity: 72,
    });
  }

  // 5. Không gian âm thanh Bình yên + sắc thái mưa/rừng trúc
  for (const track of VI_COPY.sanctuary.tracks) {
    docs.push({
      id: `sanctuary-track-${track.id}`,
      category: 'Bình yên',
      title: track.title,
      subtitle: track.subtitle,
      keywords: ['binh yen', 'am thanh', 'nghe', 'nhac nen', track.credit ?? ''],
      action: { kind: 'route', to: `/sanctuary?tab=sounds&track=${track.id}` },
      popularity: 83,
    });
  }

  for (const shade of RAIN_SHADES) {
    docs.push({
      id: `rain-shade-${shade.id}`,
      category: 'Bình yên',
      title: `Mưa bên hiên · ${shade.label}`,
      subtitle: shade.description,
      keywords: ['mua ben hien', 'sac thai mua', 'binh yen', 'am thanh mua', shade.label],
      action: { kind: 'route', to: `/sanctuary?tab=sounds&track=rain&rainShade=${shade.id}` },
    });
  }

  for (const shade of BAMBOO_SHADES) {
    docs.push({
      id: `bamboo-shade-${shade.id}`,
      category: 'Bình yên',
      title: `Rừng trúc đêm · ${shade.label}`,
      subtitle: shade.description,
      keywords: ['rung truc dem', 'sac thai rung truc', 'binh yen', shade.label],
      action: { kind: 'route', to: `/sanctuary?tab=sounds&track=bamboo-night&bambooShade=${shade.id}` },
    });
  }

  // 6. Kiến thức & Kỹ năng (10 bẫy tư duy, Ổn định ngay, ACT, Kích hoạt hành vi, Tự thương mình, Giấc ngủ)
  for (const trap of COGNITIVE_TRAPS) {
    docs.push({
      id: `trap-${trap.id}`,
      category: 'Tâm lý & Kỹ năng',
      title: `Bẫy tư duy: ${trap.name}`,
      subtitle: trap.oneSentenceDescription,
      keywords: [
        '10 bay tu duy',
        'cbt',
        'go roi suy nghi',
        trap.everydayExample,
        ...trap.reflectionQuestions,
      ],
      action: { kind: 'route', to: '/care/cognitive-traps' },
      popularity: 70,
    });
  }

  for (const ex of STABILIZE_EXERCISES) {
    docs.push({
      id: `stabilize-${ex.id}`,
      category: 'Tâm lý & Kỹ năng',
      title: `${ex.title} (${ex.approach})`,
      subtitle: `${ex.durationHint} · ${ex.description}`,
      keywords: ['on dinh ngay', 'xoa diu', 'cap cuu tinh than', ex.shortTitle, ex.shortDescription],
      action: { kind: 'route', to: '/companion/stabilize' },
      popularity: 75,
    });
  }

  for (const card of TIPP_CARDS) {
    docs.push({
      id: `tipp-${card.letter}`,
      category: 'Tâm lý & Kỹ năng',
      title: `TIPP · ${card.title}`,
      subtitle: card.guidance,
      keywords: ['tipp', 'dbt', 'on dinh ngay', card.badge],
      action: { kind: 'route', to: '/companion/stabilize' },
    });
  }

  for (const card of STOP_CARDS) {
    docs.push({
      id: `stop-${card.letter}`,
      category: 'Tâm lý & Kỹ năng',
      title: `STOP · ${card.title}`,
      subtitle: card.guidance,
      keywords: ['stop', 'dbt', 'on dinh ngay', 'dung lai'],
      action: { kind: 'route', to: '/companion/stabilize' },
    });
  }

  for (const area of ACT_VALUE_AREAS) {
    docs.push({
      id: `act-area-${area.id}`,
      category: 'Tâm lý & Kỹ năng',
      title: `Giá trị sống (ACT): ${area.name}`,
      subtitle: `${area.description} Gợi ý: ${area.suggestedAction}`,
      keywords: ['act', 'gia tri song', 'la troi tren suoi', 'tach khoi suy nghi', area.sampleIntention],
      action: { kind: 'route', to: '/companion/act' },
    });
  }

  docs.push({
    id: 'act-defusion',
    category: 'Tâm lý & Kỹ năng',
    title: 'Lá trôi trên suối & Đặt tên câu chuyện (ACT)',
    subtitle: 'Quan sát ý nghĩ đang đi qua mà không bị cuốn trôi theo câu chuyện của tâm trí.',
    keywords: ['la troi tren suoi', 'tach khoi suy nghi', 'act', ...DEFUSION_STORY_EXAMPLES],
    action: { kind: 'route', to: '/companion/act?tab=defusion' },
    popularity: 76,
  });

  for (const step of WIND_DOWN_STEP_OPTIONS) {
    docs.push({
      id: `sleep-step-${step.id}`,
      category: 'Tâm lý & Kỹ năng',
      title: `Thư giãn trước ngủ: ${step.title}`,
      subtitle: step.description,
      keywords: ['giac ngu', 'thien ngu', 'kho ngu', 'mat ngu', 'truoc ngu', 'sleep'],
      action: { kind: 'route', to: step.linkTo ?? '/companion/sleep' },
    });
  }

  docs.push({
    id: 'sleep-factors-overview',
    category: 'Tâm lý & Kỹ năng',
    title: 'Nhật ký giấc ngủ & Yếu tố ảnh hưởng',
    subtitle: SLEEP_FACTOR_OPTIONS.map((f) => f.label).join(' · '),
    keywords: ['nhat ky giac ngu', 'ca phe', 'man hinh', 'lo nghi', 'tam am', 'ngu ngon'],
    action: { kind: 'route', to: '/companion/sleep' },
  });

  for (const suggestion of SMALL_ACTIVITY_SUGGESTIONS) {
    docs.push({
      id: `ba-${suggestion.id}`,
      category: 'Tâm lý & Kỹ năng',
      title: `Việc nhỏ nâng tâm trạng: ${suggestion.title}`,
      subtitle: `Khoảng ${suggestion.durationMinutes} phút · Kích hoạt hành vi`,
      keywords: ['kich hoat hanh vi', 'lich tuan', 'nang tam trang', 'viec nho'],
      action: { kind: 'route', to: '/care/behavioral-activation' },
    });
  }

  docs.push({
    id: 'self-compassion-letter-guide',
    category: 'Tâm lý & Kỹ năng',
    title: 'Viết thư tự thương mình (3 bước dịu dàng)',
    subtitle: SELF_COMPASSION_LETTER_PARTS.map((p) => p.title).join(' · '),
    keywords: ['tu thuong minh', 'viet thu', 'diu dang voi ban than', ...GRATITUDE_STARTER_EXAMPLES],
    action: { kind: 'route', to: '/care/self-compassion' },
  });

  // 7. Cảm xúc, Sắc thái, Cảm giác thân & Trạng thái tu tập
  for (const family of EMOTION_FAMILIES) {
    docs.push({
      id: `emotion-${family.id}`,
      category: 'Cảm xúc & Tu tập',
      title: `Cảm xúc: ${family.label}`,
      subtitle: `${family.gloss} (${family.nuances.map((n) => n.label).join(', ')})`,
      keywords: [
        'check in',
        'cam xuc',
        family.label,
        ...family.nuances.map((n) => `${n.label} ${n.gloss}`),
      ],
      action: { kind: 'route', to: '/care/check-in' },
    });
  }

  for (const state of PRACTICE_STATES) {
    docs.push({
      id: `practice-state-${state.id}`,
      category: 'Cảm xúc & Tu tập',
      title: `Trạng thái tu tập: ${state.label} (${state.sub})`,
      subtitle: state.gloss,
      keywords: ['hanh gia', 'tu tap', 'check in', 'thien', state.label, state.sub],
      action: { kind: 'route', to: '/care/check-in' },
    });
  }

  for (const vedana of VEDANA_OPTIONS) {
    docs.push({
      id: `vedana-${vedana.id}`,
      category: 'Cảm xúc & Tu tập',
      title: `Cảm thọ: ${vedana.label} (${vedana.sub})`,
      subtitle: 'Ghi nhận cảm thọ chung trong chế độ Hành giả (Check-in 30 giây).',
      keywords: ['cam tho', 'lac tho', 'kho tho', 'xa tho', 'hanh gia', 'check in'],
      action: { kind: 'route', to: '/care/check-in' },
    });
  }

  docs.push({
    id: 'body-sensations-checkin',
    category: 'Cảm xúc & Tu tập',
    title: 'Cảm giác nơi thân (Check-in tinh tế)',
    subtitle: BODY_SENSATIONS.map((b) => b.label).join(' · '),
    keywords: ['cam giac noi than', 'nang nguc', 'bung that', 'vai gay cung', 'tim dap nhanh'],
    action: { kind: 'route', to: '/care/check-in' },
  });

  return docs;
}

export const STATIC_SEARCH_DOCUMENTS: readonly SearchDocument[] = buildStaticDocuments();

function prepareDocument(doc: SearchDocument): NormalizedSearchDocument {
  const normTitle = normalizeVietnamese(doc.title);
  const normSubtitle = normalizeVietnamese(doc.subtitle);
  const normKeywords = normalizeVietnamese(doc.keywords.join(' '));
  const combinedText = `${normTitle} ${normSubtitle} ${normKeywords}`.trim();
  const titleWords = tokenize(normTitle);
  const combinedWords = Array.from(new Set(tokenize(combinedText)));

  return {
    doc,
    normTitle,
    titleWords,
    normSubtitle,
    normKeywords,
    combinedText,
    combinedWords,
    titleBigrams: buildBigrams(normTitle),
  };
}

const PREPARED_STATIC_DOCS: NormalizedSearchDocument[] = STATIC_SEARCH_DOCUMENTS.map(prepareDocument);

export function getSuggestedDefaultResults(limit = 7): SearchResultItem[] {
  return [...STATIC_SEARCH_DOCUMENTS]
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
    .slice(0, limit)
    .map((doc) => ({
      doc,
      score: doc.popularity ?? 0,
      matchType: 'exact' as const,
    }));
}

/**
 * Tìm kiếm toàn ứng dụng với hỗ trợ tiếng Việt không dấu và gợi ý tương đồng.
 */
export function searchAppContent(
  rawQuery: string,
  extraDocs: SearchDocument[] = [],
  limit = 14
): SearchResultItem[] {
  const nq = normalizeVietnamese(rawQuery);
  if (!nq) {
    return getSuggestedDefaultResults(Math.min(limit, 7));
  }

  const qTokens = tokenize(nq);
  const qBigrams = buildBigrams(nq);
  const allPrepared =
    extraDocs.length > 0
      ? [...PREPARED_STATIC_DOCS, ...extraDocs.map(prepareDocument)]
      : PREPARED_STATIC_DOCS;

  const scored: SearchResultItem[] = [];

  for (const item of allPrepared) {
    let score = 0;
    let matchType: SearchResultItem['matchType'] = 'fuzzy';

    // 1. Exact & prefix & substring in title
    if (item.normTitle === nq) {
      score += 140;
      matchType = 'exact';
    } else if (item.normTitle.startsWith(nq) || item.titleWords.some((w) => w.startsWith(nq))) {
      score += 105;
      matchType = 'prefix';
    } else if (item.normTitle.includes(nq)) {
      score += 88;
      matchType = 'contains';
    } else if (item.normSubtitle.includes(nq)) {
      score += 64;
      matchType = 'contains';
    } else if (item.normKeywords.includes(nq)) {
      score += 56;
      matchType = 'contains';
    }

    // 2. Multi-token match & fuzzy token similarity
    let matchedTokenWeight = 0;
    for (const qt of qTokens) {
      if (item.titleWords.some((tw) => tw === qt)) {
        matchedTokenWeight += 1.0;
      } else if (item.titleWords.some((tw) => tw.startsWith(qt))) {
        matchedTokenWeight += 0.85;
      } else if (item.normTitle.includes(qt)) {
        matchedTokenWeight += 0.72;
      } else if (item.combinedWords.some((cw) => cw === qt || cw.startsWith(qt))) {
        matchedTokenWeight += 0.6;
      } else if (item.combinedText.includes(qt)) {
        matchedTokenWeight += 0.48;
      } else if (qt.length >= 3) {
        // Fuzzy typo tolerance per query token
        const maxDist = qt.length >= 6 ? 2 : 1;
        let bestWordSim = 0;
        for (const cw of item.combinedWords) {
          if (Math.abs(cw.length - qt.length) > maxDist) continue;
          const dist = boundedLevenshtein(qt, cw, maxDist);
          if (dist <= maxDist) {
            const sim = 1 - dist / Math.max(qt.length, cw.length);
            if (sim > bestWordSim) bestWordSim = sim;
          }
        }
        if (bestWordSim > 0) {
          matchedTokenWeight += bestWordSim * 0.45;
        }
      }
    }

    const tokenCoverage = qTokens.length > 0 ? matchedTokenWeight / qTokens.length : 0;
    if (tokenCoverage > 0) {
      score += tokenCoverage * 54;
      if (matchType === 'fuzzy' && tokenCoverage >= 0.7) {
        matchType = 'contains';
      }
    }

    // 3. Bigram Dice similarity against title for partial/reordered phrasing
    if (nq.length >= 2) {
      const dice = diceSimilarityFromMaps(qBigrams, item.titleBigrams);
      if (dice >= 0.34) {
        score += dice * 36;
      }
    }

    // Only accept sufficiently relevant or similar items
    const minThreshold = nq.length <= 2 ? 40 : 22;
    if (score >= minThreshold) {
      const popularityBonus = (item.doc.popularity ?? 50) * 0.08;
      scored.push({
        doc: item.doc,
        score: score + popularityBonus,
        matchType,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

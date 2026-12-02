import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, BookOpen, Search, X } from 'lucide-react';
import type { DhammapadaVerse } from '../../data/dhammapada.ts';
import { usePreferences } from '../../hooks/usePreferences.tsx';
import { useReminders } from '../../hooks/useReminders.tsx';
import { getHomeDateMeta } from '../../modules/home/homeHelpers.ts';
import {
  searchAppContent,
  type SearchDocument,
  type SearchResultItem,
} from '../../services/search/globalSearch.ts';
import { loadLocalSearchDocuments } from '../../services/search/localRecordsSearch.ts';
import {
  CompanionIcon,
  GardenIcon,
  HomeIcon,
  MealIcon,
  MeditationIcon,
  TeaIcon,
} from '../artwork/index.ts';
import { DhammapadaModal } from '../dhammapada/DhammapadaModal.tsx';

export const GlobalSearchBar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { preferences } = usePreferences();
  const { state: reminderState } = useReminders();

  const isKoiPondScreen =
    location.pathname === '/sanctuary' &&
    new URLSearchParams(location.search).get('tab') === 'koi';

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [localDocs, setLocalDocs] = useState<SearchDocument[]>([]);
  const [activeDhammapada, setActiveDhammapada] = useState<DhammapadaVerse | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);

  const prefersReduced =
    preferences.reducedOtherMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Nạp các ghi chú / lịch cục bộ trên thiết bị mỗi khi mở bảng tìm kiếm
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void loadLocalSearchDocuments(reminderState.activities).then((docs) => {
      if (active) setLocalDocs(docs);
    });
    return () => {
      active = false;
    };
  }, [isOpen, reminderState.activities]);

  // Focus vào ô nhập khi mở ra
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, prefersReduced ? 10 : 70);
    return () => window.clearTimeout(timer);
  }, [isOpen, prefersReduced]);

  // Tự đóng khi chuyển trang
  useEffect(() => {
    setIsOpen(false);
    setQuery('');
    setActiveIndex(0);
  }, [location.pathname, location.search]);

  // Phím tắt Ctrl+K / Cmd+K hoặc "/" để mở nhanh (vô hiệu hóa khi ở Hồ Koi)
  useEffect(() => {
    if (isKoiPondScreen) return;

    const handleGlobalKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsOpen((prev) => !prev);
        return;
      }

      if (!isEditable && event.key === '/' && !isOpen) {
        event.preventDefault();
        setIsOpen(true);
        return;
      }

      if (event.key === 'Escape' && isOpen) {
        event.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [isOpen, isKoiPondScreen]);

  const results = useMemo<SearchResultItem[]>(() => {
    if (!isOpen) return [];
    return searchAppContent(query, localDocs, 14);
  }, [isOpen, query, localDocs]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, isOpen]);

  const handleSelectResult = (item: SearchResultItem) => {
    const { action } = item.doc;
    setIsOpen(false);
    setQuery('');
    if (action.kind === 'dhammapada') {
      setActiveDhammapada(action.verse);
      return;
    }
    navigate(action.to);
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const chosen = results[activeIndex] ?? results[0];
      if (chosen) {
        handleSelectResult(chosen);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
    }
  };

  const dateLabel = useMemo(() => {
    const meta = getHomeDateMeta(new Date());
    return `${meta.solarLabel} ${meta.lunarLabel}`;
  }, []);

  const hasQuery = query.trim().length > 0;

  if (isKoiPondScreen) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Tìm kiếm toàn ứng dụng"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        title="Tìm kiếm (Ctrl+K hoặc /)"
        className="zen-btn-glass min-h-[42px] min-w-[42px] shrink-0 text-ink-soft hover:text-ink sm:min-h-[44px] sm:min-w-[44px]"
      >
        <Search className="h-4 w-4" strokeWidth={1.65} aria-hidden="true" />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0 }}
                transition={{ duration: prefersReduced ? 0.01 : 0.16 }}
                role="dialog"
                aria-modal="true"
                aria-label="Tìm kiếm toàn ứng dụng AN TÂM"
                onClick={(event) => {
                  if (event.target === event.currentTarget) {
                    setIsOpen(false);
                  }
                }}
                className="fixed inset-0 z-[90] flex items-start justify-center bg-[var(--backdrop-scrim)] px-3 pt-16 backdrop-blur-xs sm:px-6 sm:pt-24"
              >
                <motion.div
                  initial={
                    prefersReduced ? { opacity: 1 } : { opacity: 0, y: -10, scale: 0.98 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }
                  }
                  transition={
                    prefersReduced
                      ? { duration: 0.01 }
                      : { duration: 0.18, ease: [0.16, 1, 0.3, 1] }
                  }
                  className="w-full max-w-lg overflow-hidden rounded-[22px] border border-hairline bg-surface shadow-[0_24px_60px_-14px_rgba(43,42,38,0.28)] dark:shadow-[0_24px_60px_-14px_rgba(0,0,0,0.72)]"
                >
                  {/* Thanh nhập liệu */}
                  <div className="flex items-center gap-2.5 border-b border-hairline px-3.5 py-2.5 sm:px-4 sm:py-3">
                    <Search
                      className="h-[18px] w-[18px] shrink-0 text-sage-deep"
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                    <input
                      ref={inputRef}
                      type="search"
                      role="combobox"
                      aria-expanded={isOpen}
                      aria-controls="global-search-results"
                      aria-autocomplete="list"
                      aria-activedescendant={
                        results[activeIndex]
                          ? `global-search-option-${activeIndex}`
                          : undefined
                      }
                      aria-label="Tìm kiếm nội dung trong toàn ứng dụng AN TÂM"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={handleInputKeyDown}
                      placeholder="Tìm bài tập, Vườn Tâm, âm thanh, kinh..."
                      className="min-h-[36px] min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-faint focus:outline-none [&::-webkit-search-cancel-button]:hidden"
                    />
                    {query.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuery('');
                          inputRef.current?.focus();
                        }}
                        aria-label="Xóa từ khóa tìm kiếm"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs text-ink-faint transition-colors hover:bg-black/[0.05] hover:text-ink dark:hover:bg-white/[0.08]"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      aria-label="Đóng bảng tìm kiếm"
                      className="flex h-9 shrink-0 items-center justify-center rounded-xl border border-hairline bg-paper px-2.5 text-xs font-medium text-ink-soft transition-colors hover:text-ink"
                    >
                      <span className="sm:hidden">Đóng</span>
                      <span className="hidden font-mono-tabular text-[11px] sm:inline">Esc</span>
                    </button>
                  </div>

                  {/* Trạng thái gợi ý */}
                  <div className="flex items-center justify-between border-b border-hairline/70 bg-paper/55 px-4 py-2 text-[11px] text-ink-faint">
                    <span>
                      {hasQuery
                        ? results.length > 0
                          ? `${results.length} gợi ý tương đồng`
                          : 'Không có kết quả khớp hoàn toàn'
                        : 'Gợi ý nhanh toàn ứng dụng'}
                    </span>
                    <span className="hidden font-mono-tabular sm:inline">
                      ↑↓ chọn · Enter mở · ⌘K
                    </span>
                  </div>

                  {/* Danh sách kết quả */}
                  <div id="global-search-results">
                    {results.length > 0 ? (
                      <div
                        role="listbox"
                        aria-label="Kết quả tìm kiếm"
                        className="zen-scrollbar max-h-[min(58dvh,420px)] divide-y divide-hairline/75 overflow-y-auto py-1"
                      >
                        {results.map((item, idx) => {
                          const isActive = idx === activeIndex;
                          const isDhammapada = item.doc.action.kind === 'dhammapada';
                          return (
                            <button
                              key={item.doc.id}
                              id={`global-search-option-${idx}`}
                              type="button"
                              role="option"
                              aria-selected={isActive}
                              onMouseEnter={() => setActiveIndex(idx)}
                              onClick={() => handleSelectResult(item)}
                              className={`flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                                isActive
                                  ? 'bg-mist/70 dark:bg-white/[0.08]'
                                  : 'hover:bg-paper/80 dark:hover:bg-white/[0.04]'
                              }`}
                            >
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center gap-1.5 text-[11px] text-sage-deep">
                                  {isDhammapada ? (
                                    <BookOpen
                                      className="h-3 w-3 shrink-0"
                                      strokeWidth={1.6}
                                      aria-hidden="true"
                                    />
                                  ) : item.doc.id === 'daily-mindfulness-an' ||
                                    item.doc.id === 'daily-mindfulness-uong' ? (
                                    <MealIcon className="h-3 w-3 shrink-0" />
                                  ) : item.doc.id === 'page-home' ? (
                                    <HomeIcon className="h-3 w-3 shrink-0" />
                                  ) : item.doc.id === 'page-care' ||
                                    item.doc.category === 'Vườn Tâm' ? (
                                    <GardenIcon className="h-3 w-3 shrink-0" />
                                  ) : item.doc.id === 'page-companion' ||
                                    item.doc.id.startsWith('companion-mode-') ? (
                                    <CompanionIcon className="h-3 w-3 shrink-0" />
                                  ) : item.doc.id === 'page-practice' ||
                                    item.doc.category === 'Thực tập' ? (
                                    <MeditationIcon className="h-3 w-3 shrink-0" />
                                  ) : item.doc.id === 'page-sanctuary' ||
                                    item.doc.category === 'Bình yên' ? (
                                    <TeaIcon className="h-3 w-3 shrink-0" />
                                  ) : null}
                                  <span>{item.doc.category}</span>
                                  {item.matchType === 'fuzzy' && hasQuery && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-ink-faint">gần giống</span>
                                    </>
                                  )}
                                </div>
                                <p className="truncate text-sm font-medium text-ink">
                                  {item.doc.title}
                                </p>
                                <p className="line-clamp-1 text-xs text-ink-soft">
                                  {item.doc.subtitle}
                                </p>
                              </div>
                              <ArrowUpRight
                                className={`h-4 w-4 shrink-0 transition-opacity ${
                                  isActive
                                    ? 'text-sage-deep opacity-100'
                                    : 'text-ink-faint opacity-55'
                                }`}
                                strokeWidth={1.6}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="px-4 py-7 text-center">
                        <p className="text-sm font-medium text-ink">
                          Chưa tìm thấy mục nào khớp với “{query.trim()}”
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
                          Bạn có thể thử từ ngắn hơn hoặc không dấu như “kinh phap cu”, “mua ben hien”, “bay tu duy”, “ho koi”, “giac ngu”, hay “khoang tho”.
                        </p>
                      </div>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {activeDhammapada && (
        <DhammapadaModal
          open={Boolean(activeDhammapada)}
          verse={activeDhammapada}
          dateLabel={dateLabel}
          onClose={() => setActiveDhammapada(null)}
        />
      )}
    </>
  );
};

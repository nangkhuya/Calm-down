import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { DhammapadaModal } from '../dhammapada/DhammapadaModal.tsx';

const COLLAPSED_SIZE = 46;
const MAX_EXPANDED_WIDTH = 380;

function computeExpandedWidth(): number {
  if (typeof window === 'undefined') return MAX_EXPANDED_WIDTH;
  const horizontalMargin = window.innerWidth >= 768 ? 96 : 32;
  return Math.max(240, Math.min(MAX_EXPANDED_WIDTH, window.innerWidth - horizontalMargin));
}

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
  const [expandedWidth, setExpandedWidth] = useState<number>(() => computeExpandedWidth());
  const [localDocs, setLocalDocs] = useState<SearchDocument[]>([]);
  const [activeDhammapada, setActiveDhammapada] = useState<DhammapadaVerse | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const prefersReduced =
    preferences.reducedMotion ||
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Cập nhật độ rộng tối đa khi xoay màn hình / đổi kích thước cửa sổ
  useEffect(() => {
    const handleResize = () => {
      setExpandedWidth(computeExpandedWidth());
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Nạp các ghi chú / lịch cục bộ trên thiết bị mỗi khi mở thanh tìm kiếm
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
    }, prefersReduced ? 10 : 90);
    return () => window.clearTimeout(timer);
  }, [isOpen, prefersReduced]);

  // Tự thu gọn khi chuyển trang
  useEffect(() => {
    setIsOpen(false);
    setQuery('');
    setActiveIndex(0);
  }, [location.pathname, location.search]);

  // Đóng khi nhấn ra ngoài
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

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
        setIsOpen(true);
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
      <div
        ref={containerRef}
        className="pointer-events-auto relative flex flex-col items-end"
      >
        {/* Nút tròn mặc định mở rộng dần sang bên trái khi click */}
        <motion.div
          initial={false}
          animate={{
            width: isOpen ? expandedWidth : COLLAPSED_SIZE,
            height: isOpen ? 48 : COLLAPSED_SIZE,
            borderRadius: isOpen ? 16 : 999,
          }}
          transition={
            prefersReduced
              ? { duration: 0.01 }
              : {
                  type: 'spring',
                  stiffness: 420,
                  damping: 34,
                  mass: 0.85,
                }
          }
          className={`relative ml-auto flex origin-right items-center overflow-hidden border transition-colors duration-200 ${
            isOpen
              ? 'border-black/[0.08] bg-white shadow-[0_14px_34px_-10px_rgba(43,42,38,0.22),0_4px_12px_-4px_rgba(43,42,38,0.08)] dark:border-white/[0.14] dark:bg-[#2A2823] dark:shadow-[0_16px_38px_-10px_rgba(0,0,0,0.62)]'
              : 'border-black/[0.07] bg-white shadow-[0_8px_22px_-6px_rgba(43,42,38,0.20),0_2px_6px_-1px_rgba(43,42,38,0.08)] hover:bg-[#FCFBF8] dark:border-white/[0.12] dark:bg-[#2D2B25] dark:shadow-[0_10px_24px_-6px_rgba(0,0,0,0.55)] dark:hover:bg-[#35322B]'
          }`}
        >
          {!isOpen ? (
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              aria-label="Tìm kiếm toàn ứng dụng"
              title="Tìm kiếm (Ctrl+K hoặc /)"
              className="flex h-full w-full cursor-pointer items-center justify-center text-[#1F1E1B] transition-transform duration-150 active:scale-95 dark:text-[#EDE6D8]"
            >
              <Search className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden="true" />
            </button>
          ) : (
            <div className="flex h-full w-full items-center gap-2.5 pl-3.5 pr-2">
              <Search
                className="h-[18px] w-[18px] shrink-0 text-[#1F1E1B] dark:text-[#EDE6D8]"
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
                  results[activeIndex] ? `global-search-option-${activeIndex}` : undefined
                }
                aria-label="Tìm kiếm nội dung trong toàn ứng dụng AN TÂM"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Tìm kiếm trong AN TÂM..."
                className="min-w-0 flex-1 bg-transparent text-sm text-[#1F1E1B] placeholder:text-[#7A756B] focus:outline-none dark:text-[#EDE6D8] dark:placeholder:text-[#9C9586] [&::-webkit-search-cancel-button]:hidden"
              />
              <button
                type="button"
                onClick={() => {
                  if (query.length > 0) {
                    setQuery('');
                    inputRef.current?.focus();
                  } else {
                    setIsOpen(false);
                  }
                }}
                aria-label={query.length > 0 ? 'Xóa từ khóa tìm kiếm' : 'Đóng thanh tìm kiếm'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#6B665C] transition-colors hover:bg-black/[0.05] hover:text-[#1F1E1B] dark:text-[#A39C8D] dark:hover:bg-white/[0.08] dark:hover:text-[#EDE6D8]"
              >
                <X className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
          )}
        </motion.div>

        {/* Bảng gợi ý kết quả tương đồng khi gõ */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              id="global-search-results"
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.98 }}
              transition={
                prefersReduced
                  ? { duration: 0.01 }
                  : { duration: 0.16, ease: [0.16, 1, 0.3, 1] }
              }
              style={{ width: expandedWidth }}
              className="mt-2 origin-top-right overflow-hidden rounded-2xl border border-black/[0.07] bg-white/97 shadow-[0_20px_48px_-14px_rgba(43,42,38,0.24)] backdrop-blur-xl dark:border-white/[0.12] dark:bg-[#26241F]/97 dark:shadow-[0_22px_52px_-14px_rgba(0,0,0,0.68)]"
            >
              <div className="flex items-center justify-between border-b border-hairline px-3.5 py-2 text-[11px] text-ink-faint">
                <span>
                  {hasQuery
                    ? results.length > 0
                      ? `${results.length} gợi ý tương đồng`
                      : 'Không có kết quả khớp hoàn toàn'
                    : 'Gợi ý nhanh toàn ứng dụng'}
                </span>
                <span className="hidden font-mono-tabular sm:inline">↑↓ · Enter · Esc</span>
              </div>

              {results.length > 0 ? (
                <div
                  role="listbox"
                  aria-label="Kết quả tìm kiếm"
                  className="no-scrollbar max-h-[min(58dvh,420px)] divide-y divide-hairline overflow-y-auto py-1"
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
                        className={`flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                          isActive
                            ? 'bg-[#E3EAE1]/65 dark:bg-white/[0.08]'
                            : 'hover:bg-[#F6F1E7]/75 dark:hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-[11px] text-sage-deep">
                            {isDhammapada && (
                              <BookOpen className="h-3 w-3 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                            )}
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
                          className={`mt-1 h-4 w-4 shrink-0 transition-opacity ${
                            isActive ? 'text-sage-deep opacity-100' : 'text-ink-faint opacity-55'
                          }`}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="px-4 py-6 text-center">
                  <p className="text-sm font-medium text-ink">
                    Chưa tìm thấy mục nào khớp với “{query.trim()}”
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                    Bạn có thể thử từ ngắn hơn hoặc không dấu như “kinh phap cu”, “mua ben hien”, “bay tu duy”, “ho koi”, “giac ngu”, hay “khoang tho”.
                  </p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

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

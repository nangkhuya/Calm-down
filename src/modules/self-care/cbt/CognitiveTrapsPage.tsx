import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, HelpCircle, Search } from 'lucide-react';
import { TherapyDisclaimer } from '../../../components/safety/SafetyNotice.tsx';
import { COGNITIVE_TRAPS } from './cognitiveTrapsData.ts';

export const CognitiveTrapsPage: React.FC = () => {
  const [query, setQuery] = useState('');

  const filteredTraps = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean) return COGNITIVE_TRAPS;
    return COGNITIVE_TRAPS.filter(
      (item) =>
        item.name.toLowerCase().includes(clean) ||
        item.oneSentenceDescription.toLowerCase().includes(clean) ||
        item.everydayExample.toLowerCase().includes(clean)
    );
  }, [query]);

  return (
    <div className="animate-view-enter mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/care"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 py-1 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Chăm sóc tâm</span>
        </Link>

        <Link
          to="/care/cbt"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)]"
        >
          <span>Mở Gỡ rối suy nghĩ (CBT)</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <header className="max-w-2xl space-y-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)]">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          <span>Từ điển tham khảo CBT · Tự nhận diện dịu nhẹ</span>
        </div>
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          10 bẫy tư duy thường gặp
        </h1>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          Ai trong chúng ta đôi lúc cũng rơi vào những lối mòn suy nghĩ tự động khi mệt mỏi hay lo âu. Danh sách này chỉ để bạn tham khảo và tự gọi tên nhẹ nhàng — không phải để tự trách hay đánh giá đúng sai.
        </p>
      </header>

      {/* Search bar */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
          aria-hidden="true"
        />
        <label htmlFor="cognitive-traps-search" className="sr-only">
          Tìm kiếm bẫy tư duy
        </label>
        <input
          id="cognitive-traps-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm theo tên hoặc ví dụ (ví dụ: thảm họa, đọc suy nghĩ, phải/nên...)"
          className="min-h-[44px] w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
        />
      </div>

      {filteredTraps.length === 0 ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center">
          <p className="text-sm text-[var(--text-secondary)]">
            Không tìm thấy bẫy tư duy nào khớp với “{query}”.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-4 min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            Xem lại cả 10 mục
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filteredTraps.map((trap, index) => (
            <article
              key={trap.id}
              className="flex flex-col justify-between space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6"
            >
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                    {trap.name}
                  </h2>
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                    #{index + 1}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {trap.oneSentenceDescription}
                </p>

                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    Ví dụ đời thường
                  </div>
                  <p className="mt-1 text-xs italic leading-relaxed text-[var(--text-primary)]">
                    {trap.everydayExample}
                  </p>
                </div>
              </div>

              <div className="space-y-2 border-t border-[var(--border-hairline)] pt-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary)]">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Câu hỏi gợi ý tự soi lại</span>
                </div>
                <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {trap.reflectionQuestions.map((q) => (
                    <li key={q} className="flex gap-2">
                      <span aria-hidden="true">·</span>
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      )}

      <TherapyDisclaimer />
    </div>
  );
};

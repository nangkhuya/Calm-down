import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Slash,
  Strikethrough,
  X,
} from 'lucide-react';
import {
  MAX_BOOKSHELF_NOTE_LETTERS,
  NOTE_FULL_NOTICE,
  WARNING_BOOKSHELF_NOTE_LETTERS,
  type BookshelfBlock,
  type BookshelfBlockType,
  type InlineRun,
} from './bookshelfTypes.ts';
import {
  countBlocksLetters,
  countUnicodeLetters,
  createBlockId,
  createEmptyBlock,
  getBlockPlainText,
  mergeAdjacentRuns,
  normalizeUnicodeNfc,
  parseInlineMarkdown,
  runsToPlainText,
  trimTextToLetterBudget,
} from './bookshelfUtils.ts';

interface SlashOption {
  type: BookshelfBlockType;
  label: string;
  hint: string;
  keywords: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}

const SLASH_OPTIONS: readonly SlashOption[] = [
  { type: 'paragraph', label: 'Đoạn văn', hint: 'Chữ viết tự nhiên', keywords: 'doan van paragraph text', icon: Pilcrow },
  { type: 'h1', label: 'Tiêu đề 1', hint: 'Mục lớn', keywords: 'tieu de 1 h1 lon', icon: Heading1 },
  { type: 'h2', label: 'Tiêu đề 2', hint: 'Mục vừa', keywords: 'tieu de 2 h2 vua', icon: Heading2 },
  { type: 'h3', label: 'Tiêu đề 3', hint: 'Mục nhỏ', keywords: 'tieu de 3 h3 nho', icon: Heading3 },
  { type: 'bullet', label: 'Danh sách chấm', hint: 'Ý liệt kê dịu nhẹ', keywords: 'danh sach cham bullet list', icon: List },
  { type: 'numbered', label: 'Danh sách số', hint: 'Thứ tự 1, 2, 3', keywords: 'danh sach so numbered list', icon: ListOrdered },
  { type: 'checklist', label: 'Checklist', hint: 'Việc nhỏ cần nhớ', keywords: 'checklist todo viec', icon: ListChecks },
  { type: 'quote', label: 'Trích dẫn', hint: 'Một câu đáng giữ', keywords: 'trich dan quote', icon: Quote },
  { type: 'divider', label: 'Đường kẻ', hint: 'Ngắt đoạn nhẹ nhàng', keywords: 'duong ke divider hr line', icon: Minus },
] as const;

function appendRunsToFragment(runs: readonly InlineRun[], target: Node): void {
  for (const run of runs) {
    if (!run.text) continue;
    let node: Node = document.createTextNode(run.text);
    if (run.strike) {
      const s = document.createElement('s');
      s.appendChild(node);
      node = s;
    }
    if (run.italic) {
      const em = document.createElement('em');
      em.appendChild(node);
      node = em;
    }
    if (run.bold) {
      const strong = document.createElement('strong');
      strong.appendChild(node);
      node = strong;
    }
    target.appendChild(node);
  }
}

function readRunsFromElement(el: HTMLElement): InlineRun[] {
  const runs: InlineRun[] = [];

  const walk = (
    node: Node,
    style: { bold?: boolean; italic?: boolean; strike?: boolean }
  ) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const val = normalizeUnicodeNfc(node.textContent ?? '');
      if (val) {
        runs.push({
          text: val,
          ...(style.bold ? { bold: true } : {}),
          ...(style.italic ? { italic: true } : {}),
          ...(style.strike ? { strike: true } : {}),
        });
      }
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const elem = node as HTMLElement;
    const tag = elem.tagName.toLowerCase();
    if (tag === 'br') return;

    const nextStyle = {
      bold: style.bold || tag === 'b' || tag === 'strong' || elem.style.fontWeight === 'bold' || Number(elem.style.fontWeight) >= 600,
      italic: style.italic || tag === 'i' || tag === 'em' || elem.style.fontStyle === 'italic',
      strike:
        style.strike ||
        tag === 's' ||
        tag === 'del' ||
        tag === 'strike' ||
        elem.style.textDecoration.includes('line-through'),
    };

    for (const child of Array.from(elem.childNodes)) {
      walk(child, nextStyle);
    }
  };

  for (const child of Array.from(el.childNodes)) {
    walk(child, {});
  }

  return mergeAdjacentRuns(runs);
}

function trimRunsToBudget(runs: readonly InlineRun[], maxLetters: number): InlineRun[] {
  const fullPlain = runsToPlainText(runs);
  const trimmed = trimTextToLetterBudget(fullPlain, maxLetters);
  if (!trimmed.truncated) return mergeAdjacentRuns(runs);

  const targetLen = Array.from(trimmed.text).length;
  const result: InlineRun[] = [];
  let remainingChars = targetLen;

  for (const run of runs) {
    if (remainingChars <= 0) break;
    const chars = Array.from(run.text);
    if (chars.length <= remainingChars) {
      result.push({ ...run });
      remainingChars -= chars.length;
    } else {
      result.push({
        ...run,
        text: chars.slice(0, remainingChars).join(''),
      });
      remainingChars = 0;
    }
  }

  return mergeAdjacentRuns(result);
}

function getCaretOffsetInside(el: HTMLElement): { start: number; end: number; collapsed: boolean } {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) {
    const len = (el.textContent ?? '').length;
    return { start: len, end: len, collapsed: true };
  }
  const range = sel.getRangeAt(0);
  if (!el.contains(range.startContainer) || !el.contains(range.endContainer)) {
    const len = (el.textContent ?? '').length;
    return { start: len, end: len, collapsed: true };
  }
  const preRange = range.cloneRange();
  preRange.selectNodeContents(el);
  preRange.setEnd(range.startContainer, range.startOffset);
  const start = preRange.toString().length;

  const endRange = range.cloneRange();
  endRange.selectNodeContents(el);
  endRange.setEnd(range.endContainer, range.endOffset);
  const end = endRange.toString().length;

  return { start, end, collapsed: range.collapsed };
}

function setCaretPositionInside(el: HTMLElement, offset: number): void {
  const sel = window.getSelection();
  if (!sel) return;
  const clamped = Math.max(0, offset);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let remaining = clamped;
  let currentNode = walker.nextNode();

  while (currentNode) {
    const textLen = (currentNode.textContent ?? '').length;
    if (remaining <= textLen) {
      const range = document.createRange();
      range.setStart(currentNode, remaining);
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      return;
    }
    remaining -= textLen;
    currentNode = walker.nextNode();
  }

  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  sel.removeAllRanges();
  sel.addRange(range);
}

function sliceRunsByCharOffset(
  runs: readonly InlineRun[],
  splitOffset: number
): { before: InlineRun[]; after: InlineRun[] } {
  const before: InlineRun[] = [];
  const after: InlineRun[] = [];
  let cursor = 0;

  for (const run of runs) {
    const len = run.text.length;
    if (cursor + len <= splitOffset) {
      before.push({ ...run });
    } else if (cursor >= splitOffset) {
      after.push({ ...run });
    } else {
      const localSplit = splitOffset - cursor;
      const head = run.text.slice(0, localSplit);
      const tail = run.text.slice(localSplit);
      if (head) before.push({ ...run, text: head });
      if (tail) after.push({ ...run, text: tail });
    }
    cursor += len;
  }

  return {
    before: mergeAdjacentRuns(before),
    after: mergeAdjacentRuns(after),
  };
}

function applyMarkdownInlineShortcuts(runs: readonly InlineRun[]): {
  runs: InlineRun[];
  changed: boolean;
} {
  let changed = false;
  const output: InlineRun[] = [];

  for (const run of runs) {
    if (run.bold || run.italic || run.strike) {
      output.push(run);
      continue;
    }
    if (/(\*\*[^*\n]+\*\*|~~[^~\n]+~~|\*[^*\n]+\*)/.test(run.text)) {
      const parsed = parseInlineMarkdown(run.text);
      output.push(...parsed);
      changed = true;
    } else {
      output.push(run);
    }
  }

  return { runs: mergeAdjacentRuns(output), changed };
}

interface EditableBlockRowProps {
  block: BookshelfBlock;
  listIndex?: number;
  totalLettersUsed: number;
  syncNonce: number;
  isActive: boolean;
  onFocusBlock: (id: string) => void;
  onUpdateBlock: (id: string, runs: InlineRun[]) => void;
  onToggleChecklist: (id: string) => void;
  onEnterKey: (id: string, caretOffset: number) => void;
  onBackspaceAtEmptyOrStart: (id: string, caretOffset: number) => void;
  onRemoveDivider: (id: string) => void;
  onOpenSlashMenu: (id: string, query: string) => void;
  onCloseSlashMenu: () => void;
  onSlashKeyNav: (key: 'ArrowUp' | 'ArrowDown' | 'Enter' | 'Escape') => boolean;
  onLimitReached: () => void;
  registerEl: (id: string, el: HTMLElement | null) => void;
}

const EditableBlockRow: React.FC<EditableBlockRowProps> = ({
  block,
  listIndex,
  totalLettersUsed,
  syncNonce,
  isActive,
  onFocusBlock,
  onUpdateBlock,
  onToggleChecklist,
  onEnterKey,
  onBackspaceAtEmptyOrStart,
  onRemoveDivider,
  onOpenSlashMenu,
  onCloseSlashMenu,
  onSlashKeyNav,
  onLimitReached,
  registerEl,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const composingRef = useRef(false);
  const lastSyncKeyRef = useRef<string>('');

  const syncDomFromRuns = useCallback((runs: readonly InlineRun[], textFallback: string) => {
    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = '';
    const effectiveRuns =
      runs.length > 0 ? runs : textFallback ? parseInlineMarkdown(textFallback) : [];
    if (effectiveRuns.length > 0) {
      const frag = document.createDocumentFragment();
      appendRunsToFragment(effectiveRuns, frag);
      el.appendChild(frag);
    }
  }, []);

  useEffect(() => {
    if (block.type === 'divider') return;
    const syncKey = `${block.id}:${syncNonce}`;
    if (lastSyncKeyRef.current !== syncKey) {
      lastSyncKeyRef.current = syncKey;
      syncDomFromRuns(block.runs ?? [], block.text);
    }
  }, [block.id, block.runs, block.text, block.type, syncDomFromRuns, syncNonce]);

  const setRef = useCallback(
    (el: HTMLDivElement | null) => {
      editorRef.current = el;
      registerEl(block.id, el);
    },
    [block.id, registerEl]
  );

  const commitFromDom = useCallback(
    (convertMarkdown = false) => {
      const el = editorRef.current;
      if (!el) return;

      let runs = readRunsFromElement(el);
      const currentBlockLetters = countUnicodeLetters(getBlockPlainText(block));
      const otherBlocksLetters = Math.max(0, totalLettersUsed - currentBlockLetters);
      const maxForBlock = Math.max(0, MAX_BOOKSHELF_NOTE_LETTERS - otherBlocksLetters);
      const nextPlain = runsToPlainText(runs);

      if (countUnicodeLetters(nextPlain) > maxForBlock) {
        runs = trimRunsToBudget(runs, maxForBlock);
        syncDomFromRuns(runs, '');
        setCaretPositionInside(el, runsToPlainText(runs).length);
        onLimitReached();
      } else if (convertMarkdown) {
        const converted = applyMarkdownInlineShortcuts(runs);
        if (converted.changed) {
          runs = converted.runs;
          syncDomFromRuns(runs, '');
          setCaretPositionInside(el, runsToPlainText(runs).length);
        }
      }

      const plainAfter = runsToPlainText(runs);
      onUpdateBlock(block.id, runs);

      const trimmedStart = plainAfter.trimStart();
      if (trimmedStart.startsWith('/') && !trimmedStart.includes(' ')) {
        onOpenSlashMenu(block.id, trimmedStart.slice(1));
      } else {
        onCloseSlashMenu();
      }
    },
    [
      block,
      onCloseSlashMenu,
      onLimitReached,
      onOpenSlashMenu,
      onUpdateBlock,
      syncDomFromRuns,
      totalLettersUsed,
    ]
  );

  if (block.type === 'divider') {
    return (
      <div className="group relative flex items-center gap-2 py-2.5">
        <hr className="h-[1px] flex-1 border-0 bg-hairline" />
        <button
          type="button"
          onClick={() => onRemoveDivider(block.id)}
          aria-label="Gỡ đường kẻ"
          title="Gỡ đường kẻ"
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-ink-faint opacity-70 transition-opacity hover:bg-mist/60 hover:text-ink group-hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" strokeWidth={1.7} aria-hidden="true" />
        </button>
      </div>
    );
  }

  const blockClass =
    block.type === 'h1'
      ? 'font-serif-zen text-[1.45rem] font-semibold leading-tight text-ink sm:text-[1.6rem]'
      : block.type === 'h2'
        ? 'font-serif-zen text-[1.2rem] font-semibold leading-snug text-ink sm:text-[1.3rem]'
        : block.type === 'h3'
          ? 'font-serif-zen text-[1.0625rem] font-semibold leading-snug text-ink sm:text-[1.125rem]'
          : block.type === 'quote'
            ? 'font-serif-zen italic text-[1rem] leading-relaxed text-ink-soft'
            : block.type === 'checklist' && block.checked
              ? 'text-[15px] leading-relaxed text-ink-faint line-through'
              : 'text-[15px] leading-relaxed text-ink';

  const placeholderText =
    block.type === 'h1'
      ? 'Tiêu đề lớn...'
      : block.type === 'h2'
        ? 'Tiêu đề vừa...'
        : block.type === 'h3'
          ? 'Tiêu đề nhỏ...'
          : block.type === 'quote'
            ? 'Một câu trích dẫn...'
            : block.type === 'checklist'
              ? 'Việc nhỏ cần nhớ...'
              : block.type === 'bullet' || block.type === 'numbered'
                ? 'Viết một ý...'
                : isActive
                  ? "Viết suy nghĩ... (gõ '/' để chọn kiểu dòng)"
                  : 'Viết tiếp...';

  const isEmpty = getBlockPlainText(block).length === 0;

  return (
    <div
      className={`group relative flex items-start gap-2 rounded-xl px-1.5 py-1 transition-colors ${
        block.type === 'quote'
          ? 'rounded-l-md bg-mist/35 pl-3 shadow-[inset_2px_0_0_var(--sage)]'
          : ''
      } ${isActive ? 'bg-mist/25 dark:bg-white/[0.03]' : ''}`}
    >
      {block.type === 'bullet' && (
        <span
          aria-hidden="true"
          className="mt-[9px] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-sage-deep"
        />
      )}

      {block.type === 'numbered' && (
        <span
          aria-hidden="true"
          className="mt-[2px] min-w-[1.25rem] shrink-0 font-mono-tabular text-[13px] font-medium text-ink-soft"
        >
          {listIndex ?? 1}.
        </span>
      )}

      {block.type === 'checklist' && (
        <button
          type="button"
          role="checkbox"
          aria-checked={Boolean(block.checked)}
          aria-label={block.checked ? 'Bỏ đánh dấu hoàn thành' : 'Đánh dấu hoàn thành'}
          onClick={() => onToggleChecklist(block.id)}
          className={`mt-[3px] inline-flex h-[18px] w-[18px] shrink-0 cursor-pointer items-center justify-center rounded border transition-colors ${
            block.checked
              ? 'border-sage-deep bg-sage-deep text-btn-primary-text'
              : 'border-ink-faint/55 bg-surface text-transparent hover:border-sage-deep'
          }`}
        >
          <Check className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
        </button>
      )}

      <div className="relative min-w-0 flex-1">
        {isEmpty && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 select-none text-ink-faint/70 ${blockClass}`}
          >
            {placeholderText}
          </span>
        )}
        <div
          ref={setRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={placeholderText}
          onFocus={() => onFocusBlock(block.id)}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={() => {
            composingRef.current = false;
            commitFromDom(true);
          }}
          onBeforeInput={(event) => {
            const native = event.nativeEvent as InputEvent;
            if (composingRef.current || native.isComposing) return;
            if (!native.inputType || !native.inputType.startsWith('insert')) return;
            const incoming = native.data ?? '';
            if (!incoming) return;

            const el = editorRef.current;
            if (!el) return;
            const plain = normalizeUnicodeNfc(el.textContent ?? '');
            const { start, end } = getCaretOffsetInside(el);
            const selectedText = plain.slice(start, end);
            const selectedLetters = countUnicodeLetters(selectedText);
            const blockLetters = countUnicodeLetters(plain);
            const otherBlocksLetters = Math.max(
              0,
              totalLettersUsed - countUnicodeLetters(getBlockPlainText(block))
            );
            const available = Math.max(
              0,
              MAX_BOOKSHELF_NOTE_LETTERS - otherBlocksLetters - (blockLetters - selectedLetters)
            );
            const incomingLetters = countUnicodeLetters(incoming);
            if (incomingLetters > available) {
              event.preventDefault();
              if (available > 0) {
                const { text: fitText } = trimTextToLetterBudget(incoming, available);
                if (fitText) {
                  const sel = window.getSelection();
                  if (sel && sel.rangeCount > 0) {
                    const range = sel.getRangeAt(0);
                    range.deleteContents();
                    const node = document.createTextNode(fitText);
                    range.insertNode(node);
                    range.setStartAfter(node);
                    range.collapse(true);
                    sel.removeAllRanges();
                    sel.addRange(range);
                    commitFromDom(false);
                  }
                }
              }
              onLimitReached();
            }
          }}
          onPaste={(event) => {
            event.preventDefault();
            const rawText = event.clipboardData?.getData('text/plain') ?? '';
            if (!rawText) return;

            const el = editorRef.current;
            if (!el) return;
            const plain = normalizeUnicodeNfc(el.textContent ?? '');
            const { start, end } = getCaretOffsetInside(el);
            const selectedLetters = countUnicodeLetters(plain.slice(start, end));
            const blockLetters = countUnicodeLetters(plain);
            const otherBlocksLetters = Math.max(
              0,
              totalLettersUsed - countUnicodeLetters(getBlockPlainText(block))
            );
            const available = Math.max(
              0,
              MAX_BOOKSHELF_NOTE_LETTERS - otherBlocksLetters - (blockLetters - selectedLetters)
            );

            // Replace newlines cleanly with spaces inside a block paste
            const singleBlockPaste = rawText.replace(/\r?\n+/g, ' ');
            const { text: fitText, truncated } = trimTextToLetterBudget(singleBlockPaste, available);
            if (fitText) {
              const sel = window.getSelection();
              if (sel && sel.rangeCount > 0) {
                const range = sel.getRangeAt(0);
                range.deleteContents();
                const textNode = document.createTextNode(fitText);
                range.insertNode(textNode);
                range.setStartAfter(textNode);
                range.collapse(true);
                sel.removeAllRanges();
                sel.addRange(range);
              }
              commitFromDom(true);
            }
            if (truncated) {
              onLimitReached();
            }
          }}
          onInput={() => {
            if (composingRef.current) return;
            commitFromDom(true);
          }}
          onKeyDown={(event) => {
            if (composingRef.current || (event.nativeEvent as KeyboardEvent).isComposing) return;

            if (
              event.key === 'ArrowUp' ||
              event.key === 'ArrowDown' ||
              event.key === 'Escape'
            ) {
              if (onSlashKeyNav(event.key)) {
                event.preventDefault();
                return;
              }
            }

            if (event.key === 'Enter' && !event.shiftKey) {
              if (onSlashKeyNav('Enter')) {
                event.preventDefault();
                return;
              }
              event.preventDefault();
              const el = editorRef.current;
              const offset = el ? getCaretOffsetInside(el).start : 0;
              onEnterKey(block.id, offset);
              return;
            }

            if (event.key === 'Backspace') {
              const el = editorRef.current;
              if (!el) return;
              const { start, collapsed } = getCaretOffsetInside(el);
              if (collapsed && start === 0) {
                const plain = el.textContent ?? '';
                if (plain.length === 0 || block.type !== 'paragraph') {
                  event.preventDefault();
                  onBackspaceAtEmptyOrStart(block.id, start);
                }
              }
            }

            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
              event.preventDefault();
              document.execCommand('bold');
              commitFromDom(false);
            } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'i') {
              event.preventDefault();
              document.execCommand('italic');
              commitFromDom(false);
            } else if (
              (event.metaKey || event.ctrlKey) &&
              event.shiftKey &&
              event.key.toLowerCase() === 'x'
            ) {
              event.preventDefault();
              document.execCommand('strikeThrough');
              commitFromDom(false);
            }
          }}
          className={`min-h-[1.6em] w-full break-words outline-none ${blockClass}`}
        />
      </div>
    </div>
  );
};

export interface NotionBlockEditorProps {
  blocks: BookshelfBlock[];
  onChange: (nextBlocks: BookshelfBlock[]) => void;
  totalLetters: number;
  limitNotice: string | null;
  onTriggerLimitNotice: () => void;
}

export const NotionBlockEditor: React.FC<NotionBlockEditorProps> = ({
  blocks,
  onChange,
  totalLetters,
  limitNotice,
  onTriggerLimitNotice,
}) => {
  const safeBlocks = useMemo(
    () => (blocks.length > 0 ? blocks : [createEmptyBlock()]),
    [blocks]
  );

  const [activeBlockId, setActiveBlockId] = useState<string>(safeBlocks[0].id);
  const [slashMenu, setSlashMenu] = useState<{
    blockId: string;
    query: string;
    highlightIndex: number;
  } | null>(null);
  const [syncNonces, setSyncNonces] = useState<Record<string, number>>({});
  const blockRefs = useRef<Record<string, HTMLElement | null>>({});

  const registerEl = useCallback((id: string, el: HTMLElement | null) => {
    blockRefs.current[id] = el;
  }, []);

  const bumpSync = useCallback((id: string) => {
    setSyncNonces((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  }, []);

  const focusBlockAt = useCallback((id: string, offset?: number) => {
    window.requestAnimationFrame(() => {
      const el = blockRefs.current[id];
      if (!el) return;
      el.focus();
      setCaretPositionInside(el, offset ?? (el.textContent ?? '').length);
    });
  }, []);

  const filteredSlashOptions = useMemo(() => {
    if (!slashMenu) return [];
    const q = slashMenu.query.trim().toLowerCase();
    if (!q) return [...SLASH_OPTIONS];
    return SLASH_OPTIONS.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.keywords.includes(q) ||
        opt.type.includes(q)
    );
  }, [slashMenu]);

  const handleUpdateBlock = useCallback(
    (id: string, runs: InlineRun[]) => {
      const plain = runsToPlainText(runs);
      onChange(
        safeBlocks.map((b) =>
          b.id === id ? { ...b, text: plain, runs } : b
        )
      );
    },
    [onChange, safeBlocks]
  );

  const handleToggleChecklist = useCallback(
    (id: string) => {
      onChange(
        safeBlocks.map((b) =>
          b.id === id ? { ...b, checked: !b.checked } : b
        )
      );
    },
    [onChange, safeBlocks]
  );

  const handleApplyBlockType = useCallback(
    (blockId: string, nextType: BookshelfBlockType, stripSlash = true) => {
      const idx = safeBlocks.findIndex((b) => b.id === blockId);
      if (idx < 0) return;
      const current = safeBlocks[idx];

      if (nextType === 'divider') {
        const dividerBlock: BookshelfBlock = {
          id: current.id,
          type: 'divider',
          text: '',
          runs: [],
        };
        const nextBlocks = [...safeBlocks];
        nextBlocks[idx] = dividerBlock;
        let targetFocusId = nextBlocks[idx + 1]?.id;
        if (!targetFocusId || nextBlocks[idx + 1]?.type === 'divider') {
          const para = createEmptyBlock('paragraph');
          nextBlocks.splice(idx + 1, 0, para);
          targetFocusId = para.id;
        }
        onChange(nextBlocks);
        setSlashMenu(null);
        setActiveBlockId(targetFocusId);
        focusBlockAt(targetFocusId, 0);
        return;
      }

      let nextRuns = current.runs ?? (current.text ? [{ text: current.text }] : []);
      if (stripSlash) {
        const plain = runsToPlainText(nextRuns);
        if (plain.trimStart().startsWith('/')) {
          nextRuns = [];
        }
      }

      const nextBlock: BookshelfBlock = {
        ...current,
        type: nextType,
        text: runsToPlainText(nextRuns),
        runs: nextRuns,
        checked: nextType === 'checklist' ? Boolean(current.checked) : undefined,
      };

      const nextBlocks = [...safeBlocks];
      nextBlocks[idx] = nextBlock;
      onChange(nextBlocks);
      setSlashMenu(null);
      bumpSync(blockId);
      focusBlockAt(blockId);
    },
    [bumpSync, focusBlockAt, onChange, safeBlocks]
  );

  const handleEnterKey = useCallback(
    (blockId: string, caretOffset: number) => {
      const idx = safeBlocks.findIndex((b) => b.id === blockId);
      if (idx < 0) return;
      const current = safeBlocks[idx];
      const plain = getBlockPlainText(current);

      // Pressing Enter on an empty list/quote item reverts it to a plain paragraph
      if (
        plain.trim().length === 0 &&
        (current.type === 'bullet' ||
          current.type === 'numbered' ||
          current.type === 'checklist' ||
          current.type === 'quote')
      ) {
        handleApplyBlockType(blockId, 'paragraph', false);
        return;
      }

      const currentRuns =
        current.runs && current.runs.length > 0
          ? current.runs
          : plain
            ? [{ text: plain }]
            : [];
      const { before, after } = sliceRunsByCharOffset(currentRuns, caretOffset);

      const newType: BookshelfBlockType =
        current.type === 'bullet' ||
        current.type === 'numbered' ||
        current.type === 'checklist'
          ? current.type
          : 'paragraph';

      const newBlock: BookshelfBlock = {
        id: createBlockId(),
        type: newType,
        text: runsToPlainText(after),
        runs: after,
        ...(newType === 'checklist' ? { checked: false } : {}),
      };

      const nextBlocks = [...safeBlocks];
      nextBlocks[idx] = {
        ...current,
        text: runsToPlainText(before),
        runs: before,
      };
      nextBlocks.splice(idx + 1, 0, newBlock);

      onChange(nextBlocks);
      bumpSync(current.id);
      bumpSync(newBlock.id);
      setSlashMenu(null);
      setActiveBlockId(newBlock.id);
      focusBlockAt(newBlock.id, 0);
    },
    [bumpSync, focusBlockAt, handleApplyBlockType, onChange, safeBlocks]
  );

  const handleBackspaceAtEmptyOrStart = useCallback(
    (blockId: string, caretOffset: number) => {
      const idx = safeBlocks.findIndex((b) => b.id === blockId);
      if (idx < 0) return;
      const current = safeBlocks[idx];
      const plain = getBlockPlainText(current);

      // Revert non-paragraph block back to paragraph when empty or at position 0
      if (current.type !== 'paragraph') {
        handleApplyBlockType(blockId, 'paragraph', false);
        return;
      }

      if (plain.length === 0 && safeBlocks.length > 1) {
        const prevIdx = Math.max(0, idx - 1);
        const prevBlock = safeBlocks[prevIdx];
        const nextBlocks = safeBlocks.filter((b) => b.id !== blockId);
        onChange(nextBlocks);
        setSlashMenu(null);
        if (prevBlock && prevBlock.type !== 'divider') {
          setActiveBlockId(prevBlock.id);
          focusBlockAt(prevBlock.id, getBlockPlainText(prevBlock).length);
        }
      } else if (caretOffset === 0 && idx > 0) {
        const prevBlock = safeBlocks[idx - 1];
        if (prevBlock.type === 'divider') {
          const nextBlocks = safeBlocks.filter((b) => b.id !== prevBlock.id);
          onChange(nextBlocks);
          focusBlockAt(blockId, 0);
        }
      }
    },
    [focusBlockAt, handleApplyBlockType, onChange, safeBlocks]
  );

  const handleRemoveDivider = useCallback(
    (dividerId: string) => {
      const filtered = safeBlocks.filter((b) => b.id !== dividerId);
      const next = filtered.length > 0 ? filtered : [createEmptyBlock()];
      onChange(next);
      const firstEditable = next.find((b) => b.type !== 'divider');
      if (firstEditable) {
        setActiveBlockId(firstEditable.id);
        focusBlockAt(firstEditable.id);
      }
    },
    [focusBlockAt, onChange, safeBlocks]
  );

  const handleOpenSlashMenu = useCallback((blockId: string, query: string) => {
    setSlashMenu((prev) => ({
      blockId,
      query,
      highlightIndex: prev?.blockId === blockId ? 0 : 0,
    }));
  }, []);

  const handleCloseSlashMenu = useCallback(() => {
    setSlashMenu(null);
  }, []);

  const handleSlashKeyNav = useCallback(
    (key: 'ArrowUp' | 'ArrowDown' | 'Enter' | 'Escape'): boolean => {
      if (!slashMenu || filteredSlashOptions.length === 0) return false;
      if (key === 'Escape') {
        setSlashMenu(null);
        return true;
      }
      if (key === 'ArrowDown') {
        setSlashMenu((prev) =>
          prev
            ? { ...prev, highlightIndex: (prev.highlightIndex + 1) % filteredSlashOptions.length }
            : null
        );
        return true;
      }
      if (key === 'ArrowUp') {
        setSlashMenu((prev) =>
          prev
            ? {
                ...prev,
                highlightIndex:
                  (prev.highlightIndex - 1 + filteredSlashOptions.length) %
                  filteredSlashOptions.length,
              }
            : null
        );
        return true;
      }
      if (key === 'Enter') {
        const picked =
          filteredSlashOptions[slashMenu.highlightIndex] ?? filteredSlashOptions[0];
        if (picked) {
          handleApplyBlockType(slashMenu.blockId, picked.type, true);
        }
        return true;
      }
      return false;
    },
    [filteredSlashOptions, handleApplyBlockType, slashMenu]
  );

  const applyInlineFormat = (cmd: 'bold' | 'italic' | 'strikeThrough') => {
    const targetEl = blockRefs.current[activeBlockId];
    if (targetEl && document.activeElement !== targetEl) {
      targetEl.focus();
    }
    document.execCommand(cmd);
    if (targetEl) {
      const runs = readRunsFromElement(targetEl);
      handleUpdateBlock(activeBlockId, runs);
    }
  };

  let runningNumbered = 0;
  const isNearLimit = totalLetters >= WARNING_BOOKSHELF_NOTE_LETTERS;
  const isAtLimit = totalLetters >= MAX_BOOKSHELF_NOTE_LETTERS;

  return (
    <div className="space-y-2.5">
      {/* Compact Formatting & Block Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-paper/65 px-2.5 py-1.5 dark:bg-white/[0.03]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyInlineFormat('bold')}
            aria-label="In đậm"
            title="In đậm (**chữ**)"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-mist/70 hover:text-ink"
          >
            <Bold className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyInlineFormat('italic')}
            aria-label="In nghiêng"
            title="In nghiêng (*chữ*)"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-mist/70 hover:text-ink"
          >
            <Italic className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyInlineFormat('strikeThrough')}
            aria-label="Gạch ngang"
            title="Gạch ngang (~~chữ~~)"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-mist/70 hover:text-ink"
          >
            <Strikethrough className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </button>

          <span aria-hidden="true" className="mx-1 h-4 w-[1px] bg-hairline" />

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              setSlashMenu((prev) =>
                prev ? null : { blockId: activeBlockId, query: '', highlightIndex: 0 }
              )
            }
            aria-expanded={Boolean(slashMenu)}
            aria-label="Mở menu chọn kiểu khối"
            title="Chọn kiểu dòng (/)"
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-medium text-ink-soft transition-colors hover:bg-mist/70 hover:text-ink"
          >
            <Slash className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Kiểu dòng</span>
          </button>
        </div>

        {/* Subtle Unicode Letter Counter */}
        <div
          aria-live="polite"
          className={`font-mono-tabular text-xs font-medium ${
            isAtLimit
              ? 'text-seal-text'
              : isNearLimit
                ? 'text-[#B45309] dark:text-[#FBBF24]'
                : 'text-ink-faint'
          }`}
        >
          {isNearLimit && (
            <span className="mr-1 font-sans text-[11px]">
              {isAtLimit ? 'Đã đầy ·' : 'Sắp đầy ·'}
            </span>
          )}
          {totalLetters} / {MAX_BOOKSHELF_NOTE_LETTERS}
        </div>
      </div>

      {/* Gentle Limit Notice */}
      {limitNotice && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[var(--seal-border)] bg-[var(--seal-tint)] px-3 py-2 text-xs font-medium text-seal-text"
        >
          {limitNotice}
        </p>
      )}

      {/* Notion-style Block Canvas */}
      <div className="min-h-[168px] space-y-1 rounded-2xl border border-hairline bg-surface/85 px-2.5 py-3 shadow-inner dark:bg-[#1E1D19]/75 sm:min-h-[190px] sm:px-3.5">
        {safeBlocks.map((block) => {
          if (block.type === 'numbered') {
            runningNumbered += 1;
          } else {
            runningNumbered = 0;
          }
          const isSlashOwner = slashMenu?.blockId === block.id;

          return (
            <div key={block.id} className="relative">
              <EditableBlockRow
                block={block}
                listIndex={block.type === 'numbered' ? runningNumbered : undefined}
                totalLettersUsed={totalLetters}
                syncNonce={syncNonces[block.id] ?? 0}
                isActive={activeBlockId === block.id}
                onFocusBlock={(id) => {
                  setActiveBlockId(id);
                  if (slashMenu && slashMenu.blockId !== id) {
                    setSlashMenu(null);
                  }
                }}
                onUpdateBlock={handleUpdateBlock}
                onToggleChecklist={handleToggleChecklist}
                onEnterKey={handleEnterKey}
                onBackspaceAtEmptyOrStart={handleBackspaceAtEmptyOrStart}
                onRemoveDivider={handleRemoveDivider}
                onOpenSlashMenu={handleOpenSlashMenu}
                onCloseSlashMenu={handleCloseSlashMenu}
                onSlashKeyNav={handleSlashKeyNav}
                onLimitReached={onTriggerLimitNotice}
                registerEl={registerEl}
              />

              {isSlashOwner && filteredSlashOptions.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Chọn kiểu khối nội dung"
                  className="mt-1.5 grid grid-cols-1 gap-0.5 rounded-xl border border-hairline bg-surface p-1.5 shadow-[0_14px_32px_-10px_rgba(43,42,38,0.22)] dark:bg-[#2B2923] dark:shadow-[0_14px_32px_-10px_rgba(0,0,0,0.65)] sm:grid-cols-2"
                >
                  {filteredSlashOptions.map((opt, idx) => {
                    const Icon = opt.icon;
                    const highlighted = slashMenu?.highlightIndex === idx;
                    return (
                      <button
                        key={opt.type}
                        type="button"
                        role="option"
                        aria-selected={highlighted}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleApplyBlockType(block.id, opt.type, true)}
                        className={`flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                          highlighted
                            ? 'bg-mist text-ink'
                            : 'text-ink-soft hover:bg-mist/55 hover:text-ink'
                        }`}
                      >
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-hairline bg-paper/80 text-sage-deep">
                          <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-medium text-ink">
                            {opt.label}
                          </span>
                          <span className="block truncate text-[10.5px] text-ink-faint">
                            {opt.hint}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

import { buildPdfFromJpegPages, type PdfImagePageInput } from '../../../services/privacy/journalExportService.ts';
import {
  type BookshelfBlock,
  type BookshelfNote,
  type InlineRun,
} from './bookshelfTypes.ts';
import {
  formatBookshelfDate,
  parseInlineMarkdown,
  resolveIconOption,
  sanitizeExportFilename,
} from './bookshelfUtils.ts';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getEffectiveRuns(block: BookshelfBlock): InlineRun[] {
  if (block.runs && block.runs.length > 0) {
    return block.runs;
  }
  return block.text ? parseInlineMarkdown(block.text) : [];
}

function renderRunsHtml(runs: readonly InlineRun[]): string {
  if (runs.length === 0) return '&nbsp;';
  return runs
    .map((run) => {
      let html = escapeHtml(run.text);
      if (run.strike) html = `<s>${html}</s>`;
      if (run.italic) html = `<em>${html}</em>`;
      if (run.bold) html = `<strong>${html}</strong>`;
      return html;
    })
    .join('');
}

function renderBlocksHtml(blocks: readonly BookshelfBlock[]): string {
  const htmlParts: string[] = [];
  let i = 0;

  while (i < blocks.length) {
    const block = blocks[i];
    if (block.type === 'bullet') {
      const items: string[] = [];
      while (i < blocks.length && blocks[i].type === 'bullet') {
        items.push(`<li>${renderRunsHtml(getEffectiveRuns(blocks[i]))}</li>`);
        i += 1;
      }
      htmlParts.push(`<ul class="bs-list">${items.join('')}</ul>`);
      continue;
    }

    if (block.type === 'numbered') {
      const items: string[] = [];
      while (i < blocks.length && blocks[i].type === 'numbered') {
        items.push(`<li>${renderRunsHtml(getEffectiveRuns(blocks[i]))}</li>`);
        i += 1;
      }
      htmlParts.push(`<ol class="bs-list">${items.join('')}</ol>`);
      continue;
    }

    if (block.type === 'checklist') {
      const items: string[] = [];
      while (i < blocks.length && blocks[i].type === 'checklist') {
        const b = blocks[i];
        const mark = b.checked ? '☑' : '☐';
        const content = renderRunsHtml(getEffectiveRuns(b));
        items.push(
          `<li class="bs-check-item${b.checked ? ' is-checked' : ''}"><span class="bs-check-box">${mark}</span><span>${content}</span></li>`
        );
        i += 1;
      }
      htmlParts.push(`<ul class="bs-checklist">${items.join('')}</ul>`);
      continue;
    }

    const content = renderRunsHtml(getEffectiveRuns(block));
    if (block.type === 'h1') {
      htmlParts.push(`<h2 class="bs-h1">${content}</h2>`);
    } else if (block.type === 'h2') {
      htmlParts.push(`<h3 class="bs-h2">${content}</h3>`);
    } else if (block.type === 'h3') {
      htmlParts.push(`<h4 class="bs-h3">${content}</h4>`);
    } else if (block.type === 'quote') {
      htmlParts.push(`<blockquote class="bs-quote">${content}</blockquote>`);
    } else if (block.type === 'divider') {
      htmlParts.push('<hr class="bs-divider" />');
    } else {
      htmlParts.push(`<p class="bs-p">${content}</p>`);
    }
    i += 1;
  }

  return htmlParts.join('\n');
}

function buildSingleNoteArticleHtml(note: BookshelfNote, isSubsequentPage: boolean): string {
  const iconOpt = resolveIconOption(note.icon);
  const accentColor = /^#[0-9a-f]{3,6}$/i.test(note.color) ? note.color : '#86C6DB';
  const createdStr = formatBookshelfDate(note.createdAt);
  const updatedStr = formatBookshelfDate(note.updatedAt);
  const showUpdated = Math.abs(note.updatedAt - note.createdAt) > 60_000;

  return `
    <article class="bs-note-page${isSubsequentPage ? ' bs-page-break' : ''}" style="border-top: 4px solid ${escapeHtml(accentColor)};">
      <header class="bs-note-header">
        <div class="bs-note-title-row">
          <span class="bs-note-icon">${escapeHtml(iconOpt.fallbackSymbol)}</span>
          <h1 class="bs-note-title">${escapeHtml(note.title)}</h1>
        </div>
        <p class="bs-note-dates">
          Tạo lúc: ${escapeHtml(createdStr)}${showUpdated ? ` · Cập nhật: ${escapeHtml(updatedStr)}` : ''}
        </p>
      </header>
      <div class="bs-note-body">
        ${renderBlocksHtml(note.content)}
      </div>
    </article>
  `;
}

const SHARED_EXPORT_CSS = `
  .bs-note-page {
    background: #FFFFFF;
    color: #111111;
    font-family: Georgia, "Times New Roman", "Noto Serif", serif;
    padding-top: 16px;
    margin-bottom: 24px;
    line-height: 1.7;
  }
  .bs-page-break {
    page-break-before: always;
    break-before: page;
  }
  .bs-note-header {
    border-bottom: 1px solid #D9D9D9;
    padding-bottom: 10px;
    margin-bottom: 16px;
  }
  .bs-note-title-row {
    display: flex;
    align-items: baseline;
    gap: 10px;
  }
  .bs-note-icon {
    font-size: 18pt;
  }
  .bs-note-title {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 20pt;
    font-weight: 700;
    color: #111111;
    margin: 0;
  }
  .bs-note-dates {
    font-size: 9.5pt;
    color: #444444;
    margin: 6px 0 0 0;
  }
  .bs-h1 {
    font-size: 15pt;
    font-weight: 700;
    color: #111111;
    margin: 14px 0 6px 0;
  }
  .bs-h2 {
    font-size: 13pt;
    font-weight: 700;
    color: #111111;
    margin: 12px 0 5px 0;
  }
  .bs-h3 {
    font-size: 11.5pt;
    font-weight: 700;
    color: #111111;
    margin: 10px 0 4px 0;
  }
  .bs-p {
    font-size: 11pt;
    color: #111111;
    margin: 0 0 8px 0;
  }
  .bs-list {
    margin: 4px 0 10px 22px;
    padding: 0;
    font-size: 11pt;
    color: #111111;
  }
  .bs-list li {
    margin-bottom: 4px;
  }
  .bs-checklist {
    list-style: none;
    margin: 4px 0 10px 4px;
    padding: 0;
    font-size: 11pt;
    color: #111111;
  }
  .bs-check-item {
    display: flex;
    gap: 8px;
    margin-bottom: 4px;
  }
  .bs-check-item.is-checked {
    text-decoration: line-through;
    color: #555555;
  }
  .bs-quote {
    margin: 8px 0 10px 0;
    padding: 4px 0 4px 12px;
    border-left: 2px solid #999999;
    font-style: italic;
    color: #222222;
  }
  .bs-divider {
    border: 0;
    border-top: 1px solid #CCCCCC;
    margin: 12px 0;
  }
`;

function triggerDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1800);
}

export function exportBookshelfNotesAsWord(
  notes: readonly BookshelfNote[],
  fileBaseName?: string
): string {
  const list = notes.length > 0 ? notes : [];
  const docTitle =
    list.length === 1 ? list[0].title : 'Kệ sách ghi chú — AN TÂM';
  const base =
    fileBaseName ??
    (list.length === 1
      ? sanitizeExportFilename(list[0].title)
      : `ke-sach-ghi-chu-${new Date().toISOString().slice(0, 10)}`);

  const articles = list
    .map((note, idx) => buildSingleNoteArticleHtml(note, idx > 0))
    .join('\n');

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40"
      lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page { margin: 22mm 20mm; }
    body {
      background: #FFFFFF;
      color: #111111;
      font-family: Georgia, "Times New Roman", serif;
      margin: 24px 32px;
    }
    ${SHARED_EXPORT_CSS}
  </style>
</head>
<body>
  ${articles || '<p>Chưa có ghi chú nào trên kệ.</p>'}
</body>
</html>`;

  const filename = `${base}.doc`;
  const blob = new Blob(['\uFEFF', html], {
    type: 'application/msword;charset=utf-8',
  });
  triggerDownload(filename, blob);
  return filename;
}

const BOOKSHELF_PRINT_ROOT_ID = 'antam-bookshelf-print-root';

export function printBookshelfNotes(notes: readonly BookshelfNote[]): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const existing = document.getElementById(BOOKSHELF_PRINT_ROOT_ID);
  if (existing) existing.remove();

  const container = document.createElement('div');
  container.id = BOOKSHELF_PRINT_ROOT_ID;
  container.innerHTML = `
    <style>${SHARED_EXPORT_CSS}</style>
    <div class="bs-print-wrapper">
      ${
        notes.length > 0
          ? notes.map((note, idx) => buildSingleNoteArticleHtml(note, idx > 0)).join('\n')
          : '<p class="bs-p">Chưa có ghi chú nào.</p>'
      }
    </div>
  `;

  document.body.appendChild(container);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.removeEventListener('afterprint', cleanup);
    document.getElementById(BOOKSHELF_PRINT_ROOT_ID)?.remove();
  };

  window.addEventListener('afterprint', cleanup);
  window.setTimeout(cleanup, 60_000);

  window.requestAnimationFrame(() => {
    window.print();
  });
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

interface CanvasRunSegment {
  text: string;
  bold: boolean;
  italic: boolean;
  strike: boolean;
}

interface CanvasStyledWord {
  text: string;
  bold: boolean;
  italic: boolean;
  strike: boolean;
}

function splitRunsIntoWords(runs: readonly InlineRun[]): CanvasStyledWord[] {
  const words: CanvasStyledWord[] = [];
  for (const run of runs) {
    const parts = run.text.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      words.push({
        text: part,
        bold: Boolean(run.bold),
        italic: Boolean(run.italic),
        strike: Boolean(run.strike),
      });
    }
  }
  return words;
}

function buildCanvasFont(fontSize: number, bold: boolean, italic: boolean): string {
  const style = italic ? 'italic ' : '';
  const weight = bold ? '700 ' : '400 ';
  return `${style}${weight}${fontSize}px Georgia, "Times New Roman", serif`;
}

function wrapRunsForCanvas(
  ctx: CanvasRenderingContext2D,
  runs: readonly InlineRun[],
  maxWidth: number,
  fontSize: number,
  baseBold = false,
  baseItalic = false
): CanvasRunSegment[][] {
  const tokens = splitRunsIntoWords(runs);
  if (tokens.length === 0) return [[]];

  const lines: CanvasRunSegment[][] = [];
  let currentLine: CanvasRunSegment[] = [];
  let currentWidth = 0;

  for (const token of tokens) {
    const isSpace = /^\s+$/.test(token.text);
    if (isSpace && currentLine.length === 0) continue;

    const effBold = baseBold || token.bold;
    const effItalic = baseItalic || token.italic;
    ctx.font = buildCanvasFont(fontSize, effBold, effItalic);
    const tokenWidth = ctx.measureText(token.text).width;

    if (currentWidth + tokenWidth <= maxWidth || currentLine.length === 0) {
      currentLine.push({
        text: token.text,
        bold: effBold,
        italic: effItalic,
        strike: token.strike,
      });
      currentWidth += tokenWidth;
    } else {
      lines.push(currentLine);
      currentLine = isSpace
        ? []
        : [
            {
              text: token.text,
              bold: effBold,
              italic: effItalic,
              strike: token.strike,
            },
          ];
      currentWidth = isSpace ? 0 : tokenWidth;
    }
  }

  if (currentLine.length > 0) {
    lines.push(currentLine);
  }
  return lines.length > 0 ? lines : [[]];
}

export async function exportBookshelfNotesAsPdf(
  notes: readonly BookshelfNote[],
  fileBaseName?: string
): Promise<{ filename: string; usedPrintFallback: boolean; hint?: string }> {
  const base =
    fileBaseName ??
    (notes.length === 1
      ? sanitizeExportFilename(notes[0].title)
      : `ke-sach-ghi-chu-${new Date().toISOString().slice(0, 10)}`);
  const filename = `${base}.pdf`;

  try {
    const PAGE_W = 1240;
    const PAGE_H = 1754;
    const MARGIN_X = 96;
    const MARGIN_TOP = 88;
    const MARGIN_BOTTOM = 88;
    const CONTENT_W = PAGE_W - MARGIN_X * 2;

    const canvases: HTMLCanvasElement[] = [];

    const createBlankPage = (accentColor: string, pageNum: number) => {
      const canvas = document.createElement('canvas');
      canvas.width = PAGE_W;
      canvas.height = PAGE_H;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

      // Pure white background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, PAGE_W, PAGE_H);

      // Thin accent border bar at top of page using the book's spine color
      ctx.fillStyle = /^#[0-9a-f]{3,6}$/i.test(accentColor) ? accentColor : '#86C6DB';
      ctx.fillRect(0, 0, PAGE_W, 10);

      // Subtle footer page number
      ctx.fillStyle = '#555555';
      ctx.font = '400 20px Georgia, "Times New Roman", serif';
      const label = `Trang ${pageNum}`;
      const labelW = ctx.measureText(label).width;
      ctx.fillText(label, PAGE_W - MARGIN_X - labelW, PAGE_H - 42);

      canvases.push(canvas);
      return { ctx, y: MARGIN_TOP };
    };

    let pageNum = 0;

    for (let nIdx = 0; nIdx < notes.length; nIdx += 1) {
      const note = notes[nIdx];
      pageNum += 1;
      let { ctx, y } = createBlankPage(note.color, pageNum);

      const ensureSpace = (needed: number) => {
        if (y + needed <= PAGE_H - MARGIN_BOTTOM) return;
        pageNum += 1;
        const next = createBlankPage(note.color, pageNum);
        ctx = next.ctx;
        y = next.y;
      };

      const iconOpt = resolveIconOption(note.icon);
      const titleText = `${iconOpt.fallbackSymbol}  ${note.title}`;
      ctx.fillStyle = '#111111';
      const titleLines = wrapRunsForCanvas(
        ctx,
        [{ text: titleText, bold: true }],
        CONTENT_W,
        44,
        true,
        false
      );
      for (const line of titleLines) {
        ensureSpace(54);
        let x = MARGIN_X;
        for (const seg of line) {
          ctx.font = buildCanvasFont(44, seg.bold, seg.italic);
          ctx.fillText(seg.text, x, y);
          x += ctx.measureText(seg.text).width;
        }
        y += 52;
      }

      const createdStr = formatBookshelfDate(note.createdAt);
      const updatedStr = formatBookshelfDate(note.updatedAt);
      const showUpdated = Math.abs(note.updatedAt - note.createdAt) > 60_000;
      const dateLine = `Tạo lúc: ${createdStr}${showUpdated ? `  ·  Cập nhật: ${updatedStr}` : ''}`;

      ctx.fillStyle = '#444444';
      ctx.font = '400 21px Georgia, "Times New Roman", serif';
      ctx.fillText(dateLine, MARGIN_X, y);
      y += 22;

      ctx.strokeStyle = '#D4D4D4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y);
      ctx.lineTo(PAGE_W - MARGIN_X, y);
      ctx.stroke();
      y += 38;

      let numberedCounter = 0;
      for (const block of note.content) {
        if (block.type === 'numbered') {
          numberedCounter += 1;
        } else {
          numberedCounter = 0;
        }

        if (block.type === 'divider') {
          ensureSpace(32);
          ctx.strokeStyle = '#CCCCCC';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(MARGIN_X, y);
          ctx.lineTo(PAGE_W - MARGIN_X, y);
          ctx.stroke();
          y += 32;
          continue;
        }

        const fontSize =
          block.type === 'h1'
            ? 34
            : block.type === 'h2'
              ? 30
              : block.type === 'h3'
                ? 26
                : 24;
        const lineHeight = Math.round(fontSize * 1.52);
        const baseBold = block.type === 'h1' || block.type === 'h2' || block.type === 'h3';
        const baseItalic = block.type === 'quote';
        const indentX =
          block.type === 'bullet' ||
          block.type === 'numbered' ||
          block.type === 'checklist' ||
          block.type === 'quote'
            ? 34
            : 0;

        const prefix =
          block.type === 'bullet'
            ? '•'
            : block.type === 'numbered'
              ? `${numberedCounter}.`
              : block.type === 'checklist'
                ? block.checked
                  ? '☑'
                  : '☐'
                : '';

        const runs = getEffectiveRuns(block);
        const wrapped = wrapRunsForCanvas(
          ctx,
          runs,
          CONTENT_W - indentX,
          fontSize,
          baseBold,
          baseItalic
        );

        const quoteStartY = y - fontSize + 4;
        for (let lineIdx = 0; lineIdx < wrapped.length; lineIdx += 1) {
          ensureSpace(lineHeight + 8);
          if (lineIdx === 0 && prefix) {
            ctx.fillStyle = '#111111';
            ctx.font = buildCanvasFont(fontSize, false, false);
            ctx.fillText(prefix, MARGIN_X + 2, y);
          }

          let x = MARGIN_X + indentX;
          for (const seg of wrapped[lineIdx]) {
            ctx.fillStyle = block.type === 'checklist' && block.checked ? '#555555' : '#111111';
            ctx.font = buildCanvasFont(fontSize, seg.bold, seg.italic);
            ctx.fillText(seg.text, x, y);
            const segW = ctx.measureText(seg.text).width;
            if (seg.strike || (block.type === 'checklist' && block.checked)) {
              ctx.strokeStyle = '#333333';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(x, y - fontSize * 0.28);
              ctx.lineTo(x + segW, y - fontSize * 0.28);
              ctx.stroke();
            }
            x += segW;
          }
          y += lineHeight;
        }

        if (block.type === 'quote') {
          ctx.strokeStyle = '#999999';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(MARGIN_X + 10, quoteStartY);
          ctx.lineTo(MARGIN_X + 10, y - lineHeight + 10);
          ctx.stroke();
        }

        y += block.type === 'h1' || block.type === 'h2' ? 12 : 8;
      }
    }

    if (canvases.length === 0) {
      createBlankPage('#86C6DB', 1);
    }

    const pages: PdfImagePageInput[] = canvases.map((canvas) => ({
      jpegBytes: dataUrlToBytes(canvas.toDataURL('image/jpeg', 0.92)),
      pixelWidth: canvas.width,
      pixelHeight: canvas.height,
    }));

    const pdfBytes = buildPdfFromJpegPages(pages);
    const buffer = pdfBytes.buffer.slice(
      pdfBytes.byteOffset,
      pdfBytes.byteOffset + pdfBytes.byteLength
    ) as ArrayBuffer;
    triggerDownload(filename, new Blob([buffer], { type: 'application/pdf' }));
    return { filename, usedPrintFallback: false };
  } catch {
    printBookshelfNotes(notes);
    return {
      filename,
      usedPrintFallback: true,
      hint: 'Chọn Lưu thành PDF trong hộp thoại in nhé.',
    };
  }
}

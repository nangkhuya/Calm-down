export type BookshelfBlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet'
  | 'numbered'
  | 'checklist'
  | 'quote'
  | 'divider';

export interface InlineRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  strike?: boolean;
}

export interface BookshelfBlock {
  id: string;
  type: BookshelfBlockType;
  text: string;
  runs?: InlineRun[];
  checked?: boolean;
}

export type BookOrientation = 'standing' | 'lying';
export type BookshelfPeriodMode = 'day' | 'week' | 'month';

export interface BookshelfNote {
  id: string;
  title: string;
  content: BookshelfBlock[];
  color: string;
  icon: string;
  orientation?: BookOrientation;
  createdAt: number;
  updatedAt: number;
}

export const PLANT_ITEM_ID = '__plant__';
export const BUDDHA_ITEM_ID = '__buddha__'; // legacy id stripped cleanly on load
export const ADD_SLOT_ITEM_ID = '__add__';

export interface BookshelfLayoutRecord {
  id: 'layout';
  order: string[];
  updatedAt: number;
}

export interface BookshelfDraft {
  title: string;
  content: BookshelfBlock[];
  color: string;
  icon: string;
  orientation?: BookOrientation;
  updatedAt: number;
}

export interface BookshelfDraftRecord extends BookshelfDraft {
  id: 'composer-draft';
}

export interface PastelColorOption {
  id: string;
  label: string;
  hex: string;
}

export const BOOKSHELF_PASTEL_COLORS: readonly PastelColorOption[] = [
  { id: 'warm-yellow', label: 'Vàng nắng dịu', hex: '#F6C86E' },
  { id: 'coral', label: 'San hô ấm', hex: '#EE7960' },
  { id: 'sky-blue', label: 'Xanh trời nhạt', hex: '#86C6DB' },
  { id: 'beige', label: 'Be giấy ấm', hex: '#DDD4C5' },
  { id: 'ivory', label: 'Trắng ngà', hex: '#FBF7EE' },
  { id: 'sage', label: 'Xanh lá non', hex: '#ACC6B1' },
  { id: 'lavender', label: 'Tím oải hương', hex: '#CBBFE0' },
  { id: 'blush', label: 'Hồng phấn', hex: '#F0B6B2' },
] as const;

export const DEFAULT_BOOK_COLOR = BOOKSHELF_PASTEL_COLORS[0].hex;

export interface BookshelfIconOption {
  id: string;
  label: string;
  keywords: string;
  fallbackSymbol: string;
  kind: 'svg' | 'emoji';
}

export const BOOKSHELF_ICONS: readonly BookshelfIconOption[] = [
  { id: 'svg:lotus', label: 'Hoa sen', keywords: 'hoa sen lotus binh an tinh tam', fallbackSymbol: '🪷', kind: 'svg' },
  { id: 'svg:leaf', label: 'Chiếc lá', keywords: 'la cay thien nhien xanh leaf', fallbackSymbol: '🌿', kind: 'svg' },
  { id: 'svg:tea', label: 'Tách trà', keywords: 'tra am tra uong tra tea', fallbackSymbol: '🍵', kind: 'svg' },
  { id: 'svg:moon', label: 'Vầng trăng', keywords: 'trang dem binh yen moon', fallbackSymbol: '🌙', kind: 'svg' },
  { id: 'svg:sun', label: 'Ánh nắng', keywords: 'mat troi nang sang sun', fallbackSymbol: '☀️', kind: 'svg' },
  { id: 'svg:enso', label: 'Vòng tròn Thiền', keywords: 'vong tron thien enso zen', fallbackSymbol: '◯', kind: 'svg' },
  { id: 'svg:cloud', label: 'Đám mây', keywords: 'may troi nhe nhang cloud', fallbackSymbol: '☁️', kind: 'svg' },
  { id: 'svg:wave', label: 'Làn nước', keywords: 'song nuoc suoi bien wave', fallbackSymbol: '🌊', kind: 'svg' },
  { id: 'svg:candle', label: 'Ngọn nến', keywords: 'nen anh sang am ap candle', fallbackSymbol: '🕯️', kind: 'svg' },
  { id: 'svg:feather', label: 'Lông vũ', keywords: 'long vu nhe nhang viet thu phap', fallbackSymbol: '🪶', kind: 'svg' },
  { id: 'svg:bell', label: 'Chuông nhỏ', keywords: 'chuong chanh niem bell', fallbackSymbol: '🔔', kind: 'svg' },
  { id: 'svg:sprout', label: 'Mầm non', keywords: 'mam cay gieo hat hy vong sprout', fallbackSymbol: '🌱', kind: 'svg' },
  { id: '🪷', label: 'Sen hồng', keywords: 'sen hong hoa lotus', fallbackSymbol: '🪷', kind: 'emoji' },
  { id: '🌿', label: 'Nhánh lá', keywords: 'nhanh la xanh thien nhien', fallbackSymbol: '🌿', kind: 'emoji' },
  { id: '🍃', label: 'Lá bay', keywords: 'la bay gio nhe', fallbackSymbol: '🍃', kind: 'emoji' },
  { id: '🍵', label: 'Chén trà', keywords: 'chen tra nong am', fallbackSymbol: '🍵', kind: 'emoji' },
  { id: '🫖', label: 'Ấm trà', keywords: 'am tra thien tra', fallbackSymbol: '🫖', kind: 'emoji' },
  { id: '🕯️', label: 'Nến ấm', keywords: 'nen am ap sang', fallbackSymbol: '🕯️', kind: 'emoji' },
  { id: '🌙', label: 'Trăng khuyết', keywords: 'trang khuyet dem tinh', fallbackSymbol: '🌙', kind: 'emoji' },
  { id: '☀️', label: 'Mặt trời', keywords: 'mat troi binh minh', fallbackSymbol: '☀️', kind: 'emoji' },
  { id: '☁️', label: 'Mây trắng', keywords: 'may trang bau troi', fallbackSymbol: '☁️', kind: 'emoji' },
  { id: '🌧️', label: 'Cơn mưa', keywords: 'mua ti tach mat me', fallbackSymbol: '🌧️', kind: 'emoji' },
  { id: '🌊', label: 'Sóng êm', keywords: 'song em bien nuoc', fallbackSymbol: '🌊', kind: 'emoji' },
  { id: '🌸', label: 'Hoa đào', keywords: 'hoa dao no xuan', fallbackSymbol: '🌸', kind: 'emoji' },
  { id: '🌾', label: 'Bông lúa', keywords: 'bong lua dong que binh di', fallbackSymbol: '🌾', kind: 'emoji' },
  { id: '🪴', label: 'Chậu cây', keywords: 'chau cay xanh trong nha', fallbackSymbol: '🪴', kind: 'emoji' },
  { id: '🎋', label: 'Nhành trúc', keywords: 'truc tre tinh lang', fallbackSymbol: '🎋', kind: 'emoji' },
  { id: '🕊️', label: 'Chim bồ câu', keywords: 'chim bo cau hoa binh tu do', fallbackSymbol: '🕊️', kind: 'emoji' },
  { id: '🦋', label: 'Bươm bướm', keywords: 'buom nhe nhang chuyen hoa', fallbackSymbol: '🦋', kind: 'emoji' },
  { id: '🐱', label: 'Mèo nhỏ', keywords: 'meo ngu yen thu cung', fallbackSymbol: '🐱', kind: 'emoji' },
  { id: '🐇', label: 'Thỏ trắng', keywords: 'tho trang vuon tam', fallbackSymbol: '🐇', kind: 'emoji' },
  { id: '🐚', label: 'Vỏ sò', keywords: 'vo so bien lang nghe', fallbackSymbol: '🐚', kind: 'emoji' },
  { id: '📖', label: 'Trang sách', keywords: 'sach doc ghi chep kinh', fallbackSymbol: '📖', kind: 'emoji' },
  { id: '🪶', label: 'Bút lông', keywords: 'but long viet ghi chu', fallbackSymbol: '🪶', kind: 'emoji' },
  { id: '💛', label: 'Trái tim ấm', keywords: 'trai tim tu bi yeu thuong', fallbackSymbol: '💛', kind: 'emoji' },
  { id: '✨', label: 'Tia sáng', keywords: 'anh sang lap lanh tinh thuc', fallbackSymbol: '✨', kind: 'emoji' },
] as const;

export const DEFAULT_BOOK_ICON = BOOKSHELF_ICONS[0].id;

export const MAX_BOOKSHELF_NOTE_LETTERS = 1000;
export const WARNING_BOOKSHELF_NOTE_LETTERS = 900;
export const NOTE_FULL_NOTICE = 'Cuốn sách này đã đầy trang rồi nhé.';

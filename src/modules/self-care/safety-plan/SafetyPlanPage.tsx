import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Edit3,
  Eye,
  Heart,
  ImagePlus,
  MessageSquare,
  Music,
  Phone,
  Plus,
  Quote,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SafetyNotice, TherapyDisclaimer } from '../../../components/safety/SafetyNotice.tsx';
import { HOTLINES, SAFETY_NOTICE_COPY } from '../../../config/safetyConfig.ts';
import {
  createTherapyId,
  DEFAULT_SAFETY_PLAN,
  exportTherapyJsonString,
  getSafetyPlan,
  isSafetyPlanNonEmpty,
  markSafetyPlanReminderShown,
  saveSafetyPlan,
} from '../../../services/storage/therapyStorage.ts';
import type { SafetyPlanData, StabilizeExerciseId } from '../../../types/selfCare.ts';
import { STABILIZE_EXERCISES } from '../stabilize/stabilizeData.ts';
import { compressLocalImageFile } from './imageCompression.ts';
import {
  SAFETY_PLAN_SUGGESTIONS,
  sanitizeExternalUrl,
  sanitizePhoneHref,
} from './safetyPlanData.ts';

type ViewMode = 'view' | 'edit';

export const SafetyPlanPage: React.FC = () => {
  const [plan, setPlan] = useState<SafetyPlanData>({
    ...DEFAULT_SAFETY_PLAN,
    personalKit: { ...DEFAULT_SAFETY_PLAN.personalKit },
  });
  const [mode, setMode] = useState<ViewMode>('edit');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Draft input states for list sections
  const [newWarningSign, setNewWarningSign] = useState('');
  const [newSelfSoothing, setNewSelfSoothing] = useState('');
  const [newDistraction, setNewDistraction] = useState('');
  const [newReason, setNewReason] = useState('');

  // Contact draft
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactNote, setContactNote] = useState('');

  // Custom hotline draft
  const [hotlineName, setHotlineName] = useState('');
  const [hotlinePhone, setHotlinePhone] = useState('');
  const [hotlineDesc, setHotlineDesc] = useState('');

  // Personal kit drafts
  const [songTitle, setSongTitle] = useState('');
  const [songLink, setSongLink] = useState('');
  const [quoteDraft, setQuoteDraft] = useState('');
  const [activityDraft, setActivityDraft] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [compressingImage, setCompressingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const loadPlan = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = await getSafetyPlan();
      setPlan(loaded);
      setMode(isSafetyPlanNonEmpty(loaded) ? 'view' : 'edit');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPlan();
  }, [loadPlan]);

  const persistPlan = async (next: SafetyPlanData, message?: string) => {
    setSaving(true);
    setErrorMessage(null);
    try {
      const saved = await saveSafetyPlan(next);
      setPlan(saved);
      markSafetyPlanReminderShown();
      if (message) setStatusMessage(message);
    } catch {
      setErrorMessage('Chưa thể lưu vào thiết bị. Nếu bạn vừa thêm ảnh, hãy thử xóa bớt ảnh cũ.');
    } finally {
      setSaving(false);
    }
  };

  const combinedSafetyText = useMemo(() => {
    return [
      ...plan.warningSigns,
      ...plan.selfSoothingActions,
      ...plan.distractions,
      plan.environmentSafetyNote,
      ...plan.reasonsToStay,
      ...plan.personalKit.quotes,
    ].join(' ');
  }, [plan]);

  const handleExportBackup = async () => {
    setErrorMessage(null);
    try {
      const json = await exportTherapyJsonString();
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const dateTag = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = url;
      link.download = `antam-hop-cuu-ho-${dateTag}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMessage('Đã xuất bản sao lưu JSON (bao gồm Hộp đồ cứu hộ cá nhân).');
    } catch {
      setErrorMessage('Chưa thể xuất tệp sao lưu lúc này.');
    }
  };

  const toggleStringInList = (
    field: 'warningSigns' | 'selfSoothingActions' | 'distractions' | 'reasonsToStay',
    value: string
  ) => {
    const clean = value.trim();
    if (!clean) return;
    setPlan((prev) => {
      const exists = prev[field].includes(clean);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== clean) : [...prev[field], clean],
      };
    });
  };

  const addStringToList = (
    field: 'warningSigns' | 'selfSoothingActions' | 'distractions' | 'reasonsToStay',
    value: string,
    clearFn: () => void
  ) => {
    const clean = value.trim();
    if (!clean) return;
    setPlan((prev) => ({
      ...prev,
      [field]: prev[field].includes(clean) ? prev[field] : [...prev[field], clean],
    }));
    clearFn();
  };

  const toggleStabilizeLink = (id: StabilizeExerciseId) => {
    setPlan((prev) => ({
      ...prev,
      linkedStabilizeIds: prev.linkedStabilizeIds.includes(id)
        ? prev.linkedStabilizeIds.filter((item) => item !== id)
        : [...prev.linkedStabilizeIds, id],
    }));
  };

  const handleAddContact = () => {
    const name = contactName.trim();
    const phone = contactPhone.trim();
    if (!name || !phone) return;
    setPlan((prev) => ({
      ...prev,
      contacts: [
        ...prev.contacts,
        {
          id: createTherapyId(),
          name,
          phone,
          note: contactNote.trim() || undefined,
        },
      ],
    }));
    setContactName('');
    setContactPhone('');
    setContactNote('');
  };

  const handleAddCustomHotline = () => {
    const name = hotlineName.trim();
    const phone = hotlinePhone.trim();
    if (!name || !phone) return;
    setPlan((prev) => ({
      ...prev,
      customHotlines: [
        ...prev.customHotlines,
        {
          id: createTherapyId(),
          name,
          phone,
          description: hotlineDesc.trim() || undefined,
        },
      ],
    }));
    setHotlineName('');
    setHotlinePhone('');
    setHotlineDesc('');
  };

  const handleAddSong = () => {
    const title = songTitle.trim();
    if (!title) return;
    const rawLink = songLink.trim();
    if (rawLink && !sanitizeExternalUrl(rawLink)) {
      setErrorMessage('Đường dẫn bài hát cần bắt đầu bằng https:// hoặc http://.');
      return;
    }
    setErrorMessage(null);
    setPlan((prev) => ({
      ...prev,
      personalKit: {
        ...prev.personalKit,
        songs: [
          ...prev.personalKit.songs,
          { id: createTherapyId(), title, link: rawLink || undefined },
        ],
      },
    }));
    setSongTitle('');
    setSongLink('');
  };

  const handleAddImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingImage(true);
    setErrorMessage(null);
    try {
      const { dataUrl } = await compressLocalImageFile(file);
      setPlan((prev) => ({
        ...prev,
        personalKit: {
          ...prev.personalKit,
          images: [
            ...prev.personalKit.images.slice(-5),
            {
              id: createTherapyId(),
              caption: imageCaption.trim() || undefined,
              dataUrl,
              createdAt: Date.now(),
            },
          ],
        },
      }));
      setImageCaption('');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Chưa thể nén và lưu ảnh này.');
    } finally {
      setCompressingImage(false);
      e.target.value = '';
    }
  };

  const linkedExercises = useMemo(
    () => STABILIZE_EXERCISES.filter((ex) => plan.linkedStabilizeIds.includes(ex.id)),
    [plan.linkedStabilizeIds]
  );

  return (
    <div className="animate-view-enter mx-auto max-w-4xl space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/companion"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 py-1 text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Đồng hành</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-elevated)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
            <span>Xuất sao lưu JSON</span>
          </button>

          <div
            role="tablist"
            aria-label="Chế độ xem hoặc soạn Hộp đồ cứu hộ"
            className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'view'}
              onClick={() => setMode('view')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors ${
                mode === 'view'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mở dùng ngay</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'edit'}
              onClick={() => setMode('edit')}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors ${
                mode === 'edit'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Soạn kế hoạch</span>
            </button>
          </div>
        </div>
      </div>

      <header>
        <h1 className="font-serif-zen text-4xl font-medium text-[var(--text-primary)]">
          Hộp đồ cứu hộ cá nhân
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          Bạn soạn sẵn kế hoạch an toàn này khi đang bình tĩnh, để lúc thấy chông chênh chỉ cần mở ra và đi theo từng bước dịu dàng.
        </p>
      </header>

      {/* Clear Local Backup Notice */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
        <span className="font-medium text-[var(--text-primary)]">Lưu ý về sao lưu: </span>
        Toàn bộ Hộp đồ cứu hộ và ảnh/bài hát cá nhân chỉ nằm trên thiết bị này. Nếu bạn xóa dữ liệu trình duyệt, nội dung sẽ mất — bạn nên bấm <strong className="text-[var(--text-primary)]">Xuất sao lưu JSON</strong> sau khi hoàn thành để giữ một bản dự phòng.
      </div>

      <SafetyNotice text={combinedSafetyText} />

      {statusMessage && (
        <div
          role="status"
          className="rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-primary)]"
        >
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--seal-border)] bg-[var(--seal-tint)] px-4 py-3 text-xs text-seal-text"
        >
          {errorMessage}
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
          Đang mở hộp đồ cứu hộ của bạn...
        </div>
      ) : mode === 'view' ? (
        <div className="space-y-6">
          {!isSafetyPlanNonEmpty(plan) && (
            <div className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-sm text-[var(--text-secondary)]">
              <p>
                Hộp đồ cứu hộ của bạn chưa có mục tự viết nào. Khi thấy thư thả, bạn có thể chuyển sang <strong className="text-[var(--text-primary)]">Soạn kế hoạch</strong> để chuẩn bị sẵn cho mình nhé.
              </p>
              <button
                type="button"
                onClick={() => setMode('edit')}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-[var(--accent-text)]"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bắt đầu soạn khi bình tĩnh</span>
              </button>
            </div>
          )}

          {/* Quick 1-tap Call/SMS Contacts & Hotlines FIRST in distress view */}
          <section className="space-y-4 rounded-3xl border border-[var(--accent-primary)]/35 bg-[var(--bg-surface)] p-6">
            <div className="flex items-center gap-2 text-[var(--accent-primary)]">
              <Phone className="h-5 w-5" aria-hidden="true" />
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                4 & 5. Người tin cậy và đường dây hỗ trợ
              </h2>
            </div>

            {plan.contacts.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {plan.contacts.map((c) => {
                  const cleanTel = sanitizePhoneHref(c.phone);
                  return (
                    <div
                      key={c.id}
                      className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                    >
                      <div>
                        <div className="text-sm font-medium text-[var(--text-primary)]">{c.name}</div>
                        <div className="mt-0.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                          {c.phone}
                        </div>
                        {c.note && (
                          <p className="mt-1 text-xs text-[var(--text-muted)]">{c.note}</p>
                        )}
                      </div>
                      {cleanTel && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <a
                            href={`tel:${cleanTel}`}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--accent-hover)]"
                          >
                            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Gọi ngay</span>
                          </a>
                          <a
                            href={`sms:${cleanTel}`}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                          >
                            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Nhắn tin</span>
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {HOTLINES.map((item) => {
                const tel = sanitizePhoneHref(item.phone);
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="text-xs font-medium text-[var(--text-primary)]">{item.name}</div>
                    <div className="mt-1 font-mono-tabular text-xs font-semibold text-[var(--accent-primary)]">
                      {item.phone}
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{item.description}</p>
                    {tel && (
                      <a
                        href={`tel:${tel}`}
                        className="mt-2 inline-flex min-h-[40px] items-center gap-1 text-xs font-medium text-[var(--accent-primary)] underline"
                      >
                        <Phone className="h-3 w-3" aria-hidden="true" />
                        <span>Gọi số này</span>
                      </a>
                    )}
                  </div>
                );
              })}

              {plan.customHotlines.map((h) => {
                const tel = sanitizePhoneHref(h.phone);
                return (
                  <div
                    key={h.id}
                    className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--bg-canvas)] p-3.5"
                  >
                    <div className="text-xs font-medium text-[var(--text-primary)]">{h.name}</div>
                    <div className="mt-1 font-mono-tabular text-xs font-semibold text-[var(--accent-primary)]">
                      {h.phone}
                    </div>
                    {h.description && (
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">{h.description}</p>
                    )}
                    {tel && (
                      <a
                        href={`tel:${tel}`}
                        className="mt-2 inline-flex min-h-[40px] items-center gap-1 text-xs font-medium text-[var(--accent-primary)] underline"
                      >
                        <Phone className="h-3 w-3" aria-hidden="true" />
                        <span>Gọi ngay</span>
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">{SAFETY_NOTICE_COPY.unverifiedHint}</p>
          </section>

          {/* 1, 2, 3, 6, 7 quick cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <h2 className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                1. Dấu hiệu mình đang khó chịu
              </h2>
              {plan.warningSigns.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--text-muted)]">Chưa thêm dấu hiệu.</p>
              ) : (
                <ul className="mt-2.5 space-y-1.5 text-sm text-[var(--text-secondary)]">
                  {plan.warningSigns.map((s) => (
                    <li key={s}>· {s}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <h2 className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                2. Việc mình tự làm để dịu lại
              </h2>
              {plan.selfSoothingActions.length > 0 && (
                <ul className="mt-2.5 space-y-1.5 text-sm text-[var(--text-secondary)]">
                  {plan.selfSoothingActions.map((s) => (
                    <li key={s}>· {s}</li>
                  ))}
                </ul>
              )}
              {linkedExercises.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {linkedExercises.map((ex) => (
                    <Link
                      key={ex.id}
                      to={`/care/stabilize?exercise=${ex.id}`}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--bg-surface-elevated)]"
                    >
                      <span>{ex.shortTitle}</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <h2 className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                3. Người / nơi / việc giúp xao nhãng
              </h2>
              {plan.distractions.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--text-muted)]">Chưa thêm mục nào.</p>
              ) : (
                <ul className="mt-2.5 space-y-1.5 text-sm text-[var(--text-secondary)]">
                  {plan.distractions.map((s) => (
                    <li key={s}>· {s}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
              <h2 className="font-serif-zen text-xl font-medium text-[var(--text-primary)]">
                6. Làm môi trường quanh mình an toàn hơn
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {plan.environmentSafetyNote || 'Chưa ghi chú cho phần này.'}
              </p>
            </section>
          </div>

          <section className="rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <div className="flex items-center gap-2 text-[var(--accent-primary)]">
              <Heart className="h-4 w-4" aria-hidden="true" />
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                7. Điều quan trọng với mình, người / việc mình muốn ở lại vì
              </h2>
            </div>
            {plan.reasonsToStay.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-muted)]">Chưa thêm mục nào.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-base text-[var(--text-primary)]">
                {plan.reasonsToStay.map((r) => (
                  <li key={r} className="rounded-2xl bg-[var(--bg-canvas)] px-4 py-2.5">
                    {r}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Personal Coping Kit View */}
          {(plan.personalKit.songs.length > 0 ||
            plan.personalKit.quotes.length > 0 ||
            plan.personalKit.images.length > 0 ||
            plan.personalKit.activities.length > 0) && (
            <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
              <div className="flex items-center gap-2 text-[var(--accent-primary)]">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                  Kho nâng đỡ cá nhân của bạn
                </h2>
              </div>

              {plan.personalKit.quotes.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[var(--text-muted)]">Câu nói nâng đỡ</div>
                  {plan.personalKit.quotes.map((q) => (
                    <blockquote
                      key={q}
                      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 font-serif-zen text-lg italic text-[var(--text-primary)]"
                    >
                      “{q}”
                    </blockquote>
                  ))}
                </div>
              )}

              {plan.personalKit.songs.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[var(--text-muted)]">Bài hát</div>
                  <div className="flex flex-wrap gap-2">
                    {plan.personalKit.songs.map((song) => {
                      const safeHref = sanitizeExternalUrl(song.link);
                      return safeHref ? (
                        <a
                          key={song.id}
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--accent-primary)] underline"
                        >
                          <Music className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{song.title}</span>
                        </a>
                      ) : (
                        <span
                          key={song.id}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs text-[var(--text-primary)]"
                        >
                          <Music className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                          <span>{song.title}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {plan.personalKit.images.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[var(--text-muted)]">Ảnh lưu cục bộ</div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {plan.personalKit.images.map((img) => (
                      <figure
                        key={img.id}
                        className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                      >
                        <img
                          src={img.dataUrl}
                          alt={img.caption || 'Hình ảnh bình yên cá nhân'}
                          className="h-40 w-full object-cover"
                        />
                        {img.caption && (
                          <figcaption className="px-3 py-2 text-xs text-[var(--text-secondary)]">
                            {img.caption}
                          </figcaption>
                        )}
                      </figure>
                    ))}
                  </div>
                </div>
              )}

              {plan.personalKit.activities.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-[var(--text-muted)]">Hoạt động nhỏ</div>
                  <div className="flex flex-wrap gap-2">
                    {plan.personalKit.activities.map((act) => (
                      <span
                        key={act}
                        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      >
                        {act}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      ) : (
        /* EDIT MODE */
        <div className="space-y-6">
          {/* 1. Warning Signs */}
          <section className="space-y-3 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              1. Dấu hiệu cho mình biết mình đang khó chịu
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Những tín hiệu sớm trên cơ thể, suy nghĩ hoặc thói quen cho thấy mình cần chậm lại và mở hộp cứu hộ.
            </p>
            <div className="flex flex-wrap gap-2">
              {SAFETY_PLAN_SUGGESTIONS.warningSigns.map((item) => {
                const selected = plan.warningSigns.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleStringInList('warningSigns', item)}
                    className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                      selected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newWarningSign}
                onChange={(e) => setNewWarningSign(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addStringToList('warningSigns', newWarningSign, () => setNewWarningSign(''));
                  }
                }}
                placeholder="Thêm dấu hiệu riêng của bạn..."
                className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() =>
                  addStringToList('warningSigns', newWarningSign, () => setNewWarningSign(''))
                }
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--text-primary)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm</span>
              </button>
            </div>
            {plan.warningSigns.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {plan.warningSigns.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => toggleStringInList('warningSigns', item)}
                      aria-label={`Xóa ${item}`}
                      className="text-[var(--text-muted)] hover:text-seal-text"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 2. Self-soothing + Link to Stabilize Now */}
          <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              2. Việc mình có thể tự làm để dịu lại
            </h2>
            <div className="flex flex-wrap gap-2">
              {SAFETY_PLAN_SUGGESTIONS.selfSoothing.map((item) => {
                const selected = plan.selfSoothingActions.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleStringInList('selfSoothingActions', item)}
                    className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                      selected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newSelfSoothing}
                onChange={(e) => setNewSelfSoothing(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addStringToList('selfSoothingActions', newSelfSoothing, () =>
                      setNewSelfSoothing('')
                    );
                  }
                }}
                placeholder="Thêm việc tự xoa dịu phù hợp với bạn..."
                className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() =>
                  addStringToList('selfSoothingActions', newSelfSoothing, () =>
                    setNewSelfSoothing('')
                  )
                }
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--text-primary)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm</span>
              </button>
            </div>
            {plan.selfSoothingActions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {plan.selfSoothingActions.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => toggleStringInList('selfSoothingActions', item)}
                      aria-label={`Xóa ${item}`}
                      className="text-[var(--text-muted)] hover:text-seal-text"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="border-t border-[var(--border-hairline)] pt-4">
              <div className="text-xs font-medium text-[var(--text-primary)]">
                Liên kết sẵn các bài trong “Ổn định ngay”
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {STABILIZE_EXERCISES.map((ex) => {
                  const selected = plan.linkedStabilizeIds.includes(ex.id);
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleStabilizeLink(ex.id)}
                      className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                        selected
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {ex.shortTitle}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. Distractions */}
          <section className="space-y-3 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              3. Người / nơi / việc giúp mình xao nhãng
            </h2>
            <div className="flex flex-wrap gap-2">
              {SAFETY_PLAN_SUGGESTIONS.distractions.map((item) => {
                const selected = plan.distractions.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleStringInList('distractions', item)}
                    className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                      selected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newDistraction}
                onChange={(e) => setNewDistraction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addStringToList('distractions', newDistraction, () => setNewDistraction(''));
                  }
                }}
                placeholder="Thêm nơi chốn, người hoặc hoạt động xao nhãng..."
                className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() =>
                  addStringToList('distractions', newDistraction, () => setNewDistraction(''))
                }
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--text-primary)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm</span>
              </button>
            </div>
            {plan.distractions.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {plan.distractions.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => toggleStringInList('distractions', item)}
                      aria-label={`Xóa ${item}`}
                      className="text-[var(--text-muted)] hover:text-seal-text"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 4. Trusted Contacts */}
          <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              4. Người mình có thể liên hệ
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Thêm tên và số điện thoại người thân, bạn bè tin cậy để hiện nút gọi/nhắn nhanh (tel:/sms:).
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Tên (vd: Chị Lan)"
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Số điện thoại"
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={contactNote}
                onChange={(e) => setContactNote(e.target.value)}
                placeholder="Ghi chú tùy chọn (vd: Gọi sau 18h)"
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
            </div>
            <button
              type="button"
              disabled={!contactName.trim() || !contactPhone.trim()}
              onClick={handleAddContact}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm người liên hệ</span>
            </button>

            {plan.contacts.length > 0 && (
              <div className="space-y-2">
                {plan.contacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-medium text-[var(--text-primary)]">{c.name}</span>{' '}
                      <span className="font-mono-tabular text-[var(--accent-primary)]">{c.phone}</span>
                      {c.note && <span className="text-[var(--text-muted)]"> · {c.note}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPlan((prev) => ({
                          ...prev,
                          contacts: prev.contacts.filter((x) => x.id !== c.id),
                        }))
                      }
                      aria-label={`Xóa ${c.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--text-muted)] hover:text-seal-text"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. Professionals & Hotlines */}
          <section className="space-y-4 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              5. Chuyên gia và đường dây hỗ trợ
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Các đường dây mặc định trong app luôn hiển thị sẵn. Bạn có thể thêm số bác sĩ, nhà tâm lý hoặc phòng khám của riêng mình.
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {HOTLINES.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs"
                >
                  <div className="font-medium text-[var(--text-primary)]">{item.name}</div>
                  <div className="mt-0.5 font-mono-tabular text-[var(--accent-primary)]">{item.phone}</div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <input
                type="text"
                value={hotlineName}
                onChange={(e) => setHotlineName(e.target.value)}
                placeholder="Tên chuyên gia / cơ sở"
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              <input
                type="tel"
                value={hotlinePhone}
                onChange={(e) => setHotlinePhone(e.target.value)}
                placeholder="Số điện thoại"
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              <input
                type="text"
                value={hotlineDesc}
                onChange={(e) => setHotlineDesc(e.target.value)}
                placeholder="Giờ làm việc / ghi chú"
                className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
            </div>
            <button
              type="button"
              disabled={!hotlineName.trim() || !hotlinePhone.trim()}
              onClick={handleAddCustomHotline}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm chuyên gia / đường dây riêng</span>
            </button>

            {plan.customHotlines.length > 0 && (
              <div className="space-y-2">
                {plan.customHotlines.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-medium text-[var(--text-primary)]">{h.name}</span>{' '}
                      <span className="font-mono-tabular text-[var(--accent-primary)]">{h.phone}</span>
                      {h.description && (
                        <span className="text-[var(--text-muted)]"> · {h.description}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPlan((prev) => ({
                          ...prev,
                          customHotlines: prev.customHotlines.filter((x) => x.id !== h.id),
                        }))
                      }
                      aria-label={`Xóa ${h.name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--text-muted)] hover:text-seal-text"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 6. Safer Environment */}
          <section className="space-y-3 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              6. Làm môi trường quanh mình an toàn hơn
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Viết 1–2 câu ngắn nhắc mình cách giữ khoảng không gian quanh mình êm dịu và an toàn (ví dụ: cất gọn vật dễ gây hại, ra phòng khách có ánh sáng hoặc ngồi ở nơi có người thân).
            </p>
            <textarea
              rows={3}
              value={plan.environmentSafetyNote}
              onChange={(e) =>
                setPlan((prev) => ({ ...prev, environmentSafetyNote: e.target.value }))
              }
              placeholder="Viết 1–2 câu ngắn cho chính mình..."
              className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-sm text-[var(--text-primary)]"
            />
          </section>

          {/* 7. Reasons to Stay */}
          <section className="space-y-3 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
              7. Điều quan trọng với mình, người / việc mình muốn ở lại vì
            </h2>
            <div className="flex flex-wrap gap-2">
              {SAFETY_PLAN_SUGGESTIONS.reasonsToStay.map((item) => {
                const selected = plan.reasonsToStay.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleStringInList('reasonsToStay', item)}
                    className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                      selected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-text)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addStringToList('reasonsToStay', newReason, () => setNewReason(''));
                  }
                }}
                placeholder="Thêm người, kỷ niệm hoặc điều bạn muốn ở lại vì..."
                className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() =>
                  addStringToList('reasonsToStay', newReason, () => setNewReason(''))
                }
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--text-primary)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm</span>
              </button>
            </div>
            {plan.reasonsToStay.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {plan.reasonsToStay.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => toggleStringInList('reasonsToStay', item)}
                      aria-label={`Xóa ${item}`}
                      className="text-[var(--text-muted)] hover:text-seal-text"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Personal Coping Kit */}
          <section className="space-y-5 rounded-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <div>
              <h2 className="font-serif-zen text-2xl font-medium text-[var(--text-primary)]">
                Kho cá nhân (Bài hát · Câu nói · Ảnh · Hoạt động)
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Ảnh tải lên được nén nhỏ ngay trên trình duyệt để tiết kiệm dung lượng thiết bị.
              </p>
            </div>

            {/* Songs */}
            <div className="space-y-2 border-b border-[var(--border-hairline)] pb-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                <Music className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Bài hát giúp dịu lòng</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={songTitle}
                  onChange={(e) => setSongTitle(e.target.value)}
                  placeholder="Tên bài hát"
                  className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
                <input
                  type="url"
                  value={songLink}
                  onChange={(e) => setSongLink(e.target.value)}
                  placeholder="Link tự dán (https://..., tùy chọn)"
                  className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
              </div>
              <button
                type="button"
                disabled={!songTitle.trim()}
                onClick={handleAddSong}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm bài hát</span>
              </button>
              {plan.personalKit.songs.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {plan.personalKit.songs.map((s) => (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-2 rounded-xl bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                    >
                      <span>{s.title}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPlan((prev) => ({
                            ...prev,
                            personalKit: {
                              ...prev.personalKit,
                              songs: prev.personalKit.songs.filter((x) => x.id !== s.id),
                            },
                          }))
                        }
                        aria-label={`Xóa ${s.title}`}
                        className="text-[var(--text-muted)] hover:text-seal-text"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Quotes */}
            <div className="space-y-2 border-b border-[var(--border-hairline)] pb-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                <Quote className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Câu nói giữ vững lòng mình</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={quoteDraft}
                  onChange={(e) => setQuoteDraft(e.target.value)}
                  placeholder="Ví dụ: Cơn sóng này rồi cũng sẽ lắng xuống..."
                  className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  disabled={!quoteDraft.trim()}
                  onClick={() => {
                    const q = quoteDraft.trim();
                    if (!q) return;
                    setPlan((prev) => ({
                      ...prev,
                      personalKit: {
                        ...prev.personalKit,
                        quotes: prev.personalKit.quotes.includes(q)
                          ? prev.personalKit.quotes
                          : [...prev.personalKit.quotes, q],
                      },
                    }));
                    setQuoteDraft('');
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thêm câu nói</span>
                </button>
              </div>
              {plan.personalKit.quotes.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {plan.personalKit.quotes.map((q) => (
                    <div
                      key={q}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-canvas)] px-3.5 py-2 text-xs text-[var(--text-primary)]"
                    >
                      <span>“{q}”</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPlan((prev) => ({
                            ...prev,
                            personalKit: {
                              ...prev.personalKit,
                              quotes: prev.personalKit.quotes.filter((x) => x !== q),
                            },
                          }))
                        }
                        aria-label="Xóa câu nói"
                        className="text-[var(--text-muted)] hover:text-seal-text"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Compressed Local Images */}
            <div className="space-y-2 border-b border-[var(--border-hairline)] pb-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                <ImagePlus className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Ảnh bình yên (tối đa 6 ảnh, tự nén cục bộ)</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  placeholder="Chú thích ảnh (tùy chọn)"
                  className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleAddImage(e)}
                  className="sr-only"
                  aria-label="Chọn ảnh lưu cục bộ"
                />
                <button
                  type="button"
                  disabled={compressingImage}
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span>{compressingImage ? 'Đang nén ảnh...' : 'Chọn ảnh trên máy'}</span>
                </button>
              </div>
              {plan.personalKit.images.length > 0 && (
                <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
                  {plan.personalKit.images.map((img) => (
                    <div
                      key={img.id}
                      className="relative overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]"
                    >
                      <img
                        src={img.dataUrl}
                        alt={img.caption || 'Ảnh bình yên'}
                        className="h-32 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPlan((prev) => ({
                            ...prev,
                            personalKit: {
                              ...prev.personalKit,
                              images: prev.personalKit.images.filter((x) => x.id !== img.id),
                            },
                          }))
                        }
                        aria-label="Xóa ảnh"
                        className="absolute right-1.5 top-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      {img.caption && (
                        <div className="px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]">
                          {img.caption}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Activities */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-[var(--text-primary)]">
                Hoạt động nhỏ giúp bạn dễ thở hơn
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={activityDraft}
                  onChange={(e) => setActivityDraft(e.target.value)}
                  placeholder="Ví dụ: Pha một ấm trà hoa cúc"
                  className="min-h-[44px] flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  disabled={!activityDraft.trim()}
                  onClick={() => {
                    const a = activityDraft.trim();
                    if (!a) return;
                    setPlan((prev) => ({
                      ...prev,
                      personalKit: {
                        ...prev.personalKit,
                        activities: prev.personalKit.activities.includes(a)
                          ? prev.personalKit.activities
                          : [...prev.personalKit.activities, a],
                      },
                    }));
                    setActivityDraft('');
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--text-primary)] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thêm</span>
                </button>
              </div>
              {plan.personalKit.activities.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {plan.personalKit.activities.map((a) => (
                    <span
                      key={a}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                    >
                      <span>{a}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPlan((prev) => ({
                            ...prev,
                            personalKit: {
                              ...prev.personalKit,
                              activities: prev.personalKit.activities.filter((x) => x !== a),
                            },
                          }))
                        }
                        aria-label={`Xóa ${a}`}
                        className="text-[var(--text-muted)] hover:text-seal-text"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void persistPlan(plan, 'Đã lưu Hộp đồ cứu hộ cá nhân trên thiết bị.').then(() =>
                  setMode('view')
                )
              }
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-6 py-2.5 text-sm font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Đang lưu...' : 'Lưu Hộp đồ cứu hộ'}</span>
            </button>
          </div>
        </div>
      )}

      <TherapyDisclaimer />
    </div>
  );
};

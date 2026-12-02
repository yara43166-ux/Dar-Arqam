import { useState, useEffect, FormEvent, ChangeEvent } from 'react';
import { X, Trophy, Plus, Trash2, Image as ImageIcon, Upload } from 'lucide-react';
import {
  COMPETITION_COVER_OPTIONS,
  CompetitionLevel,
  CompetitionStatus,
  LEVEL_NAME_OPTIONS,
  LevelNumberLabel,
  QuranCompetition,
  isCompetitionDeadlineReached,
} from '../../types/competition';
import { getTodayLocalISO } from '../../types/attendance';
import { compressDataUrlIfNeeded } from '../../firebase/mappers';

export interface CompetitionFormPayload {
  title: string;
  month: string;
  description: string;
  location: string;
  registrationDeadline: string;
  status: CompetitionStatus;
  coverImage: string;
  note: string;
  boysContact: string;
  girlsContact: string;
  levels: CompetitionLevel[];
}

interface CompetitionFormModalProps {
  isOpen: boolean;
  editingCompetition: QuranCompetition | null;
  onClose: () => void;
  onSave: (data: CompetitionFormPayload) => void;
}

const CREATE_STATUS_OPTIONS: CompetitionStatus[] = [
  'التسجيل مفتوح',
  'التسجيل مغلق',
];

const EDIT_STATUS_OPTIONS: CompetitionStatus[] = [
  'التسجيل مفتوح',
  'التسجيل مغلق',
  'انتهت المسابقة',
];

function createEmptyLevel(index: number): CompetitionLevel {
  const defaultName =
    LEVEL_NAME_OPTIONS[index] ?? LEVEL_NAME_OPTIONS[0];
  return {
    id: `lvl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: defaultName,
    memorizationScope: '',
    conditions: '',
  };
}

export function CompetitionFormModal({
  isOpen,
  editingCompetition,
  onClose,
  onSave,
}: CompetitionFormModalProps) {
  const [title, setTitle] = useState('');
  const [month, setMonth] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [registrationDeadline, setRegistrationDeadline] = useState('');
  const [status, setStatus] = useState<CompetitionStatus>('التسجيل مفتوح');
  const [coverImage, setCoverImage] = useState<string>(
    COMPETITION_COVER_OPTIONS[0].url
  );
  const [note, setNote] = useState('');
  const [boysContact, setBoysContact] = useState('');
  const [girlsContact, setGirlsContact] = useState('');
  const [levels, setLevels] = useState<CompetitionLevel[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingCompetition) {
      setTitle(editingCompetition.title);
      setMonth(editingCompetition.month);
      setDescription(editingCompetition.description);
      setLocation(editingCompetition.location);
      setRegistrationDeadline(editingCompetition.registrationDeadline);
      setStatus(editingCompetition.status);
      setCoverImage(
        editingCompetition.coverImage || COMPETITION_COVER_OPTIONS[0].url
      );
      setNote(editingCompetition.note ?? '');
      setBoysContact(editingCompetition.boysContact ?? '');
      setGirlsContact(editingCompetition.girlsContact ?? '');
      setLevels(
        editingCompetition.levels.map((lvl) => ({
          id: lvl.id,
          name: lvl.name,
          memorizationScope: lvl.memorizationScope,
          conditions: lvl.conditions ?? '',
        }))
      );
    } else {
      setTitle('');
      setMonth('نوفمبر 2026');
      setDescription('');
      setLocation('مقر دار الأرقم');
      // Default to +7 days so new competition starts open rather than closing immediately today
      const d = new Date();
      d.setDate(d.getDate() + 7);
      const defaultDeadline = `${d.getFullYear()}-${String(
        d.getMonth() + 1
      ).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      setRegistrationDeadline(defaultDeadline);
      setStatus('التسجيل مفتوح');
      setCoverImage(COMPETITION_COVER_OPTIONS[0].url);
      setNote('');
      setBoysContact('');
      setGirlsContact('');
      setLevels([createEmptyLevel(0)]);
    }
    setError(null);
  }, [isOpen, editingCompetition]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const isEditing = Boolean(editingCompetition);
  const statusOptions = isEditing ? EDIT_STATUS_OPTIONS : CREATE_STATUS_OPTIONS;

  const handleAddLevelRow = () => {
    setLevels((prev) => [...prev, createEmptyLevel(prev.length)]);
  };

  const handleUpdateLevelRow = (
    id: string,
    field: keyof CompetitionLevel,
    value: string
  ) => {
    setLevels((prev) =>
      prev.map((lvl) =>
        lvl.id === id
          ? {
              ...lvl,
              [field]:
                field === 'name' ? (value as LevelNumberLabel) : value,
            }
          : lvl
      )
    );
    if (error) setError(null);
  };

  const handleRemoveLevelRow = (id: string) => {
    setLevels((prev) => prev.filter((lvl) => lvl.id !== id));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedMonth = month.trim();
    const trimmedDesc = description.trim();
    const trimmedLoc = location.trim();

    if (!trimmedTitle) {
      setError('يرجى إدخال اسم المسابقة.');
      return;
    }
    if (!trimmedMonth) {
      setError('يرجى تحديد شهر المسابقة.');
      return;
    }
    if (!trimmedDesc) {
      setError('يرجى إدخال وصف المسابقة.');
      return;
    }
    if (!trimmedLoc) {
      setError('يرجى إدخال مكان المسابقة.');
      return;
    }
    if (!registrationDeadline) {
      setError('يرجى تحديد آخر موعد للتسجيل.');
      return;
    }
    if (levels.length === 0) {
      setError('يرجى إضافة مستوى واحد على الأقل للمسابقة.');
      return;
    }

    const cleanedLevels = levels.map((lvl) => ({
      ...lvl,
      memorizationScope: lvl.memorizationScope.trim(),
      conditions: (lvl.conditions ?? '').trim(),
    }));

    if (cleanedLevels.some((lvl) => !lvl.memorizationScope)) {
      setError('يرجى إدخال نطاق الحفظ المطلوب لكل مستوى.');
      return;
    }

    const effectiveStatus: CompetitionStatus =
      status === 'التسجيل مفتوح' &&
      isCompetitionDeadlineReached(registrationDeadline)
        ? 'التسجيل مغلق'
        : status;

    onSave({
      title: trimmedTitle,
      month: trimmedMonth,
      description: trimmedDesc,
      location: trimmedLoc,
      registrationDeadline,
      status: effectiveStatus,
      coverImage,
      note: note.trim(),
      boysContact: boysContact.trim(),
      girlsContact: girlsContact.trim(),
      levels: cleanedLevels,
    });
  };

  const handleCustomImageUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('يرجى اختيار ملف صورة صالح.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressDataUrlIfNeeded(reader.result, 450_000);
        setCoverImage(compressed);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="competition-form-title"
    >
      <div
        className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/10 text-[#07552F]">
              <Trophy className="h-4 w-4" />
            </div>
            <h2
              id="competition-form-title"
              className="text-base sm:text-lg font-extrabold text-[#07552F]"
            >
              {isEditing
                ? 'تعديل المسابقة الشهرية'
                : 'إنشاء مسابقة شهرية جديدة'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5E6D63] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors focus-visible:outline-2 focus-visible:outline-[#07552F]"
            aria-label="إغلاق النافذة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 space-y-5"
          noValidate
        >
          {/* Basic Monthly Competition Info */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="comp-title"
                className="block text-sm font-bold text-[#16241B] mb-1.5"
              >
                اسم المسابقة
              </label>
              <input
                id="comp-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="مثال: المسابقة القرآنية الشهرية"
                className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                autoFocus
              />
            </div>

            <div>
              <label
                htmlFor="comp-month"
                className="block text-sm font-bold text-[#16241B] mb-1.5"
              >
                الشهر
              </label>
              <input
                id="comp-month"
                type="text"
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="مثال: نوفمبر 2026"
                className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="comp-desc"
              className="block text-sm font-bold text-[#16241B] mb-1.5"
            >
              وصف المسابقة
            </label>
            <textarea
              id="comp-desc"
              rows={2}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (error) setError(null);
              }}
              placeholder="اكتب وصفًا مختصرًا لأهداف المسابقة الشهرية..."
              className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label
                htmlFor="comp-location"
                className="block text-sm font-bold text-[#16241B] mb-1.5"
              >
                مكان المسابقة
              </label>
              <input
                id="comp-location"
                type="text"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="مقر دار الأرقم"
                className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
              />
            </div>

            <div>
              <label
                htmlFor="comp-deadline"
                className="block text-sm font-bold text-[#16241B] mb-1.5"
              >
                آخر موعد للتسجيل
              </label>
              <input
                id="comp-deadline"
                type="date"
                value={registrationDeadline}
                onChange={(e) => {
                  setRegistrationDeadline(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2.5 text-sm font-bold text-[#16241B] tabular-nums focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
              />
              {isCompetitionDeadlineReached(registrationDeadline) &&
                status === 'التسجيل مفتوح' && (
                  <p className="mt-1 text-[11px] font-bold text-[#967023]">
                    سيُغلق التسجيل تلقائيًا لحلول آخر موعد للتسجيل.
                  </p>
                )}
            </div>

            <div>
              <label
                htmlFor="comp-status"
                className="block text-sm font-bold text-[#16241B] mb-1.5"
              >
                حالة المسابقة
              </label>
              <select
                id="comp-status"
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as CompetitionStatus)
                }
                className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2.5 text-sm font-bold text-[#16241B] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
              >
                {statusOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Cover Image Picker with Month Name Preview */}
          <div className="pt-2 border-t border-[#EFE8D5] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#16241B]">
                <ImageIcon className="h-4 w-4 text-[#C69A42]" />
                <span>صورة غلاف المسابقة (تظهر باسم الشهر)</span>
              </span>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DDD3BA] bg-[#FCF8EE] px-3 py-1.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors">
                <Upload className="h-3.5 w-3.5" />
                <span>رفع صورة مخصصة</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCustomImageUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {COMPETITION_COVER_OPTIONS.map((opt) => {
                const selected = coverImage === opt.url;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCoverImage(opt.url)}
                    className={`relative overflow-hidden rounded-xl border text-right transition-all ${
                      selected
                        ? 'border-[#07552F] ring-2 ring-[#07552F]/25'
                        : 'border-[#DDD3BA] hover:border-[#C69A42]'
                    }`}
                  >
                    <div className="relative aspect-[16/10] w-full bg-[#0A2215]">
                      <img
                        src={opt.url}
                        alt={opt.label}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#062918]/85 via-[#062918]/25 to-transparent" />
                      <span className="absolute bottom-2 right-2 left-2 truncate text-[11px] font-extrabold text-white">
                        {month.trim() || 'شهر المسابقة'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Levels Management Inside Competition */}
          <div className="pt-3 border-t border-[#EFE8D5] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[#07552F]">
                  مستويات المسابقة
                </h3>
                <p className="text-xs text-[#647167]">
                  أضف المستويات المطلوبة وحدد نطاق الحفظ لكل مستوى.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddLevelRow}
                className="inline-flex items-center gap-1 rounded-xl border border-[#07552F]/25 bg-[#FCF8EE] px-3 py-1.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة مستوى</span>
              </button>
            </div>

            <div className="divide-y divide-[#EFE8D5]">
              {levels.map((lvl, idx) => (
                <div key={lvl.id} className="py-3.5 space-y-3 first:pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#967023]">
                      مستوى #{idx + 1}
                    </span>

                    {levels.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLevelRow(lvl.id)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#9B2C2C] hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>حذف المستوى</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-bold text-[#55645A] mb-1">
                        اسم المستوى
                      </label>
                      <select
                        value={lvl.name}
                        onChange={(e) =>
                          handleUpdateLevelRow(lvl.id, 'name', e.target.value)
                        }
                        className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3 py-2 text-xs sm:text-sm font-bold text-[#16241B] focus:border-[#07552F] focus:outline-none"
                      >
                        {LEVEL_NAME_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            المستوى {opt}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-[#55645A] mb-1">
                        نطاق الحفظ المطلوب
                      </label>
                      <input
                        type="text"
                        value={lvl.memorizationScope}
                        onChange={(e) =>
                          handleUpdateLevelRow(
                            lvl.id,
                            'memorizationScope',
                            e.target.value
                          )
                        }
                        placeholder="مثال: ثلاثة أجزاء (من سورة المجادلة إلى الناس)"
                        className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3 py-2 text-xs sm:text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#55645A] mb-1">
                      شروط المستوى (اختياري)
                    </label>
                    <input
                      type="text"
                      value={lvl.conditions ?? ''}
                      onChange={(e) =>
                        handleUpdateLevelRow(
                          lvl.id,
                          'conditions',
                          e.target.value
                        )
                      }
                      placeholder="مثال: إتقان أحكام التجويد والانتظام في الحلقات"
                      className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3 py-2 text-xs sm:text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Boys / Girls Contact Fields */}
          <div className="pt-3 border-t border-[#EFE8D5] grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="comp-boys-contact"
                className="block text-sm font-bold text-[#16241B] mb-1.5"
              >
                تواصل البنين (اختياري)
              </label>
              <input
                id="comp-boys-contact"
                type="text"
                dir="ltr"
                value={boysContact}
                onChange={(e) => setBoysContact(e.target.value)}
                placeholder="+201012345678 أو رابط الجروب"
                className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2.5 text-sm text-[#16241B] text-right placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
              />
            </div>

            <div>
              <label
                htmlFor="comp-girls-contact"
                className="block text-sm font-bold text-[#16241B] mb-1.5"
              >
                تواصل البنات (اختياري)
              </label>
              <input
                id="comp-girls-contact"
                type="text"
                dir="ltr"
                value={girlsContact}
                onChange={(e) => setGirlsContact(e.target.value)}
                placeholder="+201012345678 أو رابط الجروب"
                className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2.5 text-sm text-[#16241B] text-right placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
              />
            </div>
          </div>

          {/* General Note for the Whole Competition (shown at the end) */}
          <div className="pt-3 border-t border-[#EFE8D5]">
            <label
              htmlFor="comp-note"
              className="block text-sm font-bold text-[#16241B] mb-1.5"
            >
              ملحوظة عامة للمسابقة (اختياري)
            </label>
            <textarea
              id="comp-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="اكتب أي تعليمات أو ملحوظة عامة تظهر في نهاية صفحة المسابقة للجميع..."
              className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15 resize-none"
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-[#9B2C2C]" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EFE8D5]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-4 py-2.5 text-sm font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
            >
              {isEditing ? 'حفظ التعديلات' : 'إنشاء المسابقة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useState, useEffect, FormEvent } from 'react';
import { X, Layers, Plus, Pencil, Trash2 } from 'lucide-react';
import {
  CompetitionLevel,
  LEVEL_NAME_OPTIONS,
  LevelNumberLabel,
  QuranCompetition,
} from '../../types/competition';

interface CompetitionLevelsModalProps {
  competition: QuranCompetition | null;
  onClose: () => void;
  onSaveLevels: (competitionId: string, levels: CompetitionLevel[]) => void;
}

export function CompetitionLevelsModal({
  competition,
  onClose,
  onSaveLevels,
}: CompetitionLevelsModalProps) {
  const [editingLevelId, setEditingLevelId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState<LevelNumberLabel>('الأول');
  const [memorizationScope, setMemorizationScope] = useState('');
  const [conditions, setConditions] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!competition) return;
    setEditingLevelId(null);
    setIsAdding(false);
    setError(null);
  }, [competition]);

  useEffect(() => {
    if (!competition) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [competition, onClose]);

  if (!competition) {
    return null;
  }

  const startAdd = () => {
    const nextOption =
      LEVEL_NAME_OPTIONS[competition.levels.length] ?? LEVEL_NAME_OPTIONS[0];
    setName(nextOption);
    setMemorizationScope('');
    setConditions('');
    setEditingLevelId(null);
    setIsAdding(true);
    setError(null);
  };

  const startEdit = (lvl: CompetitionLevel) => {
    setName(lvl.name);
    setMemorizationScope(lvl.memorizationScope);
    setConditions(lvl.conditions ?? '');
    setEditingLevelId(lvl.id);
    setIsAdding(false);
    setError(null);
  };

  const cancelEditor = () => {
    setEditingLevelId(null);
    setIsAdding(false);
    setError(null);
  };

  const handleSaveForm = (event: FormEvent) => {
    event.preventDefault();
    const trimmedScope = memorizationScope.trim();
    const trimmedConditions = conditions.trim();
    if (!trimmedScope) {
      setError('يرجى إدخال نطاق الحفظ المطلوب.');
      return;
    }

    if (isAdding) {
      const newLevel: CompetitionLevel = {
        id: `lvl-${Date.now()}`,
        name,
        memorizationScope: trimmedScope,
        conditions: trimmedConditions,
      };
      onSaveLevels(competition.id, [...competition.levels, newLevel]);
      cancelEditor();
    } else if (editingLevelId) {
      const updated = competition.levels.map((lvl) =>
        lvl.id === editingLevelId
          ? {
              ...lvl,
              name,
              memorizationScope: trimmedScope,
              conditions: trimmedConditions,
            }
          : lvl
      );
      onSaveLevels(competition.id, updated);
      cancelEditor();
    }
  };

  const handleDeleteLevel = (levelId: string) => {
    if (competition.levels.length <= 1) {
      setError('يجب أن تحتوي المسابقة على مستوى واحد على الأقل.');
      return;
    }
    const updated = competition.levels.filter((lvl) => lvl.id !== levelId);
    onSaveLevels(competition.id, updated);
    if (editingLevelId === levelId) {
      cancelEditor();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="competition-levels-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 flex w-full max-w-2xl max-h-[90vh] flex-col rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/10 text-[#07552F]">
              <Layers className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="competition-levels-modal-title"
                className="text-base sm:text-lg font-extrabold text-[#07552F] truncate"
              >
                إدارة مستويات المسابقة
              </h2>
              <p className="text-xs text-[#5E6D63] truncate">
                {competition.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5E6D63] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors"
            aria-label="إغلاق النافذة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-[#16241B]">
              المستويات المسجلة ({competition.levels.length})
            </span>

            {!isAdding && !editingLevelId && (
              <button
                type="button"
                onClick={startAdd}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5 text-[#C69A42]" />
                <span>إضافة مستوى</span>
              </button>
            )}
          </div>

          {/* Add / Edit Level Inline Form */}
          {(isAdding || editingLevelId) && (
            <form
              onSubmit={handleSaveForm}
              className="rounded-xl border border-[#C69A42]/50 bg-[#FCF8EE] p-4 space-y-3"
              noValidate
            >
              <h3 className="text-sm font-extrabold text-[#07552F]">
                {isAdding ? 'إضافة مستوى جديد' : 'تعديل بيانات المستوى'}
              </h3>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-[#55645A] mb-1">
                    اسم المستوى
                  </label>
                  <select
                    value={name}
                    onChange={(e) =>
                      setName(e.target.value as LevelNumberLabel)
                    }
                    className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3 py-2 text-sm font-bold text-[#16241B] focus:border-[#07552F] focus:outline-none"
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
                    value={memorizationScope}
                    onChange={(e) => {
                      setMemorizationScope(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="مثال: خمسة أجزاء (من الأحقاف إلى الناس)"
                    className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3 py-2 text-sm text-[#16241B] focus:border-[#07552F] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#55645A] mb-1">
                  شروط المستوى (اختياري)
                </label>
                <input
                  type="text"
                  value={conditions}
                  onChange={(e) => setConditions(e.target.value)}
                  placeholder="مثال: إتقان أحكام التجويد والانتظام في الحلقات"
                  className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3 py-2 text-sm text-[#16241B] focus:border-[#07552F] focus:outline-none"
                />
              </div>

              {error && (
                <p className="text-xs font-semibold text-[#9B2C2C]" role="alert">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={cancelEditor}
                  className="rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-1.5 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#07552F] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors"
                >
                  {isAdding ? 'إضافة المستوى' : 'حفظ التعديل'}
                </button>
              </div>
            </form>
          )}

          {error && !isAdding && !editingLevelId && (
            <p className="text-xs font-semibold text-[#9B2C2C]" role="alert">
              {error}
            </p>
          )}

          {/* Existing Levels List */}
          <div className="divide-y divide-[#EFE8D5]">
            {competition.levels.map((lvl) => (
              <div
                key={lvl.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-extrabold text-[#07552F]">
                    المستوى {lvl.name}
                  </p>
                  <p className="text-sm font-bold text-[#16241B]">
                    نطاق الحفظ: {lvl.memorizationScope}
                  </p>
                  {lvl.conditions && lvl.conditions.trim() !== '' && (
                    <p className="text-xs text-[#5E6D63]">
                      الشروط: {lvl.conditions}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
                  <button
                    type="button"
                    onClick={() => startEdit(lvl)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>تعديل</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteLevel(lvl.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#F1D5D5] bg-white px-2.5 py-1.5 text-xs font-bold text-[#9B2C2C] hover:bg-[#FDF2F2] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-[#EFE8D5] bg-[#FCF8EE] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-sm font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}

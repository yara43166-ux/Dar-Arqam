import { useState, useEffect, FormEvent } from 'react';
import { X, Mic, Send } from 'lucide-react';
import { Student } from '../../types/student';
import { formatArabicDate, getTodayLocalISO } from '../../types/attendance';
import { StudentCodeBadge } from '../StudentCodeBadge';

interface RecitationRequestFormModalProps {
  isOpen: boolean;
  student: Student | null;
  onClose: () => void;
  onSubmit: (studentNote: string) => void;
}

export function RecitationRequestFormModal({
  isOpen,
  student,
  onClose,
  onSubmit,
}: RecitationRequestFormModalProps) {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setNote('');
  }, [isOpen]);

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

  if (!isOpen || !student) {
    return null;
  }

  const todayISO = getTodayLocalISO();

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit(note.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recitation-request-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/10 text-[#07552F]">
              <Mic className="h-4 w-4" />
            </div>
            <h2
              id="recitation-request-modal-title"
              className="text-base sm:text-lg font-extrabold text-[#07552F]"
            >
              طلب تسميع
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

        <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
          {/* Automatic metadata (not editable fields) */}
          <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[#F2ECE0] text-xs text-[#5E6D63]">
            <span className="inline-flex items-center gap-1.5">
              <span>الطالب:</span>
              <strong className="text-[#16241B]">{student.name}</strong>
              <StudentCodeBadge code={student.studentCode} />
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              التاريخ: {formatArabicDate(todayISO)} ({todayISO})
            </span>
          </div>

          {/* ONLY optional notes field */}
          <div>
            <label
              htmlFor="student-recitation-note"
              className="block text-sm font-bold text-[#16241B] mb-1.5"
            >
              ملاحظات (اختياري)
            </label>
            <textarea
              id="student-recitation-note"
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="اكتب أي ملاحظة تود إيصالها للشيخ (اختياري)..."
              className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15 resize-none"
              autoFocus
            />
          </div>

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
              className="inline-flex items-center gap-2 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
            >
              <Send className="h-4 w-4 text-[#C69A42]" />
              <span>إرسال الطلب</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Student } from '../../types/student';
import { StudentCodeBadge } from '../StudentCodeBadge';

interface DeleteStudentModalProps {
  student: Student | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteStudentModal({
  student,
  onCancel,
  onConfirm,
}: DeleteStudentModalProps) {
  useEffect(() => {
    if (!student) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onCancel();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [student, onCancel]);

  if (!student) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-student-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
        onClick={onCancel}
      />

      {/* Dialog panel */}
      <div className="relative z-10 w-full max-w-sm rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[#9B2C2C] shrink-0" />
            <h2
              id="delete-student-title"
              className="text-base font-extrabold text-[#16241B]"
            >
              تأكيد الحذف
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5E6D63] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-sm font-bold text-[#16241B] leading-relaxed">
            هل أنت متأكد من حذف هذا الطالب؟
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[#5E6D63]">
            <span>الطالب:</span>
            <span className="font-bold text-[#07552F]">{student.name}</span>
            <StudentCodeBadge code={student.studentCode} />
          </p>

          <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-[#EFE8D5]">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-4 py-2 text-sm font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className="rounded-xl bg-[#9B2C2C] px-5 py-2 text-sm font-bold text-white hover:bg-[#7F1D1D] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9B2C2C]"
            >
              حذف
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

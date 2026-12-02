import { useState, useEffect } from 'react';
import {
  X,
  Mic,
  CheckCircle2,
  XCircle,
  MessageSquare,
} from 'lucide-react';
import {
  RecitationRequest,
  RecitationRequestStatus,
} from '../../types/recitation';
import { formatArabicDate } from '../../types/attendance';
import { StudentCodeBadge } from '../StudentCodeBadge';

interface RecitationDetailsModalProps {
  request: RecitationRequest | null;
  studentCode?: string | null;
  onClose: () => void;
  onUpdateRequest: (
    requestId: string,
    updates: {
      status?: RecitationRequestStatus;
      sheikhNote?: string;
    }
  ) => void | Promise<void>;
}

export function RecitationDetailsModal({
  request,
  studentCode,
  onClose,
  onUpdateRequest,
}: RecitationDetailsModalProps) {
  const [sheikhNote, setSheikhNote] = useState('');

  useEffect(() => {
    if (!request) return;
    setSheikhNote(request.sheikhNote);
  }, [request]);

  useEffect(() => {
    if (!request) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [request, onClose]);

  if (!request) {
    return null;
  }

  const trimmedNote = sheikhNote.trim();

  const handleAction = (status?: RecitationRequestStatus) => {
    onUpdateRequest(request.id, {
      ...(status ? { status } : {}),
      sheikhNote: trimmedNote,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recitation-details-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/10 text-[#07552F]">
              <Mic className="h-4 w-4" />
            </div>
            <h2
              id="recitation-details-modal-title"
              className="text-base sm:text-lg font-extrabold text-[#07552F]"
            >
              تفاصيل طلب التسميع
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

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Request Basic Details */}
          <div className="divide-y divide-[#F2ECE0] text-sm">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-[#647167] font-medium">اسم الطالب</span>
              <span className="inline-flex items-center gap-2 font-extrabold text-[#16241B]">
                <span>{request.studentName}</span>
                <StudentCodeBadge code={studentCode} />
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-[#647167] font-medium">تاريخ الطلب</span>
              <span className="font-bold text-[#16241B] tabular-nums">
                {formatArabicDate(request.requestDate)} ({request.requestDate})
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-[#647167] font-medium">الحالة</span>
              <span
                className={`font-extrabold ${
                  request.status === 'مقبول'
                    ? 'text-[#07552F]'
                    : request.status === 'مرفوض'
                    ? 'text-[#9B2C2C]'
                    : 'text-[#967023]'
                }`}
              >
                {request.status}
              </span>
            </div>
          </div>

          {/* Student Note (if any) */}
          <div className="pt-2 border-t border-[#EFE8D5]">
            <h3 className="text-xs font-bold text-[#55645A]">ملاحظات الطالب</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#16241B]">
              {request.studentNote
                ? request.studentNote
                : 'لا توجد ملاحظات مرفقة من الطالب.'}
            </p>
          </div>

          {/* Sheikh Note Input */}
          <div className="pt-2 border-t border-[#EFE8D5]">
            <label
              htmlFor="sheikh-recitation-note"
              className="flex items-center gap-1.5 text-sm font-bold text-[#07552F] mb-1.5"
            >
              <MessageSquare className="h-4 w-4 text-[#C69A42]" />
              <span>ملاحظة الشيخ للطالب</span>
            </label>
            <textarea
              id="sheikh-recitation-note"
              rows={3}
              value={sheikhNote}
              onChange={(e) => setSheikhNote(e.target.value)}
              placeholder="اكتب ملاحظة أو توجيهًا يظهر للطالب في صفحة طلباته..."
              className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15 resize-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#EFE8D5]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleAction('مقبول')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-4 w-4 text-[#C69A42]" />
                <span>قبول الطلب</span>
              </button>

              <button
                type="button"
                onClick={() => handleAction('مرفوض')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F1D5D5] bg-[#FDF2F2] px-4 py-2 text-xs sm:text-sm font-bold text-[#9B2C2C] hover:bg-[#FADEDE] transition-colors whitespace-nowrap shrink-0"
              >
                <XCircle className="h-4 w-4" />
                <span>رفض الطلب</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAction()}
                className="rounded-xl border border-[#07552F]/25 bg-[#FCF8EE] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
              >
                حفظ الملاحظة
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

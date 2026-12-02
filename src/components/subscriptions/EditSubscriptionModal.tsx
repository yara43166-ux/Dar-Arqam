import { useState, useEffect, FormEvent } from 'react';
import { X, Pencil } from 'lucide-react';
import { Student } from '../../types/student';
import { getTodayLocalISO } from '../../types/attendance';
import {
  MonthlySubscriptionPeriod,
  MonthlySubscriptionStatus,
  addOneMonthISO,
} from '../../types/subscription';
import { StudentCodeBadge } from '../StudentCodeBadge';

const EDITABLE_STATUSES: MonthlySubscriptionStatus[] = [
  'مدفوع',
  'لم يدفع',
  'منتهي',
];

interface EditSubscriptionModalProps {
  student: Student | null;
  period: MonthlySubscriptionPeriod | null;
  onClose: () => void;
  onSave: (
    student: Student,
    data: {
      startDate: string | null;
      renewalDate: string | null;
      status: MonthlySubscriptionStatus;
    }
  ) => void;
}

export function EditSubscriptionModal({
  student,
  period,
  onClose,
  onSave,
}: EditSubscriptionModalProps) {
  const [startDate, setStartDate] = useState('');
  const [renewalDate, setRenewalDate] = useState('');
  const [status, setStatus] = useState<MonthlySubscriptionStatus>('لم يدفع');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    if (period) {
      setStartDate(period.startDate);
      setRenewalDate(period.renewalDate);
      setStatus(period.status === 'موقوف' ? 'منتهي' : period.status);
    } else {
      setStartDate('');
      setRenewalDate('');
      setStatus(student.monthlyStatus ?? 'لم يدفع');
    }
    setError(null);
  }, [student, period]);

  useEffect(() => {
    if (!student) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [student, onClose]);

  if (!student) {
    return null;
  }

  const handleStatusChange = (nextStatus: MonthlySubscriptionStatus) => {
    setStatus(nextStatus);
    setError(null);
    if (nextStatus === 'لم يدفع') {
      setStartDate('');
      setRenewalDate('');
    } else if (!startDate || !renewalDate) {
      const todayISO = getTodayLocalISO();
      setStartDate(startDate || todayISO);
      setRenewalDate(renewalDate || addOneMonthISO(startDate || todayISO));
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    if (status === 'لم يدفع') {
      onSave(student, {
        startDate: null,
        renewalDate: null,
        status: 'لم يدفع',
      });
      return;
    }

    if (!startDate || !renewalDate) {
      setError('يرجى تحديد تاريخ الدفع وتاريخ التجديد.');
      return;
    }
    if (renewalDate < startDate) {
      setError('تاريخ التجديد يجب أن يكون بعد تاريخ الدفع.');
      return;
    }

    onSave(student, {
      startDate,
      renewalDate,
      status,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-subscription-title"
    >
      <div
        className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
          <div className="flex items-center gap-2.5">
            <Pencil className="h-4 w-4 text-[#07552F] shrink-0" />
            <h2
              id="edit-subscription-title"
              className="text-base sm:text-lg font-extrabold text-[#07552F]"
            >
              تعديل بيانات الاشتراك
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5E6D63] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors"
            aria-label="إغلاق النافذة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" noValidate>
          <div className="pb-3 border-b border-[#F2ECE0] text-sm flex flex-wrap items-center gap-1.5">
            <span className="text-[#647167]">الطالب: </span>
            <span className="font-extrabold text-[#16241B]">{student.name}</span>
            <StudentCodeBadge code={student.studentCode} />
          </div>

          <div>
            <label
              htmlFor="edit-sub-status"
              className="block text-sm font-bold text-[#16241B] mb-1.5"
            >
              حالة الاشتراك
            </label>
            <select
              id="edit-sub-status"
              value={status}
              onChange={(e) =>
                handleStatusChange(e.target.value as MonthlySubscriptionStatus)
              }
              className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm font-medium text-[#16241B] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
            >
              {EDITABLE_STATUSES.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {status !== 'لم يدفع' ? (
            <>
              <div>
                <label
                  htmlFor="edit-sub-start"
                  className="block text-sm font-bold text-[#16241B] mb-1.5"
                >
                  تاريخ الدفع / بداية الاشتراك
                </label>
                <input
                  id="edit-sub-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm font-bold text-[#16241B] tabular-nums focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-sub-renewal"
                  className="block text-sm font-bold text-[#16241B] mb-1.5"
                >
                  تاريخ التجديد / الانتهاء
                </label>
                <input
                  id="edit-sub-renewal"
                  type="date"
                  value={renewalDate}
                  onChange={(e) => {
                    setRenewalDate(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm font-bold text-[#16241B] tabular-nums focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                />
              </div>
            </>
          ) : (
            <p className="rounded-xl border border-[#EFE8D5] bg-[#FCF8EE] px-4 py-3 text-xs font-semibold text-[#647167]">
              بحفظ الحالة «لم يدفع» سيتم مسح تواريخ الدفع الحالية لحين تسجيل
              الدفع يدويًا.
            </p>
          )}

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
              className="rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
            >
              حفظ التعديلات
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

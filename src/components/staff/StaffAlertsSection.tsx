import { AlertTriangle, CheckCircle2, Eye } from 'lucide-react';
import {
  UnpaidSessionsAlert,
  formatArabicDayMonth,
} from '../../types/attendance';
import { Student } from '../../types/student';
import { StudentCodeBadge } from '../StudentCodeBadge';

interface StaffAlertsSectionProps {
  unpaidAlerts: UnpaidSessionsAlert[];
  onOpenStudentDetails: (student: Student) => void;
  onPayUnpaidSession: (alert: UnpaidSessionsAlert) => void;
}

export function StaffAlertsSection({
  unpaidAlerts,
  onOpenStudentDetails,
  onPayUnpaidSession,
}: StaffAlertsSectionProps) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
            الإنذارات
          </h2>
          <p className="mt-1 text-sm text-[#5E6D63]">
            الطلاب الذين لديهم 3 حصص أو أكثر غير مدفوعة (يختفي الإنذار تلقائيًا
            عند انخفاض العدد عن 3)
          </p>
        </div>

        <span className="text-xs sm:text-sm font-extrabold text-[#9B2C2C] tabular-nums self-start sm:self-auto">
          إجمالي الإنذارات الحالية: {unpaidAlerts.length}
        </span>
      </div>

      {/* Alerts List */}
      <section className="rounded-2xl border border-[#E5DEC9] bg-white overflow-hidden">
        {unpaidAlerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF4EE] border border-[#07552F]/20 text-[#07552F]">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <p className="mt-4 text-base font-extrabold text-[#07552F]">
              لا توجد إنذارات حاليًا
            </p>
            <p className="mt-1 text-xs sm:text-sm text-[#5E6D63]">
              جميع طلاب نظام الدفع بالحصة لديهم أقل من 3 حصص غير مدفوعة.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#EFE8D5]">
            {unpaidAlerts.map((alert) => (
              <div
                key={`staff-alert-${alert.student.id}`}
                className="p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between hover:bg-[#FAF2DF]/30 transition-colors"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#F1D5D5] bg-[#FDF2F2] text-[#9B2C2C]">
                    <AlertTriangle className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenStudentDetails(alert.student)}
                        className="text-base font-extrabold text-[#16241B] hover:text-[#07552F] hover:underline underline-offset-4 transition-colors text-right"
                      >
                        {alert.student.name}
                      </button>
                      <StudentCodeBadge code={alert.student.studentCode} />
                      <span className="text-xs font-bold text-[#967023]">
                        · {alert.student.subscriptionType}
                      </span>
                    </div>

                    <p className="text-sm font-extrabold text-[#9B2C2C]">
                      {alert.message}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4B5B50]">
                      <span className="font-bold text-[#34463A] tabular-nums">
                        عدد الحصص غير المدفوعة: {alert.count}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        التواريخ:{' '}
                        {alert.unpaidDates
                          .map((d) => formatArabicDayMonth(d))
                          .join('، ')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 self-end md:self-center">
                  <button
                    type="button"
                    onClick={() => onOpenStudentDetails(alert.student)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3.5 py-2 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>عرض التفاصيل والتواريخ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onPayUnpaidSession(alert)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-4 py-2 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                    <span>تسجيل دفع حصة</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

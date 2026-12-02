import {
  AlertTriangle,
  Mic,
  ChevronLeft,
  CheckCircle2,
  Eye,
} from 'lucide-react';
import { UnpaidSessionsAlert } from '../types/attendance';
import { Student } from '../types/student';
import { StudentCodeBadge } from './StudentCodeBadge';

interface AlertsPanelProps {
  unpaidAlerts: UnpaidSessionsAlert[];
  newRecitationsCount: number;
  onPayUnpaidSession: (alert: UnpaidSessionsAlert) => void;
  onOpenStudentDetails: (student: Student) => void;
  onOpenRecitations: () => void;
}

export function AlertsPanel({
  unpaidAlerts,
  newRecitationsCount,
  onPayUnpaidSession,
  onOpenStudentDetails,
  onOpenRecitations,
}: AlertsPanelProps) {
  const showRecitationAlert = newRecitationsCount > 0;
  const totalCount = unpaidAlerts.length + (showRecitationAlert ? 1 : 0);

  return (
    <section
      className="rounded-2xl bg-white border border-[#E5DEC9] p-5 sm:p-6 flex flex-col"
      aria-label="التنبيهات المهمة"
    >
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFE8D5]">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#07552F]">
            التنبيهات المهمة
          </h2>
          <p className="mt-0.5 text-xs text-[#647167]">
            متابعات عاجلة تحتاج إلى نظر المشرف
          </p>
        </div>
        <span className="text-xs font-bold text-[#967023] tabular-nums whitespace-nowrap">
          {totalCount} {totalCount === 1 ? 'تنبيه' : 'تنبيهات'}
        </span>
      </div>

      <div className="flex-1 divide-y divide-[#EFE8D5]">
        {totalCount === 0 && (
          <div className="flex items-center gap-3 py-8 text-sm font-semibold text-[#07552F]">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#07552F]" />
            <span>لا توجد تنبيهات عاجلة حاليًا؛ جميع المتابعات منتظمة.</span>
          </div>
        )}

        {unpaidAlerts.map((alert) => (
          <div
            key={`unpaid-${alert.student.id}`}
            className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-[#FDF2F2] border-[#F1D5D5] text-[#9B2C2C]">
                <AlertTriangle className="h-[18px] w-[18px]" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#647167]">
                  <span className="font-bold text-[#9B2C2C]">حصص غير مدفوعة</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenStudentDetails(alert.student)}
                    className="font-bold text-[#16241B] hover:text-[#07552F] hover:underline underline-offset-4 transition-colors"
                  >
                    {alert.student.name}
                  </button>
                  <StudentCodeBadge code={alert.student.studentCode} />
                </div>
                <h3 className="mt-1 text-sm font-extrabold text-[#9B2C2C]">
                  {alert.message}
                </h3>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => onOpenStudentDetails(alert.student)}
                aria-label={`عرض تفاصيل الطالب ${alert.student.name}`}
                title="عرض تفاصيل الطالب"
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-2.5 py-1.5 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>التفاصيل</span>
              </button>

              <button
                type="button"
                onClick={() => onPayUnpaidSession(alert)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#07552F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                <span>دفع حصة</span>
              </button>
            </div>
          </div>
        ))}

        {showRecitationAlert && (
          <button
            type="button"
            onClick={onOpenRecitations}
            className="group flex w-full items-start gap-3.5 py-4 text-right transition-colors hover:bg-[#FCF8EE] -mx-2 px-2 rounded-xl focus-visible:outline-2 focus-visible:outline-[#07552F]"
          >
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-[#07552F]/8 border-[#07552F]/15 text-[#07552F]">
              <Mic className="h-[18px] w-[18px]" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-[#647167]">
                <span className="font-semibold text-[#967023]">
                  طلبات التسميع
                </span>
                <span aria-hidden="true">·</span>
                <span>متابعة يومية</span>
              </div>
              <h3 className="mt-1 text-sm font-bold text-[#16241B] group-hover:text-[#07552F] transition-colors">
                طلبات تسميع جديدة بانتظار المراجعة
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#5E6D63]">
                يوجد {newRecitationsCount}{' '}
                {newRecitationsCount === 1
                  ? 'طلب تسميع جديد'
                  : 'طلبات تسميع جديدة'}{' '}
                بانتظار مراجعة الشيخ
              </p>
            </div>

            <ChevronLeft className="mt-2 h-4 w-4 shrink-0 text-[#8A978E] group-hover:text-[#07552F] transition-transform group-hover:-translate-x-0.5" />
          </button>
        )}
      </div>
    </section>
  );
}

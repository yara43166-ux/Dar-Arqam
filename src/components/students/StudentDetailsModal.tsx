import { useEffect, useMemo, useState } from 'react';
import {
  X,
  User,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  Calendar,
} from 'lucide-react';
import { Student } from '../../types/student';
import {
  DailyRecordsByDateMap,
  MonthlySubscriptionsByMonthMap,
  formatArabicDate,
  formatArabicDayMonth,
  getStudentSessionHistory,
  getTodayLocalISO,
} from '../../types/attendance';
import {
  MonthlySubscriptionPeriod,
  computeDaysRemaining,
} from '../../types/subscription';
import { StudentCodeBadge } from '../StudentCodeBadge';
import { useDarSettings } from '../../context/SettingsContext';

interface StudentDetailsModalProps {
  student: Student | null;
  period: MonthlySubscriptionPeriod | null;
  dailyRecordsByDate: DailyRecordsByDateMap;
  monthlySubscriptionsByMonth: MonthlySubscriptionsByMonthMap;
  onClose: () => void;
  onMarkSessionPaid: (student: Student, date: string) => void;
  onRenewMonthly?: (student: Student, date: string, customAmount?: number) => void;
}

export function StudentDetailsModal({
  student,
  period,
  dailyRecordsByDate,
  monthlySubscriptionsByMonth,
  onClose,
  onMarkSessionPaid,
  onRenewMonthly,
}: StudentDetailsModalProps) {
  const { settings } = useDarSettings();
  const [codeCopied, setCodeCopied] = useState(false);
  const [monthlyPayDate, setMonthlyPayDate] = useState<string>(() =>
    getTodayLocalISO()
  );
  const [specialCaseAmountInput, setSpecialCaseAmountInput] =
    useState<string>('');

  useEffect(() => {
    if (!student) return;
    setMonthlyPayDate(getTodayLocalISO());
    setSpecialCaseAmountInput(
      settings.specialCaseFee > 0 ? String(settings.specialCaseFee) : ''
    );
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [student, onClose, settings.specialCaseFee]);

  const history = useMemo(() => {
    if (!student) {
      return { sessions: [], unpaidAttendedSessions: [] };
    }
    return getStudentSessionHistory(
      student,
      dailyRecordsByDate,
      monthlySubscriptionsByMonth
    );
  }, [student, dailyRecordsByDate, monthlySubscriptionsByMonth]);

  if (!student) {
    return null;
  }

  const isMonthly = student.subscriptionType === 'شهري';
  const isSpecialCase = student.subscriptionType === 'حالة خاصة';
  const isPeriodTracked = isMonthly || isSpecialCase;
  const isPerSession = student.subscriptionType === 'بالحصة';
  const currentMonthlyStatus =
    period?.status ?? student.monthlyStatus ?? 'لم يدفع';
  const unpaidCount = history.unpaidAttendedSessions.length;
  const hasThreeOrMoreUnpaid = isPerSession && unpaidCount >= 3;
  const daysRemaining =
    isPeriodTracked && period ? computeDaysRemaining(period.renewalDate) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-details-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 flex w-full max-w-2xl max-h-[90vh] flex-col rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/10 text-[#07552F]">
              <User className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="student-details-modal-title"
                className="text-base sm:text-lg font-extrabold text-[#07552F] truncate"
              >
                تفاصيل الطالب
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5E6D63] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors focus-visible:outline-2 focus-visible:outline-[#07552F]"
            aria-label="إغلاق النافذة"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* 1. Basic Student Info */}
          <section aria-label="بيانات الطالب الأساسية">
            <h3 className="text-sm font-extrabold text-[#07552F] pb-2 border-b border-[#EFE8D5]">
              بيانات الطالب الأساسية
            </h3>
            <div className="divide-y divide-[#F2ECE0] text-sm">
              <div className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-[#647167] font-medium">الاسم</span>
                <span className="inline-flex items-center gap-2 font-extrabold text-[#16241B]">
                  <span>{student.name}</span>
                  <StudentCodeBadge code={student.studentCode} />
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-[#647167] font-medium">كود الطالب</span>
                {student.studentCode ? (
                  <div className="inline-flex items-center gap-2">
                    <span
                      dir="ltr"
                      className="font-mono text-xs sm:text-sm font-extrabold text-[#07552F]"
                    >
                      {student.studentCode}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(
                            student.studentCode!
                          );
                          setCodeCopied(true);
                          window.setTimeout(() => setCodeCopied(false), 1800);
                        } catch {
                          setCodeCopied(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5DEC9] bg-[#FCF8EE] px-2 py-0.5 text-[11px] font-bold text-[#07552F] hover:bg-[#FAF2DF]"
                    >
                      {codeCopied ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>نسخ</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-[#8A978E]">
                    غير مُصدر بعد
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-[#647167] font-medium">حالة القيد</span>
                <span
                  className={`font-bold ${
                    student.enrollmentStatus === 'pending'
                      ? 'text-[#967023]'
                      : 'text-[#07552F]'
                  }`}
                >
                  {student.enrollmentStatus === 'pending'
                    ? 'بانتظار اعتماد الإدارة'
                    : 'طالب معتمد بالدار'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 py-2.5">
                <span className="text-[#647167] font-medium">نوع الاشتراك</span>
                <span
                  className={`font-bold ${
                    isMonthly
                      ? 'text-[#07552F]'
                      : isSpecialCase
                      ? 'text-[#34463A]'
                      : 'text-[#967023]'
                  }`}
                >
                  {student.subscriptionType}
                </span>
              </div>

              {isPerSession && (
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <span className="text-[#647167] font-medium">
                    عدد الحصص غير المدفوعة حاليًا
                  </span>
                  <span
                    className={`font-extrabold tabular-nums ${
                      unpaidCount >= 3
                        ? 'text-[#9B2C2C]'
                        : unpaidCount > 0
                        ? 'text-[#967023]'
                        : 'text-[#07552F]'
                    }`}
                  >
                    {unpaidCount}
                  </span>
                </div>
              )}

              {isPeriodTracked && (
                <>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <span className="text-[#647167] font-medium">
                      {isSpecialCase
                        ? 'حالة اشتراك الحالة الخاصة'
                        : 'حالة الاشتراك الشهري'}
                    </span>
                    <span
                      className={`font-bold ${
                        currentMonthlyStatus === 'مدفوع'
                          ? 'text-[#07552F]'
                          : currentMonthlyStatus === 'منتهي' ||
                            currentMonthlyStatus === 'لم يدفع'
                          ? 'text-[#9B2C2C]'
                          : 'text-[#647167]'
                      }`}
                    >
                      {currentMonthlyStatus}
                    </span>
                  </div>

                  {period ? (
                    <>
                      <div className="flex items-center justify-between gap-4 py-2.5">
                        <span className="text-[#647167] font-medium">
                          تاريخ الدفع / البداية
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-[#16241B] tabular-nums">
                          {period.startDate}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-4 py-2.5">
                        <span className="text-[#647167] font-medium">
                          تاريخ الانتهاء / التجديد
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-[#16241B] tabular-nums">
                          {period.renewalDate}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-4 py-2.5">
                        <span className="text-[#647167] font-medium">
                          المدة المتبقية
                        </span>
                        <span className="text-xs font-bold text-[#55645A] tabular-nums">
                          {daysRemaining !== null && daysRemaining > 0
                            ? `متبقي ${daysRemaining} يوم (${formatArabicDate(
                                period.renewalDate
                              )})`
                            : daysRemaining === 0
                            ? 'ينتهي اليوم'
                            : `منتهي منذ ${Math.abs(daysRemaining ?? 0)} يوم`}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <span className="text-[#647167] font-medium">
                        تاريخ الدفع
                      </span>
                      <span className="text-xs font-semibold text-[#9B2C2C]">
                        لم يتم تسجيل الدفع بعد
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>

          {/* 2. Threshold Alert (ONLY when 3 or more unpaid attended sessions) */}
          {hasThreeOrMoreUnpaid && (
            <div
              role="alert"
              className="flex items-center gap-3 rounded-xl border border-[#F1D5D5] bg-[#FDF2F2] px-4 py-3.5"
            >
              <AlertTriangle className="h-5 w-5 shrink-0 text-[#9B2C2C]" />
              <p className="text-sm font-extrabold text-[#9B2C2C]">
                {`إنذار: الطالب عليه ${unpaidCount} حصص غير مدفوعة.`}
              </p>
            </div>
          )}

          {/* 3. Dedicated Unpaid Attended Sessions List */}
          {isPerSession && (
            <section aria-label="الحصص التي حضرها الطالب ولم يدفعها">
              <div className="flex items-center justify-between gap-3 pb-2 border-b border-[#EFE8D5]">
                <h3 className="text-sm font-extrabold text-[#07552F]">
                  الحصص التي حضرها الطالب ولم يدفعها
                </h3>
                <span className="text-xs font-bold text-[#967023] tabular-nums whitespace-nowrap">
                  {unpaidCount} غير مدفوعة
                </span>
              </div>

              {unpaidCount === 0 ? (
                <div className="flex items-center gap-2.5 pt-3 text-sm font-semibold text-[#07552F]">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#07552F]" />
                  <span>لا توجد حصص غير مدفوعة لهذا الطالب حاليًا.</span>
                </div>
              ) : (
                <ul className="divide-y divide-[#F2ECE0]">
                  {history.unpaidAttendedSessions.map((item) => (
                    <li
                      key={`unpaid-${item.date}`}
                      className="flex flex-col gap-2.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Calendar
                          className="h-4 w-4 shrink-0 text-[#967023]"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#16241B]">
                            حضر يوم {formatArabicDayMonth(item.date)} ولم يدفع.
                          </p>
                          <p className="text-xs text-[#647167] tabular-nums">
                            {item.date}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onMarkSessionPaid(student, item.date)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#07552F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 self-end sm:self-auto focus-visible:outline-2 focus-visible:outline-[#07552F]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                        <span>تم الدفع</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* 4. Full Attendance & Sessions Log */}
          <section aria-label="سجل الحضور والحصص">
            <div className="flex items-center justify-between gap-3 pb-2 border-b border-[#EFE8D5]">
              <h3 className="text-sm font-extrabold text-[#07552F]">
                سجل الحضور والحصص
              </h3>
              <span className="text-xs font-bold text-[#55645A] tabular-nums whitespace-nowrap">
                {history.sessions.length} حصص مسجلة
              </span>
            </div>

            {history.sessions.length === 0 ? (
              <p className="pt-3 text-sm text-[#5E6D63]">
                لا توجد سجلات حضور أو غياب مسجلة لهذا الطالب حتى الآن.
              </p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full border-collapse text-right text-sm">
                  <thead>
                    <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/70 text-xs font-bold text-[#55645A]">
                      <th scope="col" className="py-2.5 px-3 whitespace-nowrap">
                        تاريخ الحصة
                      </th>
                      <th scope="col" className="py-2.5 px-3 whitespace-nowrap">
                        حالة الحضور
                      </th>
                      <th scope="col" className="py-2.5 px-3 whitespace-nowrap">
                        حالة الدفع
                      </th>
                      {isPerSession && (
                        <th
                          scope="col"
                          className="py-2.5 px-3 whitespace-nowrap text-left"
                        >
                          الإجراء
                        </th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#F2ECE0]">
                    {history.sessions.map((session) => {
                      const isPresent = session.attendanceStatus === 'حاضر';
                      const canMarkPaid =
                        isPerSession && isPresent && !session.isPaid;

                      return (
                        <tr
                          key={`log-${session.date}`}
                          className="hover:bg-[#FAF2DF]/35 transition-colors"
                        >
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="font-bold text-[#16241B]">
                              {formatArabicDayMonth(session.date)}
                            </span>
                            <span className="mx-1.5 text-[#8A978E]" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-xs text-[#647167] tabular-nums">
                              {session.date}
                            </span>
                          </td>

                          <td className="py-2.5 px-3 whitespace-nowrap font-bold">
                            <span
                              className={
                                isPresent ? 'text-[#07552F]' : 'text-[#967023]'
                              }
                            >
                              {session.attendanceStatus}
                            </span>
                          </td>

                          <td className="py-2.5 px-3 whitespace-nowrap font-bold">
                            {session.isPaid ? (
                              <span className="text-[#07552F]">مدفوعة</span>
                            ) : (
                              <span
                                className={
                                  isPresent && isPerSession
                                    ? 'text-[#9B2C2C]'
                                    : 'text-[#647167]'
                                }
                              >
                                غير مدفوعة
                              </span>
                            )}
                          </td>

                          {isPerSession && (
                            <td className="py-2.5 px-3 whitespace-nowrap text-left">
                              {canMarkPaid ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onMarkSessionPaid(student, session.date)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#07552F] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                                >
                                  <CheckCircle2 className="h-3 w-3 text-[#C69A42]" />
                                  <span>تم الدفع</span>
                                </button>
                              ) : (
                                <span className="text-xs text-[#8A978E]">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-3 px-6 py-4 border-t border-[#EFE8D5] bg-[#FCF8EE] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E5DEC9] bg-white px-4 py-2 text-sm font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
          >
            إغلاق
          </button>

          {isPeriodTracked && onRenewMonthly && (
            <div className="flex flex-wrap items-center gap-2">
              {isSpecialCase && (
                <>
                  <label
                    htmlFor="details-special-case-amount"
                    className="text-xs font-bold text-[#55645A] whitespace-nowrap"
                  >
                    القيمة (ج.م):
                  </label>
                  <input
                    id="details-special-case-amount"
                    type="number"
                    min={0}
                    max={100000}
                    step="any"
                    dir="ltr"
                    value={specialCaseAmountInput}
                    onChange={(e) => setSpecialCaseAmountInput(e.target.value)}
                    placeholder={
                      settings.specialCaseFee > 0
                        ? String(settings.specialCaseFee)
                        : '75'
                    }
                    className="w-24 rounded-xl border border-[#DDD3BA] bg-white px-2.5 py-1.5 text-xs font-bold text-[#16241B] text-right tabular-nums focus:border-[#07552F] focus:outline-none"
                  />
                </>
              )}
              <label
                htmlFor="details-monthly-pay-date"
                className="text-xs font-bold text-[#55645A] whitespace-nowrap"
              >
                تاريخ الدفع:
              </label>
              <input
                id="details-monthly-pay-date"
                type="date"
                value={monthlyPayDate}
                onChange={(e) => {
                  if (e.target.value) setMonthlyPayDate(e.target.value);
                }}
                className="rounded-xl border border-[#DDD3BA] bg-white px-3 py-1.5 text-xs font-bold text-[#16241B] tabular-nums focus:border-[#07552F] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmedAmount = specialCaseAmountInput.trim();
                  const parsedAmount =
                    isSpecialCase && trimmedAmount !== ''
                      ? Number(trimmedAmount)
                      : undefined;
                  const validAmount =
                    parsedAmount !== undefined &&
                    Number.isFinite(parsedAmount) &&
                    parsedAmount >= 0 &&
                    parsedAmount <= 100000
                      ? parsedAmount
                      : undefined;
                  onRenewMonthly(
                    student,
                    monthlyPayDate || getTodayLocalISO(),
                    validAmount
                  );
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-4 py-2 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
              >
                {currentMonthlyStatus === 'لم يدفع' ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#C69A42]" />
                    <span>تسجيل الدفع</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 text-[#C69A42]" />
                    <span>تجديد الاشتراك</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect, useMemo, FormEvent } from 'react';
import { X, CreditCard, RefreshCw, CheckCircle2, Calendar } from 'lucide-react';
import { Student } from '../../types/student';
import {
  DailyRecordsByDateMap,
  MonthlySubscriptionsByMonthMap,
  getStudentSessionHistory,
  getTodayLocalISO,
  formatArabicDate,
} from '../../types/attendance';
import {
  MonthlyPeriodsMap,
  addOneMonthISO,
} from '../../types/subscription';
import { StudentCodeBadge } from '../StudentCodeBadge';
import { useDarSettings } from '../../context/SettingsContext';

interface RecordPaymentModalProps {
  isOpen: boolean;
  students: Student[];
  monthlyPeriods: MonthlyPeriodsMap;
  dailyRecordsByDate: DailyRecordsByDateMap;
  monthlySubscriptionsByMonth: MonthlySubscriptionsByMonthMap;
  preselectedStudentId?: string | null;
  onClose: () => void;
  onRenewMonthly: (student: Student, date: string, customAmount?: number) => void;
  onRecordSessionPayment: (student: Student, date: string) => void;
}

export function RecordPaymentModal({
  isOpen,
  students,
  monthlyPeriods,
  dailyRecordsByDate,
  monthlySubscriptionsByMonth,
  preselectedStudentId,
  onClose,
  onRenewMonthly,
  onRecordSessionPayment,
}: RecordPaymentModalProps) {
  const { settings } = useDarSettings();
  const payableStudents = students;

  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [monthlyPaymentDate, setMonthlyPaymentDate] = useState<string>(() =>
    getTodayLocalISO()
  );
  const [specialCaseAmountInput, setSpecialCaseAmountInput] =
    useState<string>('');
  const [sessionDate, setSessionDate] = useState<string>(() =>
    getTodayLocalISO()
  );
  const [error, setError] = useState<string | null>(null);

  // Pick preselected student or prioritize unpaid/expired monthly or special-case or unpaid per-session
  useEffect(() => {
    if (!isOpen) return;

    if (
      preselectedStudentId &&
      payableStudents.some((s) => s.id === preselectedStudentId)
    ) {
      setSelectedStudentId(preselectedStudentId);
      setMonthlyPaymentDate(getTodayLocalISO());
      setError(null);
      return;
    }

    const priorityStudent =
      payableStudents.find((s) => {
        if (s.subscriptionType === 'شهري' || s.subscriptionType === 'حالة خاصة') {
          const p = monthlyPeriods[s.id];
          const status = p?.status ?? s.monthlyStatus ?? 'لم يدفع';
          return status === 'لم يدفع' || status === 'منتهي' || status === 'موقوف';
        }
        const history = getStudentSessionHistory(
          s,
          dailyRecordsByDate,
          monthlySubscriptionsByMonth
        );
        return history.unpaidAttendedSessions.length > 0;
      }) ?? payableStudents[0];

    setSelectedStudentId(priorityStudent?.id ?? '');
    setMonthlyPaymentDate(getTodayLocalISO());
    setError(null);
  }, [
    isOpen,
    preselectedStudentId,
    payableStudents,
    monthlyPeriods,
    dailyRecordsByDate,
    monthlySubscriptionsByMonth,
  ]);

  const selectedStudent = useMemo(
    () => payableStudents.find((s) => s.id === selectedStudentId) ?? null,
    [payableStudents, selectedStudentId]
  );

  const selectedSessionHistory = useMemo(() => {
    if (!selectedStudent || selectedStudent.subscriptionType !== 'بالحصة') {
      return null;
    }
    return getStudentSessionHistory(
      selectedStudent,
      dailyRecordsByDate,
      monthlySubscriptionsByMonth
    );
  }, [selectedStudent, dailyRecordsByDate, monthlySubscriptionsByMonth]);

  // Default session payment date or special-case fee when student changes
  useEffect(() => {
    if (!isOpen || !selectedStudent) return;
    if (selectedStudent.subscriptionType === 'بالحصة') {
      const oldestUnpaid =
        selectedSessionHistory?.unpaidAttendedSessions[0]?.date;
      setSessionDate(oldestUnpaid ?? getTodayLocalISO());
    } else if (selectedStudent.subscriptionType === 'حالة خاصة') {
      setSpecialCaseAmountInput(
        settings.specialCaseFee > 0 ? String(settings.specialCaseFee) : ''
      );
    }
    setError(null);
  }, [isOpen, selectedStudent, selectedSessionHistory, settings.specialCaseFee]);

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

  const isPeriodTracked =
    selectedStudent?.subscriptionType === 'شهري' ||
    selectedStudent?.subscriptionType === 'حالة خاصة';

  const selectedMonthlyPeriod =
    selectedStudent && isPeriodTracked
      ? monthlyPeriods[selectedStudent.id] ?? null
      : null;

  const currentMonthlyStatus =
    selectedStudent && isPeriodTracked
      ? selectedMonthlyPeriod?.status ?? selectedStudent.monthlyStatus ?? 'لم يدفع'
      : null;

  const computedMonthlyRenewalDate = monthlyPaymentDate
    ? addOneMonthISO(monthlyPaymentDate)
    : '';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedStudent) {
      setError('يرجى اختيار الطالب أولًا.');
      return;
    }

    if (
      selectedStudent.subscriptionType === 'شهري' ||
      selectedStudent.subscriptionType === 'حالة خاصة'
    ) {
      if (!monthlyPaymentDate) {
        setError('يرجى تحديد تاريخ الدفع.');
        return;
      }

      if (selectedStudent.subscriptionType === 'حالة خاصة') {
        const trimmed = specialCaseAmountInput.trim();
        if (trimmed !== '') {
          const parsedAmount = Number(trimmed);
          if (
            !Number.isFinite(parsedAmount) ||
            parsedAmount < 0 ||
            parsedAmount > 100000
          ) {
            setError('يرجى إدخال قيمة صحيحة للدفع (0 – 100,000).');
            return;
          }
          onRenewMonthly(selectedStudent, monthlyPaymentDate, parsedAmount);
          onClose();
          return;
        }
      }

      onRenewMonthly(selectedStudent, monthlyPaymentDate);
      onClose();
      return;
    }

    if (!sessionDate) {
      setError('يرجى تحديد تاريخ الحصة.');
      return;
    }

    onRecordSessionPayment(selectedStudent, sessionDate);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-payment-modal-title"
    >
      <div
        className="fixed inset-0 bg-[#0A2215]/45 transition-opacity"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-[#E5DEC9] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EFE8D5] bg-[#FCF8EE]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#07552F]/10 text-[#07552F]">
              <CreditCard className="h-4 w-4" />
            </div>
            <h2
              id="record-payment-modal-title"
              className="text-base sm:text-lg font-extrabold text-[#07552F]"
            >
              تسجيل دفعة اشتراك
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

        <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
          {payableStudents.length === 0 ? (
            <p className="text-sm font-bold text-[#647167] text-center py-4">
              لا يوجد طلاب باشتراك شهري أو بالحصة لتسجيل دفعة لهم حاليًا.
            </p>
          ) : (
            <>
              <div>
                <label
                  htmlFor="payment-student-select"
                  className="block text-sm font-bold text-[#16241B] mb-2"
                >
                  اختر الطالب <span className="text-[#9B2C2C]">*</span>
                </label>
                <select
                  id="payment-student-select"
                  value={selectedStudentId}
                  onChange={(e) => {
                    setSelectedStudentId(e.target.value);
                    setError(null);
                  }}
                  className="w-full rounded-xl border border-[#DDD3BA] bg-white px-4 py-2.5 text-sm font-bold text-[#16241B] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
                >
                  {payableStudents.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                      {student.studentCode ? ` (${student.studentCode})` : ''} — ({student.subscriptionType})
                    </option>
                  ))}
                </select>
              </div>

              {selectedStudent && (
                <div className="rounded-xl border border-[#EFE8D5] bg-[#FCF8EE] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFE8D5] text-xs sm:text-sm">
                    <span className="font-semibold text-[#55645A]">
                      الطالب:
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-[#16241B]">
                      <span>{selectedStudent.name}</span>
                      <StudentCodeBadge code={selectedStudent.studentCode} />
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-semibold text-[#55645A]">
                      نوع الاشتراك:
                    </span>
                    <span
                      className={`font-extrabold ${
                        selectedStudent.subscriptionType === 'شهري'
                          ? 'text-[#07552F]'
                          : selectedStudent.subscriptionType === 'حالة خاصة'
                          ? 'text-[#34463A]'
                          : 'text-[#967023]'
                      }`}
                    >
                      {selectedStudent.subscriptionType}
                    </span>
                  </div>

                  {selectedStudent.subscriptionType === 'شهري' ||
                  selectedStudent.subscriptionType === 'حالة خاصة' ? (
                    <div className="space-y-3 pt-2 border-t border-[#EFE8D5] text-xs sm:text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-[#55645A]">الحالة الحالية:</span>
                        <span
                          className={`font-extrabold ${
                            currentMonthlyStatus === 'منتهي' ||
                            currentMonthlyStatus === 'لم يدفع'
                              ? 'text-[#9B2C2C]'
                              : currentMonthlyStatus === 'موقوف'
                              ? 'text-[#647167]'
                              : 'text-[#07552F]'
                          }`}
                        >
                          {currentMonthlyStatus}
                        </span>
                      </div>

                      {selectedMonthlyPeriod && (
                        <>
                          <div className="flex items-center justify-between tabular-nums">
                            <span className="text-[#55645A]">
                              تاريخ آخر دفع:
                            </span>
                            <span className="font-bold text-[#16241B]">
                              {selectedMonthlyPeriod.startDate}
                            </span>
                          </div>
                          <div className="flex items-center justify-between tabular-nums">
                            <span className="text-[#55645A]">
                              تاريخ التجديد الحالي:
                            </span>
                            <span className="font-bold text-[#16241B]">
                              {selectedMonthlyPeriod.renewalDate}
                            </span>
                          </div>
                        </>
                      )}

                      {selectedStudent.subscriptionType === 'حالة خاصة' && (
                        <div>
                          <label
                            htmlFor="payment-special-case-amount"
                            className="block text-xs font-bold text-[#34463A] mb-1.5"
                          >
                            قيمة الاشتراك (ج.م)
                          </label>
                          <input
                            id="payment-special-case-amount"
                            type="number"
                            min={0}
                            max={100000}
                            step="any"
                            dir="ltr"
                            value={specialCaseAmountInput}
                            onChange={(e) => {
                              setSpecialCaseAmountInput(e.target.value);
                              if (error) setError(null);
                            }}
                            placeholder={
                              settings.specialCaseFee > 0
                                ? String(settings.specialCaseFee)
                                : 'أدخل القيمة، مثال: 75'
                            }
                            className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2 text-sm font-bold text-[#16241B] text-right tabular-nums focus:border-[#07552F] focus:outline-none"
                          />
                          <p className="mt-1 text-[11px] text-[#647167]">
                            تُرحّل هذه القيمة تلقائيًا إلى الخزنة ضمن بند «حالة
                            خاصة».
                          </p>
                        </div>
                      )}

                      <div className="pt-1">
                        <label
                          htmlFor="payment-monthly-date"
                          className="flex items-center gap-1.5 text-xs font-bold text-[#34463A] mb-1.5"
                        >
                          <Calendar className="h-3.5 w-3.5 text-[#07552F]" />
                          <span>تاريخ الدفع</span>
                        </label>
                        <input
                          id="payment-monthly-date"
                          type="date"
                          value={monthlyPaymentDate}
                          onChange={(e) => {
                            setMonthlyPaymentDate(e.target.value);
                            if (error) setError(null);
                          }}
                          className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2 text-sm font-bold text-[#16241B] tabular-nums focus:border-[#07552F] focus:outline-none"
                        />
                        {monthlyPaymentDate && (
                          <p className="mt-1.5 text-[11px] text-[#647167] tabular-nums">
                            {formatArabicDate(monthlyPaymentDate)} · ينتهي الشهر
                            في {computedMonthlyRenewalDate}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 pt-2 border-t border-[#EFE8D5]">
                      {selectedSessionHistory &&
                        selectedSessionHistory.unpaidAttendedSessions.length >
                          0 && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-extrabold text-[#9B2C2C]">
                              حصص غير مدفوعة (
                              {
                                selectedSessionHistory.unpaidAttendedSessions
                                  .length
                              }
                              ):
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {selectedSessionHistory.unpaidAttendedSessions.map(
                                (item) => {
                                  const active = sessionDate === item.date;
                                  return (
                                    <button
                                      key={item.date}
                                      type="button"
                                      onClick={() => setSessionDate(item.date)}
                                      className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums border transition-colors ${
                                        active
                                          ? 'bg-[#07552F] text-white border-[#07552F]'
                                          : 'bg-white text-[#9B2C2C] border-[#F1D5D5] hover:bg-[#FDF2F2]'
                                      }`}
                                    >
                                      {item.date}
                                    </button>
                                  );
                                }
                              )}
                            </div>
                          </div>
                        )}

                      <div>
                        <label
                          htmlFor="payment-session-date"
                          className="flex items-center gap-1.5 text-xs font-bold text-[#34463A] mb-1.5"
                        >
                          <Calendar className="h-3.5 w-3.5 text-[#07552F]" />
                          <span>تاريخ الحصة المدفوعة</span>
                        </label>
                        <input
                          id="payment-session-date"
                          type="date"
                          value={sessionDate}
                          onChange={(e) => {
                            setSessionDate(e.target.value);
                            if (error) setError(null);
                          }}
                          className="w-full rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2 text-sm font-bold text-[#16241B] tabular-nums focus:border-[#07552F] focus:outline-none"
                        />
                        {sessionDate && (
                          <p className="mt-1 text-[11px] text-[#647167]">
                            {formatArabicDate(sessionDate)}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {error && (
                <p className="text-xs font-semibold text-[#9B2C2C]" role="alert">
                  {error}
                </p>
              )}
            </>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#EFE8D5]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-4 py-2.5 text-sm font-bold text-[#34463A] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
            >
              إلغاء
            </button>

            {payableStudents.length > 0 && selectedStudent && (
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
              >
                {selectedStudent.subscriptionType === 'شهري' ||
                selectedStudent.subscriptionType === 'حالة خاصة' ? (
                  <>
                    <RefreshCw className="h-4 w-4 text-[#C69A42]" />
                    <span>
                      {currentMonthlyStatus === 'لم يدفع'
                        ? 'تسجيل الدفع'
                        : 'تسجيل دفع وتجديد الاشتراك'}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#C69A42]" />
                    <span>تسجيل دفع الحصة</span>
                  </>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  RotateCcw,
  Search,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { Student, SubscriptionType } from '../../types/student';
import {
  AttendanceStatus,
  DailyRecordsByDateMap,
  DisplayAttendanceStatus,
  MonthlySubscriptionsByMonthMap,
  PaymentStatus,
  formatArabicDate,
  formatArabicMonth,
  getMonthKeyFromDate,
  getTodayLocalISO,
} from '../../types/attendance';
import { StudentCodeBadge } from '../StudentCodeBadge';

type FilterOption = 'الكل' | SubscriptionType;

const FILTER_OPTIONS: FilterOption[] = [
  'الكل',
  'شهري',
  'بالحصة',
  'حالة خاصة',
];

interface StaffAttendanceSectionProps {
  students: Student[];
  dailyRecordsByDate: DailyRecordsByDateMap;
  monthlySubscriptionsByMonth: MonthlySubscriptionsByMonthMap;
  onOpenStudentDetails: (student: Student) => void;
  onEnsureDateInitialized: (date: string) => void;
  onSetMonthlyAttendance: (
    student: Student,
    date: string,
    status: AttendanceStatus | null
  ) => void;
  onRecordMonthlyPayment: (student: Student, date: string) => void;
  onRecordSessionPayment: (student: Student, date: string) => void;
  onRecordUnpaidAttendance: (student: Student, date: string) => void;
  onUndoSessionPayment: (student: Student, date: string) => void;
  onSetSessionAbsent: (
    student: Student,
    date: string,
    absent: boolean
  ) => void;
  onMarkUnrecordedAbsent?: (date: string) => void;
}

export function StaffAttendanceSection({
  students,
  dailyRecordsByDate,
  monthlySubscriptionsByMonth,
  onOpenStudentDetails,
  onEnsureDateInitialized,
  onSetMonthlyAttendance,
  onRecordMonthlyPayment,
  onRecordSessionPayment,
  onRecordUnpaidAttendance,
  onUndoSessionPayment,
  onSetSessionAbsent,
  onMarkUnrecordedAbsent,
}: StaffAttendanceSectionProps) {
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayLocalISO()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [subscriptionFilter, setSubscriptionFilter] =
    useState<FilterOption>('الكل');

  useEffect(() => {
    if (students.length > 0 && selectedDate) {
      onEnsureDateInitialized(selectedDate);
    }
  }, [selectedDate, students.length, onEnsureDateInitialized]);

  const monthKey = getMonthKeyFromDate(selectedDate);
  const todayISO = getTodayLocalISO();
  const isTodaySelected = selectedDate === todayISO;

  const studentRows = useMemo(() => {
    const dateRecords = dailyRecordsByDate[selectedDate] ?? {};
    const monthSubscriptions = monthlySubscriptionsByMonth[monthKey] ?? {};

    return students.map((student) => {
      const record = dateRecords[student.id];
      const attendanceStatus: DisplayAttendanceStatus =
        record?.attendanceStatus ?? 'لم يسجل';

      let paymentStatus: PaymentStatus = 'لم يدفع';
      let paidAtDate: string | undefined;

      if (
        student.subscriptionType === 'شهري' ||
        student.subscriptionType === 'حالة خاصة'
      ) {
        const monthlyRec = monthSubscriptions[student.id];
        if (monthlyRec?.paymentStatus === 'مدفوع') {
          paymentStatus = 'مدفوع';
          paidAtDate = monthlyRec.paidAtDate;
        }
      } else if (
        student.subscriptionType === 'بالحصة' &&
        record?.paymentStatus === 'مدفوع'
      ) {
        paymentStatus = 'مدفوع';
        paidAtDate = selectedDate;
      }

      return {
        student,
        attendanceStatus,
        paymentStatus,
        paidAtDate,
      };
    });
  }, [students, dailyRecordsByDate, monthlySubscriptionsByMonth, selectedDate, monthKey]);

  const summary = useMemo(() => {
    let presentCount = 0;
    let absentCount = 0;
    let unrecordedCount = 0;
    let attendedUnpaidCount = 0;

    studentRows.forEach((row) => {
      if (row.attendanceStatus === 'حاضر') {
        presentCount += 1;
        if (
          row.student.subscriptionType === 'بالحصة' &&
          row.paymentStatus !== 'مدفوع'
        ) {
          attendedUnpaidCount += 1;
        }
      } else if (row.attendanceStatus === 'غائب') {
        absentCount += 1;
      } else {
        unrecordedCount += 1;
      }
    });

    return {
      total: studentRows.length,
      presentCount,
      absentCount,
      unrecordedCount,
      attendedUnpaidCount,
    };
  }, [studentRows]);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return studentRows.filter((row) => {
      const matchesFilter =
        subscriptionFilter === 'الكل' ||
        row.student.subscriptionType === subscriptionFilter;
      const matchesQuery =
        query === '' ||
        row.student.name.toLowerCase().includes(query) ||
        (row.student.studentCode ?? '').toLowerCase().includes(query);
      return matchesFilter && matchesQuery;
    });
  }, [studentRows, searchQuery, subscriptionFilter]);

  return (
    <div className="space-y-6">
      {/* Header & Date Picker */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
            الحضور والغياب
          </h2>
          <p className="mt-1 text-sm text-[#5E6D63]">
            عند تسجيل حضور أو غياب أي طالب، يُحتسب باقي الطلاب غير المسجلين
            غائبين تلقائيًا مع حفظ سجلات الأيام السابقة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#E5DEC9] bg-white px-4 py-2.5 self-start lg:self-auto">
          <Calendar className="h-4 w-4 text-[#07552F] shrink-0" />
          <label
            htmlFor="staff-attendance-date"
            className="text-xs font-bold text-[#34463A] whitespace-nowrap"
          >
            تاريخ اليوم:
          </label>
          <input
            id="staff-attendance-date"
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="rounded-lg border border-[#DDD3BA] bg-[#FCF8EE] px-2.5 py-1 text-xs sm:text-sm font-bold text-[#07552F] tabular-nums focus:border-[#07552F] focus:outline-none"
          />
          {!isTodaySelected && (
            <button
              type="button"
              onClick={() => setSelectedDate(todayISO)}
              className="rounded-lg bg-[#FAF2DF] border border-[#C69A42]/50 px-2.5 py-1 text-xs font-bold text-[#967023] hover:bg-[#F3E5C2] transition-colors whitespace-nowrap"
            >
              العودة لليوم
            </button>
          )}
        </div>
      </div>

      {/* Selected Arabic Date Banner */}
      <div className="rounded-2xl border border-[#E5DEC9] bg-[#FCF8EE] px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <p className="font-bold text-[#07552F]">
          السجل المعروض: {formatArabicDate(selectedDate)}
        </p>
        <p className="text-[#5E6D63]">
          الاشتراك الشهري يُحتسب لشهر {formatArabicMonth(selectedDate)}
        </p>
      </div>

      {/* 4 Summary Cards */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#647167]">إجمالي الطلاب</p>
            <p className="mt-1 text-2xl font-extrabold text-[#16241B] tabular-nums">
              {summary.total}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF2DF] text-[#07552F]">
            <Users className="h-5 w-5" />
          </div>
        </article>

        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#647167]">الحاضرون</p>
            <p className="mt-1 text-2xl font-extrabold text-[#07552F] tabular-nums">
              {summary.presentCount}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF4EE] text-[#07552F]">
            <UserCheck className="h-5 w-5" />
          </div>
        </article>

        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#647167]">حاضر ولم يدفع</p>
            <p className="mt-1 text-2xl font-extrabold text-[#9B2C2C] tabular-nums">
              {summary.attendedUnpaidCount}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F2] text-[#9B2C2C]">
            <AlertCircle className="h-5 w-5" />
          </div>
        </article>

        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#647167]">الغائبون</p>
            <p className="mt-1 text-2xl font-extrabold text-[#967023] tabular-nums">
              {summary.absentCount}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF2DF] text-[#967023]">
            <UserX className="h-5 w-5" />
          </div>
        </article>
      </section>

      {/* Toolbar & Table */}
      <section className="rounded-2xl bg-white border border-[#E5DEC9] overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:p-5 border-b border-[#EFE8D5] bg-[#FCF8EE] md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#647167]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم الطالب أو الكود (مثال: A1)..."
              aria-label="ابحث باسم الطالب أو الكود"
              className="w-full rounded-xl border border-[#DDD3BA] bg-white pe-10 ps-9 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-md text-[#647167] hover:bg-[#FAF2DF] hover:text-[#07552F]"
                aria-label="مسح البحث"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            {onMarkUnrecordedAbsent && summary.unrecordedCount > 0 && (
              <button
                type="button"
                onClick={() => onMarkUnrecordedAbsent(selectedDate)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C69A42]/55 bg-[#FAF2DF] px-3 py-1.5 text-xs font-bold text-[#967023] hover:bg-[#F3E5C2] transition-colors whitespace-nowrap shrink-0 tabular-nums"
              >
                <UserX className="h-3.5 w-3.5" />
                <span>
                  احتساب غير المسجلين غائب ({summary.unrecordedCount})
                </span>
              </button>
            )}

            <div
              className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1"
              role="group"
              aria-label="تصفية حسب نوع الاشتراك"
            >
              {FILTER_OPTIONS.map((option) => {
                const isSelected = subscriptionFilter === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setSubscriptionFilter(option)}
                    aria-pressed={isSelected}
                    className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#07552F] text-white'
                        : 'text-[#4B5B50] hover:bg-[#FAF2DF]/70 hover:text-[#07552F]'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm font-bold text-[#647167]">
            لا توجد نتائج مطابقة للبحث الحالي.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-right">
              <thead>
                <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/60 text-xs font-bold text-[#55645A]">
                  <th className="py-3.5 px-5 sm:px-6 whitespace-nowrap">
                    اسم الطالب
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">
                    نوع الاشتراك
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">حالة الحضور</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">حالة الدفع</th>
                  <th className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left">
                    الإجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE0] text-sm">
                {filteredRows.map(
                  ({ student, attendanceStatus, paymentStatus, paidAtDate }) => {
                    const isMonthly = student.subscriptionType === 'شهري';
                    const isSpecialCase =
                      student.subscriptionType === 'حالة خاصة';
                    const isPaid = paymentStatus === 'مدفوع';
                    const isAttendedUnpaid =
                      student.subscriptionType === 'بالحصة' &&
                      attendanceStatus === 'حاضر' &&
                      !isPaid;

                    return (
                      <tr
                        key={student.id}
                        className="hover:bg-[#FAF2DF]/35 transition-colors"
                      >
                        <td className="py-3.5 px-5 sm:px-6 font-bold text-[#16241B] whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenStudentDetails(student)}
                              className="font-bold text-[#16241B] hover:text-[#07552F] hover:underline underline-offset-4 transition-colors text-right"
                            >
                              {student.name}
                            </button>
                            <StudentCodeBadge code={student.studentCode} />
                          </div>
                        </td>

                        <td
                          className={`py-3.5 px-4 font-bold whitespace-nowrap ${
                            isMonthly
                              ? 'text-[#07552F]'
                              : isSpecialCase
                              ? 'text-[#34463A]'
                              : 'text-[#967023]'
                          }`}
                        >
                          {student.subscriptionType}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {attendanceStatus === 'حاضر' ? (
                            <span className="font-bold text-[#07552F]">
                              حاضر
                            </span>
                          ) : attendanceStatus === 'غائب' ? (
                            <span className="font-bold text-[#967023]">
                              غائب
                            </span>
                          ) : (
                            <span className="font-medium text-[#7A877E]">
                              لم يسجل
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isPaid ? (
                            <div className="inline-flex items-center gap-1.5">
                              <span className="font-bold text-[#07552F]">
                                مدفوع
                              </span>
                              {paidAtDate && (
                                <span className="text-xs text-[#647167] tabular-nums">
                                  · {paidAtDate}
                                </span>
                              )}
                            </div>
                          ) : isAttendedUnpaid ? (
                            <span className="font-extrabold text-[#9B2C2C]">
                              حاضر ولم يدفع
                            </span>
                          ) : (
                            <span className="font-semibold text-[#9B2C2C]">
                              لم يدفع
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left">
                          {isMonthly || isSpecialCase ? (
                            <div className="inline-flex items-center justify-end gap-2">
                              <div
                                className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] p-1"
                                role="group"
                                aria-label={`تسجيل حضور ${student.name}`}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSetMonthlyAttendance(
                                      student,
                                      selectedDate,
                                      attendanceStatus === 'حاضر'
                                        ? null
                                        : 'حاضر'
                                    )
                                  }
                                  aria-pressed={attendanceStatus === 'حاضر'}
                                  className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                                    attendanceStatus === 'حاضر'
                                      ? 'bg-[#07552F] text-white'
                                      : 'text-[#4B5B50] hover:bg-white hover:text-[#07552F]'
                                  }`}
                                >
                                  حاضر
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSetMonthlyAttendance(
                                      student,
                                      selectedDate,
                                      attendanceStatus === 'غائب'
                                        ? null
                                        : 'غائب'
                                    )
                                  }
                                  aria-pressed={attendanceStatus === 'غائب'}
                                  className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                                    attendanceStatus === 'غائب'
                                      ? 'bg-[#C69A42] text-white'
                                      : 'text-[#4B5B50] hover:bg-white hover:text-[#967023]'
                                  }`}
                                >
                                  غائب
                                </button>
                              </div>

                              {(isMonthly || isSpecialCase) && !isPaid && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRecordMonthlyPayment(
                                      student,
                                      selectedDate
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-xl bg-[#07552F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                                  <span>تسجيل الدفع</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {/* 1. دفع الحصة (حاضر ومدفوع) */}
                              <button
                                type="button"
                                onClick={() =>
                                  onRecordSessionPayment(student, selectedDate)
                                }
                                aria-pressed={isPaid}
                                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                                  isPaid
                                    ? 'bg-[#07552F] text-white'
                                    : 'border border-[#07552F]/25 bg-white text-[#07552F] hover:bg-[#EAF4EE]'
                                }`}
                              >
                                <CheckCircle2
                                  className={`h-3.5 w-3.5 ${
                                    isPaid ? 'text-[#C69A42]' : 'text-[#07552F]'
                                  }`}
                                />
                                <span>دفع الحصة</span>
                              </button>

                              {/* 2. حاضر ولم يدفع */}
                              <button
                                type="button"
                                onClick={() =>
                                  onRecordUnpaidAttendance(
                                    student,
                                    selectedDate
                                  )
                                }
                                aria-pressed={isAttendedUnpaid}
                                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                                  isAttendedUnpaid
                                    ? 'bg-[#9B2C2C] text-white'
                                    : 'border border-[#E5B8B8] bg-[#FDF2F2]/60 text-[#9B2C2C] hover:bg-[#FDF2F2]'
                                }`}
                              >
                                <span>حاضر ولم يدفع</span>
                              </button>

                              {/* 3. غائب */}
                              <button
                                type="button"
                                onClick={() =>
                                  onSetSessionAbsent(
                                    student,
                                    selectedDate,
                                    attendanceStatus !== 'غائب'
                                  )
                                }
                                aria-pressed={attendanceStatus === 'غائب'}
                                className={`inline-flex items-center justify-center rounded-xl px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                                  attendanceStatus === 'غائب'
                                    ? 'bg-[#C69A42] text-white'
                                    : 'border border-[#C69A42]/55 bg-[#FCF8EE] text-[#967023] hover:bg-[#FAF2DF]'
                                }`}
                              >
                                غائب
                              </button>

                              {/* Undo button when any status is recorded */}
                              {(isPaid ||
                                isAttendedUnpaid ||
                                attendanceStatus === 'غائب') && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUndoSessionPayment(student, selectedDate)
                                  }
                                  title="تراجع عن التسجيل"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2 py-1.5 text-xs font-bold text-[#5E6D63] hover:bg-[#FAF2DF] hover:text-[#16241B] transition-colors whitespace-nowrap shrink-0"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  <span>تراجع</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  }
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

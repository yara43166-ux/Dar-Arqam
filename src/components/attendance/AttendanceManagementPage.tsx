import { useState, useMemo, useEffect } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  CalendarCheck,
  CheckCircle2,
  Calendar,
  Search,
  X,
  RotateCcw,
} from 'lucide-react';
import { Student, SubscriptionType } from '../../types/student';
import {
  AttendanceStatus,
  DailyRecordsByDateMap,
  DailyStudentRecord,
  DisplayAttendanceStatus,
  MonthlySubscriptionRecord,
  MonthlySubscriptionsByMonthMap,
  PaymentStatus,
  formatArabicDate,
  formatArabicMonth,
  getMonthKeyFromDate,
  getTodayLocalISO,
} from '../../types/attendance';
import { StudentCodeBadge } from '../StudentCodeBadge';

type SubscriptionFilterOption = 'الكل' | SubscriptionType;
type AttendanceFilterOption = 'الكل' | DisplayAttendanceStatus;

const SUBSCRIPTION_FILTERS: SubscriptionFilterOption[] = [
  'الكل',
  'شهري',
  'بالحصة',
  'حالة خاصة',
];

const ATTENDANCE_FILTERS: AttendanceFilterOption[] = [
  'الكل',
  'حاضر',
  'غائب',
  'لم يسجل',
];

interface AttendanceManagementPageProps {
  students: Student[];
  dailyRecordsByDate: DailyRecordsByDateMap;
  monthlySubscriptionsByMonth: MonthlySubscriptionsByMonthMap;
  resetToTodaySignal?: number;
  onOpenStudentDetails: (student: Student) => void;
  onEnsureDateInitialized: (date: string) => void;
  onSetMonthlyAttendance: (
    student: Student,
    date: string,
    status: AttendanceStatus | null
  ) => void;
  onRecordMonthlyPayment: (student: Student, date: string) => void;
  onRecordSessionPayment: (student: Student, date: string) => void;
  onUndoSessionPayment: (student: Student, date: string) => void;
  onSetSessionPresent: (
    student: Student,
    date: string,
    present: boolean
  ) => void;
  onSetSessionAbsent: (
    student: Student,
    date: string,
    absent: boolean
  ) => void;
  onMarkUnrecordedAbsent?: (date: string) => void;
}

export function AttendanceManagementPage({
  students,
  dailyRecordsByDate,
  monthlySubscriptionsByMonth,
  resetToTodaySignal,
  onOpenStudentDetails,
  onEnsureDateInitialized,
  onSetMonthlyAttendance,
  onRecordMonthlyPayment,
  onRecordSessionPayment,
  onUndoSessionPayment,
  onSetSessionPresent,
  onSetSessionAbsent,
  onMarkUnrecordedAbsent,
}: AttendanceManagementPageProps) {
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getTodayLocalISO()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [subscriptionFilter, setSubscriptionFilter] =
    useState<SubscriptionFilterOption>('الكل');
  const [attendanceFilter, setAttendanceFilter] =
    useState<AttendanceFilterOption>('الكل');

  // Reset date to today whenever navigated via "تسجيل حضور اليوم"
  useEffect(() => {
    if (resetToTodaySignal && resetToTodaySignal > 0) {
      setSelectedDate(getTodayLocalISO());
      setSearchQuery('');
      setSubscriptionFilter('الكل');
      setAttendanceFilter('الكل');
    }
  }, [resetToTodaySignal]);

  // Ensure an independent daily record exists for the selected date without altering other dates
  useEffect(() => {
    onEnsureDateInitialized(selectedDate);
  }, [selectedDate, students, onEnsureDateInitialized]);

  const monthKey = getMonthKeyFromDate(selectedDate);
  const dateRecords: Record<string, DailyStudentRecord | undefined> =
    dailyRecordsByDate[selectedDate] ?? {};
  const monthPayments: Record<string, MonthlySubscriptionRecord | undefined> =
    monthlySubscriptionsByMonth[monthKey] ?? {};

  // Compute unified row state for each student on the selected date
  const studentRows = useMemo(() => {
    return students.map((student) => {
      const dailyRecord = dateRecords[student.id];

      if (
        student.subscriptionType === 'شهري' ||
        student.subscriptionType === 'حالة خاصة'
      ) {
        const attendanceStatus: DisplayAttendanceStatus = dailyRecord
          ? dailyRecord.attendanceStatus
          : 'لم يسجل';
        const monthlySub = monthPayments[student.id];
        const isPaid = monthlySub?.paymentStatus === 'مدفوع';

        return {
          student,
          attendanceStatus,
          paymentStatus: (isPaid ? 'مدفوع' : 'لم يدفع') as PaymentStatus,
          paidAtDate: monthlySub ? monthlySub.paidAtDate : null,
        };
      }

      // Per-session student: tracked strictly inside the selected date's daily record
      const isPaid =
        dailyRecord?.subscriptionType === 'بالحصة' &&
        dailyRecord.paymentStatus === 'مدفوع';

      const attendanceStatus: DisplayAttendanceStatus = isPaid
        ? 'حاضر'
        : dailyRecord?.attendanceStatus === 'حاضر'
        ? 'حاضر'
        : dailyRecord?.attendanceStatus === 'غائب'
        ? 'غائب'
        : 'لم يسجل';

      return {
        student,
        attendanceStatus,
        paymentStatus: (isPaid ? 'مدفوع' : 'لم يدفع') as PaymentStatus,
        paidAtDate: isPaid && dailyRecord ? dailyRecord.date : null,
      };
    });
  }, [students, dateRecords, monthPayments]);

  // Live statistics
  const stats = useMemo(() => {
    const totalStudents = studentRows.length;
    let presentCount = 0;
    let absentCount = 0;
    let unrecordedCount = 0;
    let monthlyStudentsCount = 0;
    let paidSessionsTodayCount = 0;

    studentRows.forEach((row) => {
      if (row.attendanceStatus === 'حاضر') presentCount += 1;
      else if (row.attendanceStatus === 'غائب') absentCount += 1;
      else unrecordedCount += 1;

      if (row.student.subscriptionType === 'شهري') {
        monthlyStudentsCount += 1;
      }

      if (
        row.student.subscriptionType === 'بالحصة' &&
        row.paymentStatus === 'مدفوع'
      ) {
        paidSessionsTodayCount += 1;
      }
    });

    return {
      totalStudents,
      presentCount,
      absentCount,
      unrecordedCount,
      monthlyStudentsCount,
      paidSessionsTodayCount,
    };
  }, [studentRows]);

  // Combined Search + Subscription & Attendance Filters
  const filteredRows = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return studentRows.filter((row) => {
      const matchesSearch =
        normalizedQuery === '' ||
        row.student.name.toLowerCase().includes(normalizedQuery) ||
        (row.student.studentCode ?? '').toLowerCase().includes(normalizedQuery);

      const matchesSubscription =
        subscriptionFilter === 'الكل' ||
        row.student.subscriptionType === subscriptionFilter;

      const matchesAttendance =
        attendanceFilter === 'الكل' ||
        row.attendanceStatus === attendanceFilter;

      return matchesSearch && matchesSubscription && matchesAttendance;
    });
  }, [studentRows, searchQuery, subscriptionFilter, attendanceFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    subscriptionFilter !== 'الكل' ||
    attendanceFilter !== 'الكل';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSubscriptionFilter('الكل');
    setAttendanceFilter('الكل');
  };

  return (
    <div className="space-y-6">
      {/* Page Header + Date Selector */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
            الحضور والاشتراكات
          </h2>
          <p className="mt-1 text-sm text-[#5E6D63]">
            عند تسجيل حضور أو غياب أي طالب، يُحتسب باقي الطلاب غير المسجلين
            غائبين تلقائيًا لليوم المحدد.
          </p>
        </div>

        {/* Date Picker Control */}
        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2">
            <Calendar
              className="h-4 w-4 text-[#07552F] shrink-0"
              aria-hidden="true"
            />
            <label
              htmlFor="attendance-date-picker"
              className="text-xs font-bold text-[#55645A] whitespace-nowrap"
            >
              التاريخ:
            </label>
            <input
              id="attendance-date-picker"
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedDate(e.target.value);
                }
              }}
              className="bg-transparent text-sm font-bold text-[#16241B] tabular-nums focus:outline-none cursor-pointer"
            />
          </div>

          <div className="text-xs font-semibold text-[#5E6D63]">
            <span>{formatArabicDate(selectedDate)}</span>
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            <span className="text-[#967023]">
              شهر {formatArabicMonth(selectedDate)}
            </span>
          </div>
        </div>
      </div>

      {/* Five Statistics Cards */}
      <section aria-label="إحصائيات الحضور والاشتراكات">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#55645A]">
                  إجمالي الطلاب
                </h3>
                <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#16241B] tabular-nums">
                  {stats.totalStudents}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                <Users className="h-5 w-5" />
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#55645A]">
                  الحاضرون
                </h3>
                <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#07552F] tabular-nums">
                  {stats.presentCount}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                <UserCheck className="h-5 w-5" />
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#55645A]">
                  الغائبون
                </h3>
                <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#967023] tabular-nums">
                  {stats.absentCount}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF2DF] border border-[#C69A42]/45 text-[#967023]">
                <UserX className="h-5 w-5" />
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#55645A]">
                  الطلاب الشهريون
                </h3>
                <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#07552F] tabular-nums">
                  {stats.monthlyStudentsCount}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
                <CalendarCheck className="h-5 w-5" />
              </div>
            </div>
          </article>

          <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 transition-colors hover:border-[#C69A42]/65">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#55645A]">
                  الطلاب بالحصة الذين دفعوا اليوم
                </h3>
                <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#967023] tabular-nums">
                  {stats.paidSessionsTodayCount}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF2DF] border border-[#C69A42]/45 text-[#967023]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Main Student Attendance & Payment Table Card */}
      <section
        className="rounded-2xl bg-white border border-[#E5DEC9] overflow-hidden"
        aria-label="جدول الحضور والاشتراكات"
      >
        {students.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FAF2DF] border border-[#C69A42]/45 text-[#07552F]">
              <Users className="h-6 w-6" />
            </div>
            <p className="mt-4 text-base font-bold text-[#16241B]">
              لا يوجد طلاب مسجلون. أضف الطلاب أولًا من صفحة إدارة الطلاب.
            </p>
          </div>
        ) : (
          <>
            {/* Search & Filters Toolbar */}
            <div className="p-4 sm:p-5 border-b border-[#EFE8D5] bg-[#FCF8EE] space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                    className="w-full rounded-xl border border-[#DDD3BA] bg-white pe-10 ps-9 py-2.5 text-sm text-[#16241B] placeholder:text-[#8A978E] transition-colors focus:border-[#07552F] focus:outline-none focus:ring-2 focus:ring-[#07552F]/15"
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

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  {onMarkUnrecordedAbsent && stats.unrecordedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => onMarkUnrecordedAbsent(selectedDate)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C69A42]/55 bg-[#FAF2DF] px-3.5 py-2 text-xs font-bold text-[#967023] hover:bg-[#F3E5C2] transition-colors whitespace-nowrap shrink-0 tabular-nums"
                    >
                      <UserX className="h-3.5 w-3.5" />
                      <span>
                        احتساب غير المسجلين غائب ({stats.unrecordedCount})
                      </span>
                    </button>
                  )}

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD3BA] bg-white px-3.5 py-2 text-xs font-bold text-[#4B5B50] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>إعادة ضبط الفلاتر</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Subscription & Attendance Filters */}
              <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-[#EFE8D5]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#55645A]">
                    الاشتراك:
                  </span>
                  <div
                    className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1"
                    role="group"
                    aria-label="تصفية حسب نوع الاشتراك"
                  >
                    {SUBSCRIPTION_FILTERS.map((option) => {
                      const active = subscriptionFilter === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setSubscriptionFilter(option)}
                          aria-pressed={active}
                          className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                            active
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

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#55645A]">
                    الحضور:
                  </span>
                  <div
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1"
                    role="group"
                    aria-label="تصفية حسب حالة الحضور"
                  >
                    {ATTENDANCE_FILTERS.map((option) => {
                      const active = attendanceFilter === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setAttendanceFilter(option)}
                          aria-pressed={active}
                          className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                            active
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
            </div>

            {/* Table or Empty Filter Results */}
            {filteredRows.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCF8EE] border border-[#E5DEC9] text-[#647167]">
                  <Search className="h-5 w-5" />
                </div>
                <p className="mt-4 text-sm sm:text-base font-bold text-[#34463A]">
                  لا توجد نتائج مطابقة لبحثك.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] border-collapse text-right">
                  <thead>
                    <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/60 text-xs font-bold text-[#55645A]">
                      <th
                        scope="col"
                        className="py-3.5 px-5 sm:px-6 whitespace-nowrap"
                      >
                        اسم الطالب
                      </th>
                      <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                        نوع الاشتراك
                      </th>
                      <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                        حالة الحضور
                      </th>
                      <th scope="col" className="py-3.5 px-4 whitespace-nowrap">
                        حالة الدفع
                      </th>
                      <th
                        scope="col"
                        className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left"
                      >
                        الإجراءات
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-[#F2ECE0] text-sm">
                    {filteredRows.map(
                      ({
                        student,
                        attendanceStatus,
                        paymentStatus,
                        paidAtDate,
                      }) => {
                        const isMonthly = student.subscriptionType === 'شهري';
                        const isSpecialCase =
                          student.subscriptionType === 'حالة خاصة';
                        const isPaid = paymentStatus === 'مدفوع';

                        return (
                          <tr
                            key={student.id}
                            className="hover:bg-[#FAF2DF]/35 transition-colors"
                          >
                            {/* 1. اسم الطالب */}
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

                            {/* 2. نوع الاشتراك */}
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

                            {/* 3. حالة الحضور */}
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

                            {/* 4. حالة الدفع */}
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
                              ) : student.subscriptionType === 'بالحصة' &&
                                attendanceStatus === 'حاضر' ? (
                                <span className="font-extrabold text-[#9B2C2C]">
                                  حاضر ولم يدفع
                                </span>
                              ) : (
                                <span className="font-semibold text-[#9B2C2C]">
                                  لم يدفع
                                </span>
                              )}
                            </td>

                            {/* 5. الإجراءات */}
                            <td className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left">
                              {isMonthly || isSpecialCase ? (
                                <div className="inline-flex items-center justify-end gap-2">
                                  {/* Monthly & special case students: حاضر / غائب attendance buttons */}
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
                                      className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F] ${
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
                                      className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#967023] ${
                                        attendanceStatus === 'غائب'
                                          ? 'bg-[#C69A42] text-white'
                                          : 'text-[#4B5B50] hover:bg-white hover:text-[#967023]'
                                      }`}
                                    >
                                      غائب
                                    </button>
                                  </div>

                                  {/* Show payment button for unpaid monthly and special-case students */}
                                  {(isMonthly || isSpecialCase) && !isPaid && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onRecordMonthlyPayment(
                                          student,
                                          selectedDate
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded-xl bg-[#07552F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                                      <span>تسجيل الدفع</span>
                                    </button>
                                  )}
                                </div>
                              ) : isPaid ? (
                                <div className="inline-flex items-center justify-end gap-2">
                                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#07552F]">
                                    <CheckCircle2 className="h-4 w-4 text-[#07552F] shrink-0" />
                                    <span>تم الدفع</span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUndoSessionPayment(student, selectedDate)
                                    }
                                    title="تراجع عن دفع الحصة"
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1.5 text-xs font-bold text-[#5E6D63] hover:bg-[#FDF2F2] hover:border-[#F1D5D5] hover:text-[#9B2C2C] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#9B2C2C]"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    <span>تراجع</span>
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center justify-end gap-2">
                                  {/* Per-session students: حاضر / غائب attendance buttons */}
                                  <div
                                    className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] p-1"
                                    role="group"
                                    aria-label={`تسجيل حضور ${student.name}`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onSetSessionPresent(
                                          student,
                                          selectedDate,
                                          attendanceStatus !== 'حاضر'
                                        )
                                      }
                                      aria-pressed={attendanceStatus === 'حاضر'}
                                      className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F] ${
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
                                        onSetSessionAbsent(
                                          student,
                                          selectedDate,
                                          attendanceStatus !== 'غائب'
                                        )
                                      }
                                      aria-pressed={attendanceStatus === 'غائب'}
                                      className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#967023] ${
                                        attendanceStatus === 'غائب'
                                          ? 'bg-[#C69A42] text-white'
                                          : 'text-[#4B5B50] hover:bg-white hover:text-[#967023]'
                                      }`}
                                    >
                                      غائب
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      onRecordSessionPayment(
                                        student,
                                        selectedDate
                                      )
                                    }
                                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#07552F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#07552F]"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                                    <span>دفع الحصة</span>
                                  </button>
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
          </>
        )}
      </section>
    </div>
  );
}

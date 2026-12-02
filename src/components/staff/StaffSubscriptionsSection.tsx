import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Eye,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { Student } from '../../types/student';
import {
  DailyRecordsByDateMap,
  MonthlySubscriptionsByMonthMap,
  UnpaidSessionsAlert,
  getStudentSessionHistory,
  getTodayLocalISO,
} from '../../types/attendance';
import {
  MonthlyPeriodsMap,
  computeDaysRemaining,
} from '../../types/subscription';
import { StudentCodeBadge } from '../StudentCodeBadge';
import { RecordPaymentModal } from '../subscriptions/RecordPaymentModal';

type FilterMode =
  | 'الكل'
  | 'شهري'
  | 'بالحصة'
  | 'حالة خاصة'
  | 'تحتاج سداد / تجديد';

interface StaffSubscriptionsSectionProps {
  students: Student[];
  monthlyPeriods: MonthlyPeriodsMap;
  dailyRecordsByDate: DailyRecordsByDateMap;
  monthlySubscriptionsByMonth: MonthlySubscriptionsByMonthMap;
  unpaidAlerts: UnpaidSessionsAlert[];
  onRenewSubscription: (
    student: Student,
    date: string,
    customAmount?: number
  ) => void;
  onRecordSessionPayment: (student: Student, date: string) => void;
  onPayUnpaidSession: (alert: UnpaidSessionsAlert) => void;
  onOpenStudentDetails: (student: Student) => void;
}

export function StaffSubscriptionsSection({
  students,
  monthlyPeriods,
  dailyRecordsByDate,
  monthlySubscriptionsByMonth,
  unpaidAlerts,
  onRenewSubscription,
  onRecordSessionPayment,
  onPayUnpaidSession,
  onOpenStudentDetails,
}: StaffSubscriptionsSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('الكل');
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [recordPaymentStudentId, setRecordPaymentStudentId] = useState<
    string | null
  >(null);

  const todayISO = getTodayLocalISO();

  const openRecordPaymentForStudent = (studentId: string) => {
    setRecordPaymentStudentId(studentId);
    setIsRecordPaymentOpen(true);
  };

  const rows = useMemo(() => {
    return students.map((student) => {
      if (
        student.subscriptionType === 'شهري' ||
        student.subscriptionType === 'حالة خاصة'
      ) {
        const period = monthlyPeriods[student.id] ?? null;
        const statusLabel = period
          ? period.status
          : student.monthlyStatus ?? 'لم يدفع';
        const daysRemaining = period
          ? computeDaysRemaining(period.renewalDate)
          : 0;
        const needsRenewal =
          statusLabel === 'لم يدفع' ||
          statusLabel === 'منتهي' ||
          statusLabel === 'موقوف' ||
          (statusLabel === 'مدفوع' && daysRemaining <= 3);

        return {
          student,
          period,
          statusLabel,
          daysRemaining,
          needsRenewal,
          unpaidDates: [] as string[],
        };
      }

      const history = getStudentSessionHistory(
        student,
        dailyRecordsByDate,
        monthlySubscriptionsByMonth
      );
      return {
        student,
        period: null,
        statusLabel: 'بالحصة',
        daysRemaining: 0,
        needsRenewal: false,
        unpaidDates: history.unpaidAttendedSessions.map((s) => s.date),
      };
    });
  }, [students, monthlyPeriods, dailyRecordsByDate, monthlySubscriptionsByMonth]);

  const stats = useMemo(() => {
    const total = rows.length;
    const monthly = rows.filter((r) => r.student.subscriptionType === 'شهري').length;
    const perSession = rows.filter(
      (r) => r.student.subscriptionType === 'بالحصة'
    ).length;
    const specialCase = rows.filter(
      (r) => r.student.subscriptionType === 'حالة خاصة'
    ).length;
    const needsRenewal = rows.filter((r) => r.needsRenewal).length;
    return { total, monthly, perSession, specialCase, needsRenewal };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesQuery =
        query === '' ||
        row.student.name.toLowerCase().includes(query) ||
        (row.student.studentCode ?? '').toLowerCase().includes(query);
      const matchesFilter =
        filterMode === 'الكل'
          ? true
          : filterMode === 'تحتاج سداد / تجديد'
          ? row.needsRenewal
          : row.student.subscriptionType === filterMode;
      return matchesQuery && matchesFilter;
    });
  }, [rows, searchQuery, filterMode]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#07552F]">
          الاشتراكات والمدفوعات
        </h2>
        <p className="mt-1 text-sm text-[#5E6D63]">
          متابعة الاشتراكات الشهرية التي تحتاج إلى سداد أو تجديد وتسجيل الدفع
          مع التاريخ وحصص نظام الدفع بالحصة
        </p>
      </div>

      {/* 4 Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#55645A]">إجمالي الطلاب</p>
            <p className="mt-2 text-3xl font-extrabold text-[#16241B] tabular-nums">
              {stats.total}
            </p>
            {stats.specialCase > 0 && (
              <p className="mt-1 text-xs font-semibold text-[#647167]">
                منهم {stats.specialCase} حالة خاصة
              </p>
            )}
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
            <Users className="h-5 w-5" />
          </div>
        </article>

        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#55645A]">
              الاشتراكات الشهرية
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#07552F] tabular-nums">
              {stats.monthly}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#07552F]/8 border border-[#07552F]/15 text-[#07552F]">
            <CalendarCheck className="h-5 w-5" />
          </div>
        </article>

        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#55645A]">
              تحتاج سداد / تجديد
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#9B2C2C] tabular-nums">
              {stats.needsRenewal}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F2] border border-[#F1D5D5] text-[#9B2C2C]">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </article>

        <article className="rounded-2xl bg-white border border-[#E5DEC9] p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#55645A]">
              طلاب نظام الحصة
            </p>
            <p className="mt-2 text-3xl font-extrabold text-[#967023] tabular-nums">
              {stats.perSession}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF2DF] border border-[#C69A42]/45 text-[#967023]">
            <Clock className="h-5 w-5" />
          </div>
        </article>
      </section>

      {/* Subscriptions & Payments Table */}
      <section className="rounded-2xl bg-white border border-[#E5DEC9] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#EFE8D5] bg-[#FCF8EE] flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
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

          <div
            className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#E5DEC9] bg-white p-1 self-start md:self-auto"
            role="group"
            aria-label="تصفية الاشتراكات"
          >
            {(
              [
                'الكل',
                'تحتاج سداد / تجديد',
                'شهري',
                'بالحصة',
                'حالة خاصة',
              ] as FilterMode[]
            ).map((option) => {
              const active = filterMode === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setFilterMode(option)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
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

        {filteredRows.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm font-bold text-[#647167]">
            لا توجد نتائج مطابقة للبحث أو التصفية الحالية.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-right">
              <thead>
                <tr className="border-b border-[#EFE8D5] bg-[#FCF8EE]/60 text-xs font-bold text-[#55645A]">
                  <th className="py-3.5 px-5 sm:px-6 whitespace-nowrap">
                    اسم الطالب
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">
                    نوع الاشتراك
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">
                    الحالة / المتابعة
                  </th>
                  <th className="py-3.5 px-4 whitespace-nowrap">
                    تاريخ الدفع والانتهاء / المتأخرات
                  </th>
                  <th className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left">
                    الإجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE0] text-sm">
                {filteredRows.map((row) => {
                  const isMonthly = row.student.subscriptionType === 'شهري';
                  const isSpecialCase =
                    row.student.subscriptionType === 'حالة خاصة';
                  const isPeriodTracked = isMonthly || isSpecialCase;
                  const matchingAlert = unpaidAlerts.find(
                    (a) => a.student.id === row.student.id
                  );

                  return (
                    <tr
                      key={row.student.id}
                      className="hover:bg-[#FAF2DF]/35 transition-colors"
                    >
                      <td className="py-3.5 px-5 sm:px-6 font-bold text-[#16241B] whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenStudentDetails(row.student)}
                            className="font-bold text-[#16241B] hover:text-[#07552F] hover:underline underline-offset-4 transition-colors text-right"
                          >
                            {row.student.name}
                          </button>
                          <StudentCodeBadge code={row.student.studentCode} />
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
                        {row.student.subscriptionType}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isPeriodTracked ? (
                          <span
                            className={`font-bold ${
                              row.statusLabel === 'منتهي' ||
                              row.statusLabel === 'لم يدفع'
                                ? 'text-[#9B2C2C]'
                                : row.statusLabel === 'موقوف'
                                ? 'text-[#647167]'
                                : row.needsRenewal
                                ? 'text-[#967023]'
                                : 'text-[#07552F]'
                            }`}
                          >
                            {row.statusLabel === 'لم يدفع'
                              ? 'لم يدفع'
                              : row.statusLabel === 'منتهي'
                              ? 'منتهي (يحتاج تجديد)'
                              : row.statusLabel === 'موقوف'
                              ? 'موقوف'
                              : row.needsRenewal
                              ? 'قريب الانتهاء'
                              : 'مدفوع'}
                          </span>
                        ) : row.unpaidDates.length >= 3 ? (
                          <span className="font-extrabold text-[#9B2C2C] tabular-nums">
                            عليه {row.unpaidDates.length} حصص غير مدفوعة
                          </span>
                        ) : row.unpaidDates.length > 0 ? (
                          <span className="font-bold text-[#967023] tabular-nums">
                            {row.unpaidDates.length}{' '}
                            {row.unpaidDates.length === 1
                              ? 'حصة غير مدفوعة'
                              : 'حصتان غير مدفوعتين'}
                          </span>
                        ) : (
                          <span className="font-bold text-[#07552F]">
                            منتظم (لا توجد حصص متأخرة)
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs sm:text-sm font-medium text-[#34463A] whitespace-nowrap tabular-nums">
                        {isPeriodTracked ? (
                          row.period ? (
                            <span>
                              الدفع: {row.period.startDate} · الانتهاء:{' '}
                              {row.period.renewalDate}
                              {row.statusLabel === 'منتهي'
                                ? ` (منذ ${Math.abs(row.daysRemaining)} يوم)`
                                : ''}
                            </span>
                          ) : (
                            'لم يسجل بعد'
                          )
                        ) : row.unpaidDates.length > 0 ? (
                          row.unpaidDates.join(' · ')
                        ) : (
                          'لا يوجد متأخرات'
                        )}
                      </td>

                      <td className="py-3.5 px-5 sm:px-6 whitespace-nowrap text-left">
                        <div className="inline-flex items-center justify-end gap-2">
                          {isPeriodTracked ? (
                            <button
                              type="button"
                              onClick={() =>
                                openRecordPaymentForStudent(row.student.id)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                            >
                              {row.statusLabel === 'لم يدفع' ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                                  <span>تسجيل الدفع</span>
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="h-3.5 w-3.5 text-[#C69A42]" />
                                  <span>
                                    {row.statusLabel === 'منتهي'
                                      ? 'تسجيل دفع وتجديد'
                                      : isSpecialCase
                                      ? 'دفع الاشتراك'
                                      : 'دفع الاشتراك الشهري'}
                                  </span>
                                </>
                              )}
                            </button>
                          ) : row.unpaidDates.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (matchingAlert) {
                                  onPayUnpaidSession(matchingAlert);
                                } else {
                                  onRecordSessionPayment(
                                    row.student,
                                    row.unpaidDates[0]
                                  );
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#07552F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#053E22] transition-colors whitespace-nowrap shrink-0"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#C69A42]" />
                              <span>تسجيل دفع حصة</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onRecordSessionPayment(row.student, todayISO)
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#07552F]/25 bg-white px-3 py-1.5 text-xs font-bold text-[#07552F] hover:bg-[#FAF2DF] transition-colors whitespace-nowrap shrink-0"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>دفع حصة اليوم</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onOpenStudentDetails(row.student)}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#E5DEC9] bg-[#FCF8EE] px-3 py-1.5 text-xs font-bold text-[#34463A] hover:bg-[#FAF2DF] hover:text-[#07552F] transition-colors whitespace-nowrap shrink-0"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>التفاصيل</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <RecordPaymentModal
        isOpen={isRecordPaymentOpen}
        students={students}
        monthlyPeriods={monthlyPeriods}
        dailyRecordsByDate={dailyRecordsByDate}
        monthlySubscriptionsByMonth={monthlySubscriptionsByMonth}
        preselectedStudentId={recordPaymentStudentId}
        onClose={() => {
          setIsRecordPaymentOpen(false);
          setRecordPaymentStudentId(null);
        }}
        onRenewMonthly={onRenewSubscription}
        onRecordSessionPayment={onRecordSessionPayment}
      />
    </div>
  );
}
